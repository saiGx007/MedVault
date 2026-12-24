package com.medvault.controller;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.WriteBatch;
import com.medvault.security.AuthenticatedUser;
import com.medvault.service.FirestoreService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api")
public class ClinicalController {

    private final FirestoreService fs;

    public ClinicalController(FirestoreService fs) {
        this.fs = fs;
    }

    @PostMapping("/prescriptions/submit")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> submitPrescription(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        Map<String, Object> doctor = fs.requireUserProfile(user);
        String aptId = String.valueOf(body.getOrDefault("appointmentId", ""));
        DocumentSnapshot aptSnap = fs.docRef("appointments", aptId).get().get();
        if (!aptSnap.exists() || aptSnap.getData() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found.");
        }
        Map<String, Object> apt = aptSnap.getData();
        if (!user.uid().equals(apt.get("doctorUid"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned doctor may issue prescriptions.");
        }

        String rxId = FirestoreService.makeId("rx");
        String patientUid = String.valueOf(apt.get("patientUid"));
        Object rawMeds = body.getOrDefault("medications", List.of());
        String medicinesText = FirestoreService.limitText(body.getOrDefault("medicines", ""), 2000);
        if (medicinesText.isBlank() && rawMeds instanceof List<?> medsList) {
            List<String> parts = new ArrayList<>();
            for (Object item : medsList) {
                if (item instanceof Map<?, ?> m) {
                    String name = m.get("name") != null ? String.valueOf(m.get("name")).trim() : "";
                    String dosage = m.get("dosage") != null ? String.valueOf(m.get("dosage")).trim() : "As directed";
                    if (!name.isBlank()) parts.add(name + ": " + dosage);
                }
            }
            medicinesText = String.join(" | ", parts);
        }

        Map<String, Object> rx = new HashMap<>();
        rx.put("id", rxId);
        rx.put("appointmentId", aptId);
        rx.put("patientUid", patientUid);
        rx.put("patientName", String.valueOf(apt.getOrDefault("patientName", "Patient")));
        rx.put("doctorUid", user.uid());
        rx.put("doctorName", String.valueOf(doctor.getOrDefault("fullName", "Doctor")));
        rx.put("notes", FirestoreService.limitText(body.getOrDefault("notes", ""), 2000));
        rx.put("medicines", medicinesText);
        rx.put("medications", rawMeds);
        rx.put("createdAt", FieldValue.serverTimestamp());

        WriteBatch batch = fs.db().batch();
        batch.set(fs.docRef("prescriptions", rxId), rx);
        batch.update(fs.docRef("appointments", aptId), Map.of(
                "status", "COMPLETED",
                "hasPrescription", true,
                "updatedAt", FieldValue.serverTimestamp()
        ));
        batch.commit().get();

        fs.createNotification(patientUid, "Prescription issued",
                "Dr. " + doctor.getOrDefault("fullName", "Doctor") + " issued your digital prescription.", "PRESCRIPTION");
        return Map.of("id", rxId);
    }

    @GetMapping("/prescriptions/patient/my-records")
    public List<Map<String, Object>> myPrescriptions(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("prescriptions")
                .whereEqualTo("patientUid", user.uid()).limit(50).get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            out.add(fs.formatPrescriptionDoc(d.getId(), d.getData()));
        }
        out.sort((a, b) -> String.valueOf(b.get("createdAt")).compareTo(String.valueOf(a.get("createdAt"))));
        return out;
    }

    @GetMapping("/patient/records/documents")
    public List<Map<String, Object>> myDocuments(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("documents")
                .whereEqualTo("patientUid", user.uid()).limit(50).get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            Map<String, Object> data = new LinkedHashMap<>(d.getData());
            data.put("id", d.getId());
            data.put("notes", data.getOrDefault("summary", ""));
            data.put("uploadedAt", FirestoreService.toIso(data.get("createdAt")));
            out.add(data);
        }
        return out;
    }

    @PostMapping("/patient/records/documents")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> saveDocumentMetadata(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        String id = FirestoreService.makeId("doc");
        String title = FirestoreService.limitText(body.getOrDefault("title", "Medical Document"), 150);
        String category = FirestoreService.limitText(body.getOrDefault("category", "Lab Report"), 60);
        String fileName = FirestoreService.sanitizeFilename(String.valueOf(body.getOrDefault("fileName", "record.txt")));
        String contentType = FirestoreService.limitText(body.getOrDefault("contentType", "text/plain"), 100);
        String summary = FirestoreService.limitText(body.getOrDefault("notes", body.getOrDefault("summary", "")), 1500);

        Map<String, Object> payload = new HashMap<>();
        payload.put("id", id);
        payload.put("patientUid", user.uid());
        payload.put("title", title);
        payload.put("category", category);
        payload.put("fileName", fileName);
        payload.put("contentType", contentType);
        payload.put("sizeBytes", body.get("sizeBytes") instanceof Number n ? Math.max(0, n.longValue()) : 0L);
        payload.put("summary", summary);
        payload.put("createdAt", FieldValue.serverTimestamp());
        fs.docRef("documents", id).set(payload).get();
        return Map.of("id", id, "title", title, "category", category, "fileName", fileName);
    }

