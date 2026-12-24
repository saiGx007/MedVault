package com.medvault.service;

import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.Firestore;
import com.medvault.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.concurrent.ExecutionException;

@Service
public class FirestoreService {

    public static final Map<String, Object> DEFAULT_AVAILABILITY = Map.of(
            "workingDays", List.of(1, 2, 3, 4, 5, 6),
            "startTime", "09:00",
            "endTime", "17:00",
            "slotMinutes", 30,
            "acceptingBookings", true
    );

    private final Firestore db;

    public FirestoreService(Firestore db) {
        this.db = db;
    }

    public Firestore db() {
        return db;
    }

    public static String makeId(String prefix) {
        String rand = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        return prefix + "_" + System.currentTimeMillis() + "_" + rand;
    }

    public static String normalizeTime(String t) {
        if (t == null || t.isBlank()) return "09:00";
        String trimmed = t.trim();
        return trimmed.length() >= 5 ? trimmed.substring(0, 5) : trimmed;
    }

    public static String buildSlotKey(String doctorUid, String date, String time) {
        String safeDoc = doctorUid.replaceAll("[^a-zA-Z0-9_-]", "");
        String safeTime = normalizeTime(time).replace(":", "");
        return safeDoc + "_" + date + "_" + safeTime;
    }

    public static String toIso(Object val) {
        if (val == null) return Instant.now().toString();
        if (val instanceof String s) return s;
        if (val instanceof Timestamp ts) return ts.toDate().toInstant().toString();
        if (val instanceof Date d) return d.toInstant().toString();
        return Instant.now().toString();
    }

    public static String computeAge(String dob) {
        if (dob == null || dob.isBlank()) return "N/A";
        try {
            LocalDate birth = LocalDate.parse(dob.trim().substring(0, Math.min(10, dob.trim().length())));
            int years = Period.between(birth, LocalDate.now()).getYears();
            return (years >= 0 && years < 130) ? String.valueOf(years) : "N/A";
        } catch (DateTimeParseException ex) {
            return "N/A";
        }
    }

    public static String limitText(Object val, int maxLen) {
        if (val == null) return "";
        String s = String.valueOf(val).trim();
        return s.length() > maxLen ? s.substring(0, maxLen) : s;
    }

    public static String sanitizeFilename(String raw) {
        if (raw == null || raw.isBlank()) return "record.txt";
        String base = raw.replaceAll("[^a-zA-Z0-9._ -]", "_").trim();
        if (base.isEmpty()) return "record.txt";
        return base.length() > 120 ? base.substring(0, 120) : base;
    }

    public Map<String, Object> requireUserProfile(AuthenticatedUser user) {
        return getUserProfileByUid(user.uid());
    }

    public Map<String, Object> getUserProfileByUid(String uid) {
        try {
            DocumentSnapshot snap = db.collection("users").document(uid).get().get();
            if (!snap.exists() || snap.getData() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Profile not found. Complete registration.");
            }
            return formatUserDoc(snap.getId(), snap.getData());
        } catch (InterruptedException | ExecutionException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to read user profile.");
        }
    }

    public Map<String, Object> getPatientProfilePayload(AuthenticatedUser user) {
        Map<String, Object> p = requireUserProfile(user);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", p.get("uid"));
        out.put("userId", p.get("uid"));
        out.put("bloodGroup", p.getOrDefault("bloodGroup", ""));
        out.put("dateOfBirth", p.getOrDefault("dob", ""));
        out.put("phone", p.getOrDefault("phone", ""));
        out.put("address", p.getOrDefault("address", ""));
        out.put("age", computeAge(String.valueOf(p.getOrDefault("dob", ""))));
        out.put("gender", p.getOrDefault("gender", "N/A"));
        out.put("vitals", p.getOrDefault("vitals", Map.of()));
        out.put("user", p);
        return out;
    }

    public String requireRole(AuthenticatedUser user) {
        if (user.admin()) return "ADMIN";
        Map<String, Object> profile = requireUserProfile(user);
        return String.valueOf(profile.getOrDefault("role", "PATIENT"));
    }

    public void createNotification(String userId, String title, String message, String type) {
        if (userId == null || userId.isBlank()) return;
        String id = makeId("ntf");
        Map<String, Object> payload = new HashMap<>();
        payload.put("id", id);
        payload.put("userId", userId);
        payload.put("title", title.length() > 120 ? title.substring(0, 120) : title);
        payload.put("message", message.length() > 500 ? message.substring(0, 500) : message);
        payload.put("type", type);
        payload.put("read", false);
        payload.put("createdAt", FieldValue.serverTimestamp());
        db.collection("notifications").document(id).set(payload);
    }

