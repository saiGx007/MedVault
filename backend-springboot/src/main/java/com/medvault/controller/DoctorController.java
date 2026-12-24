package com.medvault.controller;

import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.medvault.service.AppointmentService;
import com.medvault.service.FirestoreService;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/doctors")
public class DoctorController {

    private final FirestoreService fs;
    private final AppointmentService appointmentService;

    public DoctorController(FirestoreService fs, AppointmentService appointmentService) {
        this.fs = fs;
        this.appointmentService = appointmentService;
    }

    @GetMapping("/search")
    public List<Map<String, Object>> search(
            @RequestParam(required = false) String specialization,
            @RequestParam(required = false) String query
    ) throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("publicDoctors")
                .whereEqualTo("active", true)
                .limit(100)
                .get().get().getDocuments();

        String specFilter = specialization == null ? "" : specialization.trim().toLowerCase();
        String qFilter = query == null ? "" : query.trim().toLowerCase();

        List<Map<String, Object>> results = new ArrayList<>();
        for (QueryDocumentSnapshot snap : docs) {
            Map<String, Object> d = snap.getData();
            String spec = String.valueOf(d.getOrDefault("specialization", ""));
            String name = String.valueOf(d.getOrDefault("fullName", ""));
            String hosp = String.valueOf(d.getOrDefault("hospitalName", ""));
            String city = String.valueOf(d.getOrDefault("city", ""));
            String area = String.valueOf(d.getOrDefault("area", ""));
            if (!specFilter.isEmpty() && !spec.toLowerCase().contains(specFilter)) continue;
            if (!qFilter.isEmpty()
                    && !name.toLowerCase().contains(qFilter)
                    && !spec.toLowerCase().contains(qFilter)
                    && !hosp.toLowerCase().contains(qFilter)
                    && !city.toLowerCase().contains(qFilter)
                    && !area.toLowerCase().contains(qFilter)) continue;

            Map<String, Object> row = new LinkedHashMap<>(d);
            row.put("id", snap.getId());
            row.put("doctorProfileId", snap.getId());
            row.put("userId", snap.getId());
            row.put("clinicAddress", d.getOrDefault("clinicAddress", ""));
            row.put("area", area);
            row.put("city", city);
            row.put("state", d.getOrDefault("state", ""));
            row.put("pincode", d.getOrDefault("pincode", ""));
            row.put("availability", d.getOrDefault("availability", FirestoreService.DEFAULT_AVAILABILITY));
            row.put("user", Map.of("id", snap.getId(), "fullName", name, "email", ""));
            results.add(row);
        }
        return results;
    }

    @GetMapping("/{doctorUid}/slots")
    public Map<String, Object> slots(
            @PathVariable String doctorUid,
            @RequestParam String date
    ) {
        return appointmentService.getAvailableSlots(doctorUid, date);
    }
}
