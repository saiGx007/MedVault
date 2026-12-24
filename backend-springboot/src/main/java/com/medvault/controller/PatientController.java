package com.medvault.controller;

import com.google.cloud.firestore.FieldValue;
import com.medvault.security.AuthenticatedUser;
import com.medvault.service.FirestoreService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/patient")
public class PatientController {

    private final FirestoreService fs;

    public PatientController(FirestoreService fs) {
        this.fs = fs;
    }

    @GetMapping("/profile")
    public Map<String, Object> getProfile(@AuthenticationPrincipal AuthenticatedUser user) {
        return fs.getPatientProfilePayload(user);
    }

    @PutMapping("/vitals")
    public Map<String, Object> updateVitals(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        Map<String, Object> current = fs.requireUserProfile(user);
        String role = String.valueOf(current.getOrDefault("role", "PATIENT"));
        if (!"PATIENT".equals(role) && !user.admin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only patients can update vitals.");
        }

        Map<String, Object> vitals = new HashMap<>();
        Double heartRate = parseClampedDouble(body.get("heartRate"), 30, 220);
        if (heartRate != null) vitals.put("heartRate", heartRate);

        Double bloodSugar = parseClampedDouble(body.get("bloodSugar"), 30, 600);
        if (bloodSugar != null) vitals.put("bloodSugar", bloodSugar);

        Double weightKg = parseClampedDouble(body.get("weightKg"), 1, 400);
        if (weightKg != null) vitals.put("weightKg", weightKg);

        String bp = FirestoreService.limitText(body.get("bloodPressure"), 24);
        if (!bp.isEmpty()) vitals.put("bloodPressure", bp);

        String allergies = FirestoreService.limitText(body.get("allergies"), 300);
        if (!allergies.isEmpty()) vitals.put("allergies", allergies);

        String conditions = FirestoreService.limitText(body.get("chronicConditions"), 300);
        if (!conditions.isEmpty()) vitals.put("chronicConditions", conditions);

        vitals.put("updatedAt", Instant.now().toString());

        fs.docRef("users", user.uid()).update(
                "vitals", vitals,
                "updatedAt", FieldValue.serverTimestamp()
        ).get();

        // Return full patient profile so PatientDashboard refreshes cleanly without reload
        return fs.getPatientProfilePayload(user);
    }

    private Double parseClampedDouble(Object raw, double min, double max) {
        if (raw == null) return null;
        String s = String.valueOf(raw).trim();
        if (s.isEmpty()) return null;
        try {
            double val = Double.parseDouble(s);
            if (!Double.isFinite(val)) return null;
            return Math.max(min, Math.min(max, val));
        } catch (NumberFormatException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Vitals numeric fields must be valid numbers.");
        }
    }
}