    public Map<String, Object> formatUserDoc(String id, Map<String, Object> d) {
        Map<String, Object> out = new LinkedHashMap<>(d);
        out.put("id", id);
        out.put("uid", id);
        out.put("role", d.getOrDefault("role", "PATIENT"));
        out.put("active", !Boolean.FALSE.equals(d.get("active")));
        out.put("verified", Boolean.TRUE.equals(d.get("verified")));
        out.put("clinicAddress", d.getOrDefault("clinicAddress", ""));
        out.put("area", d.getOrDefault("area", ""));
        out.put("city", d.getOrDefault("city", ""));
        out.put("state", d.getOrDefault("state", ""));
        out.put("pincode", d.getOrDefault("pincode", ""));
        out.put("licenseNumber", d.getOrDefault("licenseNumber", ""));
        out.put("availability", d.getOrDefault("availability", DEFAULT_AVAILABILITY));
        out.put("vitals", d.getOrDefault("vitals", Map.of()));
        out.put("createdAt", toIso(d.get("createdAt")));
        out.put("updatedAt", toIso(d.get("updatedAt")));
        return out;
    }

    public Map<String, Object> formatAppointmentDoc(String id, Map<String, Object> d) {
        String time = normalizeTime(String.valueOf(d.getOrDefault("appointmentTime", "09:00")));
        Map<String, Object> patient = new LinkedHashMap<>();
        patient.put("id", d.getOrDefault("patientUid", ""));
        patient.put("userId", d.getOrDefault("patientUid", ""));
        patient.put("user", Map.of(
                "id", d.getOrDefault("patientUid", ""),
                "fullName", d.getOrDefault("patientName", "Patient"),
                "email", ""
        ));

        Map<String, Object> doctor = new LinkedHashMap<>();
        doctor.put("id", d.getOrDefault("doctorUid", ""));
        doctor.put("userId", d.getOrDefault("doctorUid", ""));
        doctor.put("specialization", d.getOrDefault("doctorSpecialization", "Specialist"));
        doctor.put("hospitalName", d.getOrDefault("hospitalName", "MedVault Partner Clinic"));
        doctor.put("consultationFees", d.getOrDefault("fee", 0));
        doctor.put("user", Map.of(
                "id", d.getOrDefault("doctorUid", ""),
                "fullName", d.getOrDefault("doctorName", "Doctor"),
                "email", ""
        ));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", id);
        out.put("appointmentDate", d.getOrDefault("appointmentDate", ""));
        out.put("appointmentTime", time + ":00");
        out.put("durationMinutes", d.getOrDefault("durationMinutes", 30));
        out.put("slotKey", d.getOrDefault("slotKey", ""));
        out.put("reason", d.getOrDefault("reason", ""));
        out.put("status", d.getOrDefault("status", "PENDING"));
        out.put("paymentMethod", d.get("paymentMethod"));
        out.put("receiptNumber", d.get("receiptNumber"));
        out.put("amountPaid", d.get("amountPaid"));
        out.put("paidAt", d.get("paidAt") != null ? toIso(d.get("paidAt")) : null);
        out.put("hasFeedback", Boolean.TRUE.equals(d.get("hasFeedback")));
        out.put("hasPrescription", Boolean.TRUE.equals(d.get("hasPrescription")));
        out.put("createdAt", toIso(d.get("createdAt")));
        out.put("patient", patient);
        out.put("doctor", doctor);
        return out;
    }

    public Map<String, Object> formatPrescriptionDoc(String id, Map<String, Object> rx) {
        String createdIso = toIso(rx.get("createdAt"));
        Object rawMeds = rx.get("medications");
        String medStr = rx.get("medicines") != null ? String.valueOf(rx.get("medicines")) : "";
        if (medStr.isBlank() && rawMeds instanceof List<?> medsList) {
            List<String> parts = new ArrayList<>();
            for (Object item : medsList) {
                if (item instanceof Map<?, ?> m) {
                    String name = m.get("name") != null ? String.valueOf(m.get("name")) : "";
                    String dosage = m.get("dosage") != null ? String.valueOf(m.get("dosage")) : "As directed";
                    if (!name.isBlank()) {
                        parts.add(name + ": " + dosage);
                    }
                }
            }
            medStr = String.join(" | ", parts);
        }

        Map<String, Object> row = new LinkedHashMap<>(rx);
        row.put("id", id);
        row.put("appointmentId", rx.getOrDefault("appointmentId", ""));
        row.put("medicines", medStr);
        row.put("doctorNotes", rx.getOrDefault("notes", rx.getOrDefault("doctorNotes", "")));
        row.put("issuedDate", createdIso.substring(0, Math.min(10, createdIso.length())));
        row.put("createdAt", createdIso);
        row.put("appointment", Map.of(
                "id", rx.getOrDefault("appointmentId", ""),
                "doctor", Map.of("user", Map.of("fullName", rx.getOrDefault("doctorName", "Doctor")))
        ));
        return row;
    }

    public boolean hasActiveConsent(String doctorUid, String patientUid) {
        try {
            DocumentSnapshot snap = db.collection("accessRequests")
                    .document(doctorUid + "_" + patientUid)
                    .get().get();
            if (!snap.exists() || snap.getData() == null) return false;
            Map<String, Object> data = snap.getData();
            if (!"APPROVED".equals(String.valueOf(data.get("status")))) return false;
            Object expiresAt = data.get("expiresAt");
            if (expiresAt == null) return true;
            try {
                return Instant.parse(toIso(expiresAt)).isAfter(Instant.now());
            } catch (Exception ex) {
                return true;
            }
        } catch (InterruptedException | ExecutionException e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    public DocumentReference docRef(String collection, String id) {
        return db.collection(collection).document(id);
    }
}
