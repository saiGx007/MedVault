package com.medvault.controller;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.medvault.security.AuthenticatedUser;
import com.medvault.service.FirestoreService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/access-requests")
public class AccessRequestController {

    private final FirestoreService fs;

    public AccessRequestController(FirestoreService fs) {
        this.fs = fs;
    }

    @GetMapping("/patient")
    public List<Map<String, Object>> forPatient(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("accessRequests")
                .whereEqualTo("patientUid", user.uid()).limit(50).get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            Map<String, Object> r = new LinkedHashMap<>(d.getData());
            r.put("id", d.getId());
            String createdIso = FirestoreService.toIso(r.get("createdAt"));
            r.put("requestedAt", createdIso);
            r.put("createdAt", createdIso);
            if (r.get("respondedAt") != null) {
                r.put("respondedAt", FirestoreService.toIso(r.get("respondedAt")));
            }
            if (r.get("expiresAt") != null) {
                r.put("expiresAt", FirestoreService.toIso(r.get("expiresAt")));
            }
            r.put("doctor", Map.of(
                    "id", r.getOrDefault("doctorUid", ""),
                    "specialization", r.getOrDefault("doctorSpecialization", "Specialist"),
                    "user", Map.of(
                            "fullName", r.getOrDefault("doctorName", "Doctor"),
                            "email", ""
                    )
            ));
            out.add(r);
        }
        out.sort((a, b) -> String.valueOf(b.get("createdAt")).compareTo(String.valueOf(a.get("createdAt"))));
        return out;
    }

    @PostMapping("/request")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> requestAccess(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        Map<String, Object> doctor = fs.requireUserProfile(user);
        String patientUid = String.valueOf(body.getOrDefault("patientId", "")).trim();
        if (patientUid.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "patientId is required.");
        }
        String patientName = FirestoreService.limitText(body.getOrDefault("patientName", ""), 120);
        if (patientName.isBlank()) {
            DocumentSnapshot pSnap = fs.docRef("users", patientUid).get().get();
            patientName = (pSnap.exists() && pSnap.getString("fullName") != null)
                    ? pSnap.getString("fullName")
                    : "Patient";
        }
        String reason = FirestoreService.limitText(body.getOrDefault("reason", "Review prior medical records"), 500);

        String reqId = user.uid() + "_" + patientUid;
        DocumentSnapshot existing = fs.docRef("accessRequests", reqId).get().get();
        if (existing.exists()) {
            fs.docRef("accessRequests", reqId).update(
                    "reason", reason,
                    "status", "PENDING",
                    "expiresAt", null,
                    "updatedAt", FieldValue.serverTimestamp()
            ).get();
        } else {
            Map<String, Object> payload = new HashMap<>();
            payload.put("id", reqId);
            payload.put("doctorUid", user.uid());
            payload.put("doctorName", String.valueOf(doctor.getOrDefault("fullName", "Doctor")));
            payload.put("doctorSpecialization", String.valueOf(doctor.getOrDefault("specialization", "Specialist")));
            payload.put("patientUid", patientUid);
            payload.put("patientName", patientName);
            payload.put("reason", reason);
            payload.put("status", "PENDING");
            payload.put("createdAt", FieldValue.serverTimestamp());
            payload.put("updatedAt", FieldValue.serverTimestamp());
            fs.docRef("accessRequests", reqId).set(payload).get();
        }

        fs.createNotification(patientUid, "Record access request",
                "Dr. " + doctor.getOrDefault("fullName", "Doctor") + " requested read-only access to your medical records.",
                "ACCESS");
        return Map.of("id", reqId, "status", "PENDING");
    }

    @PostMapping("/{reqId}/respond")
    public Map<String, Object> respond(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String reqId,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        DocumentSnapshot snap = fs.docRef("accessRequests", reqId).get().get();
        if (!snap.exists() || !user.uid().equals(snap.getString("patientUid"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
        }
        String decision = String.valueOf(body.getOrDefault("decision", "")).trim().toUpperCase(Locale.ROOT);
        boolean approved = decision.startsWith("APPROV") || Boolean.TRUE.equals(body.get("approved"));
        String status = approved ? "APPROVED" : "REJECTED";

        int hours = body.get("durationHours") instanceof Number n ? n.intValue() : 168;
        hours = Math.max(1, Math.min(720, hours));
        String respondedAt = Instant.now().toString();
        String expiresAt = approved ? Instant.now().plus(hours, ChronoUnit.HOURS).toString() : null;

        Map<String, Object> updates = new HashMap<>();
        updates.put("status", status);
        updates.put("respondedAt", respondedAt);
        updates.put("expiresAt", expiresAt);
        updates.put("updatedAt", FieldValue.serverTimestamp());
        fs.docRef("accessRequests", reqId).update(updates).get();

        String doctorUid = snap.getString("doctorUid");
        fs.createNotification(
                doctorUid,
                approved ? "Vault access approved" : "Vault access declined",
                approved
                        ? "A patient granted temporary read-only access to their medical records."
                        : "A patient declined your medical record access request.",
                "ACCESS"
        );

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", reqId);
        out.put("status", status);
        out.put("respondedAt", respondedAt);
        out.put("expiresAt", expiresAt);
        return out;
    }

    @PostMapping("/{reqId}/revoke")
    public Map<String, Object> revoke(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String reqId
    ) throws ExecutionException, InterruptedException {
        DocumentSnapshot snap = fs.docRef("accessRequests", reqId).get().get();
        if (!snap.exists() || !user.uid().equals(snap.getString("patientUid"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
        }
        fs.docRef("accessRequests", reqId).update(
                "status", "REVOKED",
                "expiresAt", Instant.now().toString(),
                "updatedAt", FieldValue.serverTimestamp()
        ).get();
        fs.createNotification(
                snap.getString("doctorUid"),
                "Vault access revoked",
                "A patient revoked your read-only access to their medical records.",
                "ACCESS"
        );
        return Map.of("id", reqId, "status", "REVOKED");
    }
}
