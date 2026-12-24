package com.medvault.controller;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.WriteBatch;
import com.medvault.security.AuthenticatedUser;
import com.medvault.service.AppointmentService;
import com.medvault.service.FirestoreService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/doctor")
public class DoctorWorkspaceController {

    private final FirestoreService fs;
    private final AppointmentService appointmentService;

    public DoctorWorkspaceController(FirestoreService fs, AppointmentService appointmentService) {
        this.fs = fs;
        this.appointmentService = appointmentService;
    }

    @GetMapping("/appointments")
    public List<Map<String, Object>> appointments(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("appointments")
                .whereEqualTo("doctorUid", user.uid())
                .limit(100)
                .get().get().getDocuments();

        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            out.add(fs.formatAppointmentDoc(d.getId(), d.getData()));
        }
        out.sort((x, y) -> String.valueOf(y.get("createdAt")).compareTo(String.valueOf(x.get("createdAt"))));
        return out;
    }

    @PostMapping("/{action}/{id}")
    public Map<String, Object> action(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String action,
            @PathVariable String id
    ) {
        String nextStatus = switch (action.toLowerCase(Locale.ROOT)) {
            case "approve" -> "APPROVED";
            case "reject" -> "REJECTED";
            case "complete" -> "COMPLETED";
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unsupported doctor action.");
        };
        return appointmentService.updateStatus(user, id, nextStatus);
    }

    @GetMapping("/stats")
    @SuppressWarnings("unchecked")
    public Map<String, Object> stats(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        Map<String, Object> profile = fs.requireUserProfile(user);

        List<QueryDocumentSnapshot> aptDocs = fs.db().collection("appointments")
                .whereEqualTo("doctorUid", user.uid()).limit(200).get().get().getDocuments();
        List<QueryDocumentSnapshot> fbDocs = fs.db().collection("feedbacks")
                .whereEqualTo("doctorUid", user.uid()).limit(100).get().get().getDocuments();
        List<QueryDocumentSnapshot> accDocs = fs.db().collection("accessRequests")
                .whereEqualTo("doctorUid", user.uid()).limit(100).get().get().getDocuments();

        Set<String> patientIds = new HashSet<>();
        Map<String, Integer> dailyCounts = new TreeMap<>();
        double totalRevenue = 0.0;
        int completedCount = 0;
        int pendingAppointments = 0;
        int activeConsultations = 0;

        for (QueryDocumentSnapshot d : aptDocs) {
            Map<String, Object> a = d.getData();
            Object pUid = a.get("patientUid");
            if (pUid != null) patientIds.add(String.valueOf(pUid));
            String ds = String.valueOf(a.getOrDefault("appointmentDate", ""));
            if (!ds.isBlank()) {
                dailyCounts.put(ds, dailyCounts.getOrDefault(ds, 0) + 1);
            }
            String status = String.valueOf(a.getOrDefault("status", ""));
            double amount = a.get("amountPaid") instanceof Number n
                    ? n.doubleValue()
                    : (a.get("fee") instanceof Number f ? f.doubleValue() : 0.0);
            if ("COMPLETED".equals(status)) {
                completedCount++;
                totalRevenue += amount;
            } else if ("PAID".equals(status)) {
                activeConsultations++;
                totalRevenue += amount;
            } else if ("PENDING".equals(status)) {
                pendingAppointments++;
            }
        }

        double ratingSum = 0.0;
        int ratingCount = 0;
        for (QueryDocumentSnapshot fb : fbDocs) {
            Object r = fb.get("rating");
            if (r instanceof Number n && n.doubleValue() > 0) {
                ratingSum += n.doubleValue();
                ratingCount++;
            }
        }
        Double avgRating = ratingCount > 0 ? Math.round((ratingSum / ratingCount) * 10.0) / 10.0 : null;

        long pendingAccessRequests = accDocs.stream()
                .filter(d -> "PENDING".equals(String.valueOf(d.get("status"))))
                .count();

        Map<String, Object> avail = (Map<String, Object>) profile.getOrDefault("availability", FirestoreService.DEFAULT_AVAILABILITY);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("activePatients", patientIds.size());
        out.put("completedCount", completedCount);
        out.put("pendingAppointments", pendingAppointments);
        out.put("activeConsultations", activeConsultations);
        out.put("totalRevenue", totalRevenue);
        out.put("averageRating", avgRating);
        out.put("reviewCount", ratingCount);
        out.put("pendingAccessRequests", pendingAccessRequests);
        out.put("verified", Boolean.TRUE.equals(profile.get("verified")));
        out.put("acceptingBookings", !Boolean.FALSE.equals(avail.get("acceptingBookings")));
        out.put("dailyCounts", dailyCounts);
        return out;
    }

    @GetMapping("/availability")
    @SuppressWarnings("unchecked")
    public Map<String, Object> getAvailability(@AuthenticationPrincipal AuthenticatedUser user) {
        Map<String, Object> profile = fs.requireUserProfile(user);
        Object avail = profile.get("availability");
        if (avail instanceof Map<?, ?> m) {
            return new LinkedHashMap<>((Map<String, Object>) m);
        }
        return new LinkedHashMap<>(FirestoreService.DEFAULT_AVAILABILITY);
    }

    @PutMapping("/availability")
    public Map<String, Object> updateAvailability(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        Map<String, Object> profile = fs.requireUserProfile(user);
        if (!"DOCTOR".equals(String.valueOf(profile.get("role"))) && !user.admin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only doctors can update availability.");
        }

        List<Integer> workingDays = new ArrayList<>();
        if (body.get("workingDays") instanceof List<?> rawDays) {
            for (Object item : rawDays) {
                if (item instanceof Number n) {
                    int day = n.intValue();
                    if (day >= 0 && day <= 6 && !workingDays.contains(day)) {
                        workingDays.add(day);
                    }
                }
            }
            Collections.sort(workingDays);
        } else {
            workingDays.addAll(List.of(1, 2, 3, 4, 5, 6));
        }

        String startTime = FirestoreService.normalizeTime(String.valueOf(body.getOrDefault("startTime", "09:00")));
        String endTime = FirestoreService.normalizeTime(String.valueOf(body.getOrDefault("endTime", "17:00")));
        int slotMinutes = body.get("slotMinutes") instanceof Number n
                ? Math.max(15, Math.min(120, n.intValue()))
                : 30;
        boolean acceptingBookings = !Boolean.FALSE.equals(body.get("acceptingBookings"));

        Map<String, Object> avail = new LinkedHashMap<>();
        avail.put("workingDays", workingDays);
        avail.put("startTime", startTime);
        avail.put("endTime", endTime);
        avail.put("slotMinutes", slotMinutes);
        avail.put("acceptingBookings", acceptingBookings);

        WriteBatch batch = fs.db().batch();
        batch.update(fs.docRef("users", user.uid()), Map.of(
                "availability", avail,
                "updatedAt", FieldValue.serverTimestamp()
        ));
        if (fs.docRef("publicDoctors", user.uid()).get().get().exists()) {
            batch.update(fs.docRef("publicDoctors", user.uid()), Map.of(
                    "availability", avail,
                    "updatedAt", FieldValue.serverTimestamp()
            ));
        }
        batch.commit().get();
        return avail;
    }

    @GetMapping("/patients")
    public List<Map<String, Object>> patients(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> aptDocs = fs.db().collection("appointments")
                .whereEqualTo("doctorUid", user.uid()).limit(200).get().get().getDocuments();
        List<QueryDocumentSnapshot> accDocs = fs.db().collection("accessRequests")
                .whereEqualTo("doctorUid", user.uid()).limit(100).get().get().getDocuments();

        Map<String, Map<String, Object>> accByPatient = new HashMap<>();
        for (QueryDocumentSnapshot d : accDocs) {
            accByPatient.put(String.valueOf(d.get("patientUid")), d.getData());
        }

        Map<String, Integer> visitCounts = new HashMap<>();
        Map<String, String> lastVisits = new HashMap<>();
        Map<String, String> fallbackNames = new HashMap<>();
        for (QueryDocumentSnapshot d : aptDocs) {
            Map<String, Object> a = d.getData();
            String pid = String.valueOf(a.get("patientUid"));
            visitCounts.put(pid, visitCounts.getOrDefault(pid, 0) + 1);
            String aptDate = String.valueOf(a.getOrDefault("appointmentDate", ""));
            if (aptDate.compareTo(lastVisits.getOrDefault(pid, "")) > 0) {
                lastVisits.put(pid, aptDate);
            }
            fallbackNames.putIfAbsent(pid, String.valueOf(a.getOrDefault("patientName", "Patient")));
        }

        List<Map<String, Object>> out = new ArrayList<>();
        for (String pid : visitCounts.keySet()) {
            Map<String, Object> req = accByPatient.get(pid);
            String accessStatus = req != null ? String.valueOf(req.getOrDefault("status", "NONE")) : "NONE";
            String expiresAt = req != null && req.get("expiresAt") != null ? FirestoreService.toIso(req.get("expiresAt")) : null;
            if ("APPROVED".equals(accessStatus) && !fs.hasActiveConsent(user.uid(), pid)) {
                accessStatus = "REVOKED";
            }

            String fullName = fallbackNames.getOrDefault(pid, "Patient");
            String age = "N/A";
            String gender = "N/A";
            String bloodGroup = "";
            DocumentSnapshot pSnap = fs.docRef("users", pid).get().get();
            if (pSnap.exists() && pSnap.getData() != null) {
                Map<String, Object> p = pSnap.getData();
                if (p.get("fullName") != null) fullName = String.valueOf(p.get("fullName"));
                age = FirestoreService.computeAge(String.valueOf(p.getOrDefault("dob", "")));
                gender = String.valueOf(p.getOrDefault("gender", "N/A"));
                bloodGroup = String.valueOf(p.getOrDefault("bloodGroup", ""));
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", pid);
            row.put("userId", pid);
            row.put("fullName", fullName);
            row.put("age", age);
            row.put("gender", gender);
            row.put("bloodGroup", bloodGroup);
            row.put("visitCount", visitCounts.getOrDefault(pid, 1));
            row.put("lastVisit", lastVisits.getOrDefault(pid, ""));
            row.put("lastVisitDate", lastVisits.getOrDefault(pid, ""));
            row.put("accessStatus", accessStatus);
            row.put("accessRequestId", req != null ? req.get("id") : null);
            row.put("accessExpiresAt", expiresAt);
            row.put("user", Map.of("id", pid, "fullName", fullName, "email", ""));
            out.add(row);
        }
        out.sort((a, b) -> String.valueOf(b.get("lastVisit")).compareTo(String.valueOf(a.get("lastVisit"))));
        return out;
    }

    @GetMapping("/patients/{patientUid}/records")
    public Map<String, Object> patientRecords(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String patientUid
    ) throws ExecutionException, InterruptedException {
        if (!user.admin() && !fs.hasActiveConsent(user.uid(), patientUid)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Patient consent is required before viewing these records.");
        }

        List<QueryDocumentSnapshot> rxDocs = fs.db().collection("prescriptions")
                .whereEqualTo("patientUid", patientUid).limit(50).get().get().getDocuments();
        List<QueryDocumentSnapshot> docDocs = fs.db().collection("documents")
                .whereEqualTo("patientUid", patientUid).limit(50).get().get().getDocuments();
        DocumentSnapshot patSnap = fs.docRef("users", patientUid).get().get();

        Map<String, Object> patientPayload = null;
        if (patSnap.exists() && patSnap.getData() != null) {
            Map<String, Object> formatted = fs.formatUserDoc(patSnap.getId(), patSnap.getData());
            patientPayload = new LinkedHashMap<>(formatted);
            patientPayload.put("age", FirestoreService.computeAge(String.valueOf(formatted.getOrDefault("dob", ""))));
            patientPayload.put("user", Map.of(
                    "fullName", formatted.getOrDefault("fullName", "Patient"),
                    "email", ""
            ));
        }

        List<Map<String, Object>> prescriptions = new ArrayList<>();
        for (QueryDocumentSnapshot d : rxDocs) {
            prescriptions.add(fs.formatPrescriptionDoc(d.getId(), d.getData()));
        }

        List<Map<String, Object>> documents = new ArrayList<>();
        for (QueryDocumentSnapshot d : docDocs) {
            Map<String, Object> docData = new LinkedHashMap<>(d.getData());
            docData.put("id", d.getId());
            docData.put("notes", docData.getOrDefault("summary", ""));
            docData.put("uploadedAt", FirestoreService.toIso(docData.get("createdAt")));
            docData.put("createdAt", FirestoreService.toIso(docData.get("createdAt")));
            documents.add(docData);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("patient", patientPayload);
        out.put("prescriptions", prescriptions);
        out.put("documents", documents);
        return out;
    }
}
