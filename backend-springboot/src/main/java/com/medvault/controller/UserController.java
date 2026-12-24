package com.medvault.controller;

import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.google.cloud.firestore.WriteBatch;
import com.medvault.security.AuthenticatedUser;
import com.medvault.service.FirestoreService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/users")
public class UserController {

    private final FirestoreService fs;

    public UserController(FirestoreService fs) {
        this.fs = fs;
    }

    @GetMapping("/me")
    public Map<String, Object> me(@AuthenticationPrincipal AuthenticatedUser user) {
        return fs.requireUserProfile(user);
    }

    @PutMapping({"/me", "/update-profile"})
    public Map<String, Object> updateMe(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        Map<String, Object> allowed = new HashMap<>();
        String[] stringKeys = {
                "fullName", "gender", "dob", "bloodGroup", "phone", "address",
                "clinicAddress", "area", "city", "state", "pincode",
                "occupation", "designation", "specialization", "hospitalName",
                "licenseNumber"
        };
        for (String key : stringKeys) {
            if (body.containsKey(key) && body.get(key) != null) {
                int maxLen = (key.equals("address") || key.equals("clinicAddress")) ? 300 : 150;
                allowed.put(key, FirestoreService.limitText(body.get(key), maxLen));
            }
        }
        if (body.containsKey("experienceYears") && body.get("experienceYears") != null) {
            String raw = String.valueOf(body.get("experienceYears")).trim();
            if (!raw.isEmpty()) {
                try {
                    allowed.put("experienceYears", Math.max(0, Double.parseDouble(raw)));
                } catch (NumberFormatException ex) {
                    throw new org.springframework.web.server.ResponseStatusException(
                            org.springframework.http.HttpStatus.BAD_REQUEST,
                            "Experience years must be a valid number."
                    );
                }
            }
        }
        if (body.containsKey("consultationFees") && body.get("consultationFees") != null) {
            String raw = String.valueOf(body.get("consultationFees")).trim();
            if (!raw.isEmpty()) {
                try {
                    allowed.put("consultationFees", Math.max(0, Double.parseDouble(raw)));
                } catch (NumberFormatException ex) {
                    throw new org.springframework.web.server.ResponseStatusException(
                            org.springframework.http.HttpStatus.BAD_REQUEST,
                            "Consultation fees must be a valid number."
                    );
                }
            }
        }
        if (body.containsKey("availability") && body.get("availability") instanceof Map<?, ?>) {
            allowed.put("availability", body.get("availability"));
        }
        allowed.put("updatedAt", FieldValue.serverTimestamp());

        WriteBatch batch = fs.db().batch();
        batch.update(fs.docRef("users", user.uid()), allowed);

        if (fs.docRef("publicDoctors", user.uid()).get().get().exists()) {
            Map<String, Object> pub = new HashMap<>();
            for (String key : new String[]{
                    "fullName", "designation", "specialization", "hospitalName",
                    "clinicAddress", "area", "city", "state", "pincode",
                    "licenseNumber", "experienceYears", "consultationFees", "availability"
            }) {
                if (allowed.containsKey(key)) {
                    pub.put(key, allowed.get(key));
                }
            }
            if (!pub.isEmpty()) {
                pub.put("updatedAt", FieldValue.serverTimestamp());
                batch.update(fs.docRef("publicDoctors", user.uid()), pub);
            }
        }
        batch.commit().get();
        return fs.requireUserProfile(user);
    }

    @GetMapping("/doctors")
    public List<Map<String, Object>> listDoctors() throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("publicDoctors")
                .whereEqualTo("active", true)
                .limit(100)
                .get().get().getDocuments();

        List<Map<String, Object>> list = new ArrayList<>();
        for (QueryDocumentSnapshot docSnap : docs) {
            Map<String, Object> d = docSnap.getData();
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", docSnap.getId());
            row.put("doctorProfileId", docSnap.getId());
            row.put("fullName", d.getOrDefault("fullName", "Doctor"));
            row.put("specialization", d.getOrDefault("specialization", ""));
            row.put("designation", d.getOrDefault("designation", "Specialist"));
            row.put("hospitalName", d.getOrDefault("hospitalName", "MedVault Partner Clinic"));
            row.put("clinicAddress", d.getOrDefault("clinicAddress", ""));
            row.put("area", d.getOrDefault("area", ""));
            row.put("city", d.getOrDefault("city", ""));
            row.put("state", d.getOrDefault("state", ""));
            row.put("pincode", d.getOrDefault("pincode", ""));
            row.put("licenseNumber", d.getOrDefault("licenseNumber", ""));
            row.put("experienceYears", d.get("experienceYears") instanceof Number n ? n.doubleValue() : 0);
            row.put("consultationFees", d.get("consultationFees") instanceof Number n ? n.doubleValue() : 0);
            row.put("verified", Boolean.TRUE.equals(d.get("verified")));
            row.put("active", Boolean.TRUE.equals(d.get("active")));
            row.put("availability", d.getOrDefault("availability", FirestoreService.DEFAULT_AVAILABILITY));
            row.put("averageRating", d.get("averageRating") instanceof Number n ? n.doubleValue() : 0);
            row.put("reviewCount", d.get("reviewCount") instanceof Number n ? n.intValue() : 0);
            row.put("email", "");
            list.add(row);
        }
        return list;
    }
}
