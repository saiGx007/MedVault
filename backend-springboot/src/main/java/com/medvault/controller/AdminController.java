package com.medvault.controller;

import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.WriteBatch;
import com.google.firebase.auth.AuthErrorCode;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.auth.FirebaseAuthException;
import com.google.firebase.auth.UserRecord;
import com.medvault.security.AuthenticatedUser;
import com.medvault.service.FirestoreService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final FirestoreService fs;
    private final FirebaseAuth firebaseAuth;

    public AdminController(FirestoreService fs, FirebaseAuth firebaseAuth) {
        this.fs = fs;
        this.firebaseAuth = firebaseAuth;
    }

    private void requireAdmin(AuthenticatedUser user) {
        if (!user.admin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Administrator access required.");
        }
    }

    @GetMapping("/overview")
    public Map<String, Object> overview(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        requireAdmin(user);
        List<QueryDocumentSnapshot> users = fs.db().collection("users").limit(100).get().get().getDocuments();
        List<QueryDocumentSnapshot> doctors = fs.db().collection("publicDoctors").limit(100).get().get().getDocuments();
        List<QueryDocumentSnapshot> apts = fs.db().collection("appointments").limit(100).get().get().getDocuments();
        List<QueryDocumentSnapshot> rxs = fs.db().collection("prescriptions").limit(100).get().get().getDocuments();

        long totalPatients = users.stream().filter(u -> "PATIENT".equals(u.getString("role"))).count();
        long completedApts = apts.stream().filter(a -> "COMPLETED".equals(a.getString("status"))).count();
        double revenue = apts.stream()
                .filter(a -> "PAID".equals(a.getString("status")) || "COMPLETED".equals(a.getString("status")))
                .mapToDouble(a -> {
                    Number n = (Number) a.get("amountPaid");
                    if (n == null) n = (Number) a.get("fee");
                    return n == null ? 0.0 : n.doubleValue();
                }).sum();

        List<Map<String, Object>> pendingDocs = new ArrayList<>();
        for (QueryDocumentSnapshot d : doctors) {
            if (!Boolean.TRUE.equals(d.get("verified"))) {
                pendingDocs.add(Map.of(
                        "id", d.getId(),
                        "specialization", String.valueOf(d.getOrDefault("specialization", "Specialist")),
                        "licenseNumber", String.valueOf(d.getOrDefault("licenseNumber", "")),
                        "user", Map.of("fullName", String.valueOf(d.getOrDefault("fullName", "Doctor")), "email", "")
                ));
            }
        }

        List<Map<String, Object>> recentApts = new ArrayList<>();
        for (QueryDocumentSnapshot a : apts) {
            recentApts.add(fs.formatAppointmentDoc(a.getId(), a.getData()));
        }
        recentApts.sort((x, y) -> String.valueOf(y.get("createdAt")).compareTo(String.valueOf(x.get("createdAt"))));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalUsers", users.size());
        out.put("totalPatients", totalPatients);
        out.put("totalDoctors", doctors.size());
        out.put("unverifiedDoctors", pendingDocs.size());
        out.put("totalAppointments", apts.size());
        out.put("completedAppointments", completedApts);
        out.put("totalPrescriptions", rxs.size());
        out.put("totalRevenue", revenue);
        out.put("pendingDoctors", pendingDocs);
        out.put("recentAppointments", recentApts.subList(0, Math.min(8, recentApts.size())));
        return out;
    }

    @GetMapping("/users")
    public List<Map<String, Object>> users(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        requireAdmin(user);
        List<QueryDocumentSnapshot> docs = fs.db().collection("users").limit(100).get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            Map<String, Object> formatted = fs.formatUserDoc(d.getId(), d.getData());
            if ("DOCTOR".equals(formatted.get("role"))) {
                formatted.put("doctorId", d.getId());
            }
            out.add(formatted);
        }
        return out;
    }

    @PostMapping("/doctors")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> createDoctor(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) {
        requireAdmin(user);

        String email = FirestoreService.limitText(body.get("email"), 200).toLowerCase(Locale.ROOT);
        String password = body.get("password") == null ? "" : String.valueOf(body.get("password"));
        String fullName = FirestoreService.limitText(body.get("fullName"), 120);
        String specialization = FirestoreService.limitText(body.get("specialization"), 100);
        String hospitalName = FirestoreService.limitText(body.get("hospitalName"), 150);
        String designation = FirestoreService.limitText(body.getOrDefault("designation", "Consultant"), 100);
        String gender = FirestoreService.limitText(body.getOrDefault("gender", "OTHER"), 24);
        String phone = FirestoreService.limitText(body.get("phone"), 32);
        String licenseNumber = FirestoreService.limitText(body.getOrDefault("licenseNumber", "PENDING-VERIFICATION"), 64);
        String clinicAddress = FirestoreService.limitText(body.get("clinicAddress"), 300);
        String area = FirestoreService.limitText(body.get("area"), 120);
        String city = FirestoreService.limitText(body.get("city"), 100);
        String state = FirestoreService.limitText(body.get("state"), 100);
        String pincode = FirestoreService.limitText(body.get("pincode"), 20);
        boolean verified = !Boolean.FALSE.equals(body.get("verified"));

        if (email.isBlank() || !email.contains("@")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a valid email address.");
        }
        if (password.length() < 6 || password.length() > 128) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least 6 characters.");
        }
        if (fullName.isBlank() || specialization.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doctor name and specialization are required.");
        }

        double experienceYears = parseNonNegative(body.get("experienceYears"), 0, 80);
        double consultationFees = parseNonNegative(body.get("consultationFees"), 0, 100000);

        UserRecord createdAuth;
        try {
            UserRecord.CreateRequest req = new UserRecord.CreateRequest()
                    .setEmail(email)
                    .setPassword(password)
                    .setDisplayName(fullName)
                    .setEmailVerified(true)
                    .setDisabled(false);
            createdAuth = firebaseAuth.createUser(req);
        } catch (FirebaseAuthException ex) {
            if (ex.getAuthErrorCode() == AuthErrorCode.EMAIL_ALREADY_EXISTS) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists.");
            }
            if (ex.getAuthErrorCode() == AuthErrorCode.INVALID_EMAIL) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please provide a valid email address.");
            }
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not create login account.");
        }

        String uid = createdAuth.getUid();
        try {
            Map<String, Object> userDoc = new HashMap<>();
            userDoc.put("uid", uid);
            userDoc.put("email", email);
            userDoc.put("fullName", fullName);
            userDoc.put("role", "DOCTOR");
            userDoc.put("active", true);
            userDoc.put("verified", verified);
            userDoc.put("gender", gender.isBlank() ? "OTHER" : gender);
            if (!phone.isBlank()) userDoc.put("phone", phone);
            userDoc.put("designation", designation.isBlank() ? "Consultant" : designation);
            userDoc.put("specialization", specialization);
            userDoc.put("hospitalName", hospitalName.isBlank() ? "MedVault Partner Clinic" : hospitalName);
            userDoc.put("clinicAddress", clinicAddress);
            userDoc.put("area", area);
            userDoc.put("city", city);
            userDoc.put("state", state);
            userDoc.put("pincode", pincode);
            userDoc.put("licenseNumber", licenseNumber.isBlank() ? "PENDING-VERIFICATION" : licenseNumber);
            userDoc.put("experienceYears", experienceYears);
            userDoc.put("consultationFees", consultationFees);
            userDoc.put("availability", FirestoreService.DEFAULT_AVAILABILITY);
            userDoc.put("createdAt", FieldValue.serverTimestamp());
            userDoc.put("updatedAt", FieldValue.serverTimestamp());

            Map<String, Object> pubDoc = new HashMap<>();
            pubDoc.put("doctorUid", uid);
            pubDoc.put("fullName", fullName);
            pubDoc.put("specialization", specialization);
            pubDoc.put("designation", designation.isBlank() ? "Consultant" : designation);
            pubDoc.put("hospitalName", hospitalName.isBlank() ? "MedVault Partner Clinic" : hospitalName);
            pubDoc.put("clinicAddress", clinicAddress);
            pubDoc.put("area", area);
            pubDoc.put("city", city);
            pubDoc.put("state", state);
            pubDoc.put("pincode", pincode);
            pubDoc.put("licenseNumber", licenseNumber.isBlank() ? "PENDING-VERIFICATION" : licenseNumber);
            pubDoc.put("experienceYears", experienceYears);
            pubDoc.put("consultationFees", consultationFees);
            pubDoc.put("verified", verified);
            pubDoc.put("active", true);
            pubDoc.put("availability", FirestoreService.DEFAULT_AVAILABILITY);
            pubDoc.put("averageRating", 0);
            pubDoc.put("reviewCount", 0);
            pubDoc.put("updatedAt", FieldValue.serverTimestamp());

            WriteBatch batch = fs.db().batch();
            batch.set(fs.docRef("users", uid), userDoc);
            batch.set(fs.docRef("publicDoctors", uid), pubDoc);
            batch.commit().get();

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("id", uid);
            out.put("uid", uid);
            out.put("doctorId", uid);
            out.put("email", email);
            out.put("fullName", fullName);
            out.put("role", "DOCTOR");
            out.put("specialization", specialization);
            out.put("verified", verified);
            out.put("active", true);
            return out;
        } catch (Exception ex) {
            // Roll back auth user so no orphan login remains if Firestore write fails
            try {
                firebaseAuth.deleteUser(uid);
            } catch (Exception ignored) {
            }
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to save doctor profile.");
        }
    }

    @PutMapping("/doctors/{doctorUid}/verify")
    public Map<String, Object> verifyDoctor(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String doctorUid,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        requireAdmin(user);
        boolean verified = Boolean.TRUE.equals(body.get("verified"));
        WriteBatch batch = fs.db().batch();
        batch.update(fs.docRef("publicDoctors", doctorUid), Map.of(
                "verified", verified,
                "updatedAt", FieldValue.serverTimestamp()
        ));
        if (fs.docRef("users", doctorUid).get().get().exists()) {
            batch.update(fs.docRef("users", doctorUid), Map.of(
                    "verified", verified,
                    "updatedAt", FieldValue.serverTimestamp()
            ));
        }
        batch.commit().get();
        return Map.of("id", doctorUid, "verified", verified);
    }

    @PutMapping("/users/{targetUid}/status")
    public Map<String, Object> updateUserStatus(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String targetUid,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        requireAdmin(user);
        boolean active = Boolean.TRUE.equals(body.get("active"));
        fs.docRef("users", targetUid).update("active", active, "updatedAt", FieldValue.serverTimestamp()).get();
        if (fs.docRef("publicDoctors", targetUid).get().get().exists()) {
            fs.docRef("publicDoctors", targetUid).update("active", active, "updatedAt", FieldValue.serverTimestamp()).get();
        }
        return Map.of("id", targetUid, "active", active);
    }

    @GetMapping("/appointments")
    public List<Map<String, Object>> appointments(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        requireAdmin(user);
        List<QueryDocumentSnapshot> docs = fs.db().collection("appointments").limit(100).get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            out.add(fs.formatAppointmentDoc(d.getId(), d.getData()));
        }
        out.sort((x, y) -> String.valueOf(y.get("createdAt")).compareTo(String.valueOf(x.get("createdAt"))));
        return out;
    }

    private double parseNonNegative(Object raw, double fallback, double max) {
        if (raw == null) return fallback;
        String s = String.valueOf(raw).trim();
        if (s.isEmpty()) return fallback;
        try {
            double v = Double.parseDouble(s);
            if (!Double.isFinite(v)) return fallback;
            return Math.max(0, Math.min(max, v));
        } catch (NumberFormatException ex) {
            return fallback;
        }
    }
}