    @GetMapping("/records/documents/{id}/download")
    public ResponseEntity<byte[]> downloadDocument(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String id
    ) throws ExecutionException, InterruptedException {
        DocumentSnapshot snap = fs.docRef("documents", id).get().get();
        if (!snap.exists() || snap.getData() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found.");
        }
        Map<String, Object> d = snap.getData();
        String ownerUid = String.valueOf(d.getOrDefault("patientUid", ""));
        boolean allowed = user.uid().equals(ownerUid)
                || user.admin()
                || fs.hasActiveConsent(user.uid(), ownerUid);
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied.");
        }

        String safeName = FirestoreService.sanitizeFilename(String.valueOf(d.getOrDefault("fileName", "record.txt")));
        String content = "MedVault Record Metadata\n"
                + "Title: " + d.getOrDefault("title", "Medical Document") + "\n"
                + "Category: " + d.getOrDefault("category", "Lab Report") + "\n"
                + "File: " + safeName + "\n"
                + "Summary: " + d.getOrDefault("summary", "None") + "\n";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeName + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.TEXT_PLAIN)
                .body(content.getBytes(StandardCharsets.UTF_8));
    }

    @PostMapping("/feedbacks/submit")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> submitFeedback(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        Map<String, Object> patient = fs.requireUserProfile(user);
        String aptId = String.valueOf(body.getOrDefault("appointmentId", ""));
        DocumentSnapshot aptSnap = fs.docRef("appointments", aptId).get().get();
        if (!aptSnap.exists() || aptSnap.getData() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found.");
        }
        Map<String, Object> apt = aptSnap.getData();
        if (!user.uid().equals(apt.get("patientUid"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
        }
        int rating = Math.max(1, Math.min(5, ((Number) body.getOrDefault("rating", 5)).intValue()));
        String fbId = FirestoreService.makeId("fb");

        WriteBatch batch = fs.db().batch();
        batch.set(fs.docRef("feedbacks", fbId), Map.of(
                "id", fbId,
                "appointmentId", aptId,
                "patientUid", user.uid(),
                "patientName", String.valueOf(patient.getOrDefault("fullName", "Patient")),
                "doctorUid", String.valueOf(apt.get("doctorUid")),
                "rating", rating,
                "comment", FirestoreService.limitText(body.getOrDefault("comment", ""), 1000),
                "createdAt", FieldValue.serverTimestamp()
        ));
        batch.update(fs.docRef("appointments", aptId), Map.of(
                "hasFeedback", true,
                "updatedAt", FieldValue.serverTimestamp()
        ));
        batch.commit().get();
        return Map.of("id", fbId);
    }

    @GetMapping("/notifications/my-alerts")
    public List<Map<String, Object>> myNotifications(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("notifications")
                .whereEqualTo("userId", user.uid()).limit(50).get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            Map<String, Object> n = new LinkedHashMap<>(d.getData());
            n.put("id", d.getId());
            n.put("createdAt", FirestoreService.toIso(n.get("createdAt")));
            out.add(n);
        }
        out.sort((a, b) -> String.valueOf(b.get("createdAt")).compareTo(String.valueOf(a.get("createdAt"))));
        return out;
    }

    @PutMapping("/notifications/{id}/read")
    public Map<String, Object> markRead(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String id
    ) throws ExecutionException, InterruptedException {
        DocumentSnapshot snap = fs.docRef("notifications", id).get().get();
        if (!snap.exists() || !user.uid().equals(snap.getString("userId"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
        }
        fs.docRef("notifications", id).update("read", true).get();
        return Map.of("read", true);
    }

    @PutMapping("/notifications/read-all")
    public Map<String, Object> markAllRead(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("notifications")
                .whereEqualTo("userId", user.uid())
                .whereEqualTo("read", false)
                .limit(50)
                .get().get().getDocuments();
        WriteBatch batch = fs.db().batch();
        for (QueryDocumentSnapshot d : docs) {
            batch.update(d.getReference(), "read", true);
        }
        batch.commit().get();
        return Map.of("updated", docs.size());
    }

    @DeleteMapping("/patient/records/documents/{id}")
    public Map<String, Object> deleteDocument(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String id
    ) throws ExecutionException, InterruptedException {
        DocumentSnapshot snap = fs.docRef("documents", id).get().get();
        if (!snap.exists()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found.");
        }
        if (!user.uid().equals(snap.getString("patientUid")) && !user.admin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
        }
        fs.docRef("documents", id).delete().get();
        return Map.of("deleted", true);
    }

    @GetMapping("/feedbacks/doctor/my-reviews")
    public List<Map<String, Object>> doctorReviews(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("feedbacks")
                .whereEqualTo("doctorUid", user.uid()).limit(50).get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            Map<String, Object> fb = new LinkedHashMap<>(d.getData());
            fb.put("id", d.getId());
            fb.put("createdAt", FirestoreService.toIso(fb.get("createdAt")));
            out.add(fb);
        }
        return out;
    }
}
