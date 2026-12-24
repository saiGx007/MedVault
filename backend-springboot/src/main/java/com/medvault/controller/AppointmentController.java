package com.medvault.controller;

import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.FieldValue;
import com.google.cloud.firestore.QueryDocumentSnapshot;
import com.medvault.security.AuthenticatedUser;
import com.medvault.service.AppointmentService;
import com.medvault.service.FirestoreService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;
import java.util.concurrent.ExecutionException;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final FirestoreService fs;
    private final AppointmentService appointmentService;

    public AppointmentController(FirestoreService fs, AppointmentService appointmentService) {
        this.fs = fs;
        this.appointmentService = appointmentService;
    }

    @PostMapping("/book")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> book(
            @AuthenticationPrincipal AuthenticatedUser user,
            @RequestBody Map<String, Object> body
    ) {
        return appointmentService.bookAppointment(user, body);
    }

    @GetMapping("/patient/my-bookings")
    public List<Map<String, Object>> myPatientBookings(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        return listByField("patientUid", user.uid());
    }

    @GetMapping("/doctor/my-consultations")
    public List<Map<String, Object>> myDoctorConsultations(@AuthenticationPrincipal AuthenticatedUser user)
            throws ExecutionException, InterruptedException {
        return listByField("doctorUid", user.uid());
    }

    @GetMapping("/{id}")
    public Map<String, Object> getOne(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String id
    ) throws ExecutionException, InterruptedException {
        DocumentSnapshot snap = fs.docRef("appointments", id).get().get();
        if (!snap.exists() || snap.getData() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found.");
        }
        Map<String, Object> a = snap.getData();
        if (!user.uid().equals(a.get("patientUid"))
                && !user.uid().equals(a.get("doctorUid"))
                && !user.admin()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
        }
        return fs.formatAppointmentDoc(id, a);
    }

    @PutMapping("/{id}/approve")
    public Map<String, Object> approve(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable String id) {
        return appointmentService.updateStatus(user, id, "APPROVED");
    }

    @PutMapping("/{id}/reject")
    public Map<String, Object> reject(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable String id) {
        return appointmentService.updateStatus(user, id, "REJECTED");
    }

    @PutMapping("/{id}/cancel")
    public Map<String, Object> cancel(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable String id) {
        return appointmentService.updateStatus(user, id, "CANCELLED");
    }

    @PutMapping("/{id}/reschedule")
    public Map<String, Object> reschedule(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String id,
            @RequestBody Map<String, String> body
    ) {
        String date = body.get("date") != null ? body.get("date") : body.get("appointmentDate");
        String time = body.get("time") != null ? body.get("time") : body.get("appointmentTime");
        return appointmentService.reschedule(user, id, date, time);
    }

    @PostMapping({"/{id}/pay", "/pay/{id}"})
    public Map<String, Object> pay(
            @AuthenticationPrincipal AuthenticatedUser user,
            @PathVariable String id,
            @RequestBody Map<String, Object> body
    ) throws ExecutionException, InterruptedException {
        DocumentSnapshot snap = fs.docRef("appointments", id).get().get();
        if (!snap.exists() || snap.getData() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found.");
        }
        Map<String, Object> a = snap.getData();
        if (!user.uid().equals(a.get("patientUid"))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
        }
        if (!"APPROVED".equals(String.valueOf(a.get("status")))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only approved appointments can be paid.");
        }

        Object rawMethod = body.get("method") != null ? body.get("method") : body.get("paymentMethod");
        String method = FirestoreService.limitText(rawMethod != null ? rawMethod : "UPI", 40);
        String receipt = "MV-RCP-" + (System.currentTimeMillis() % 1000000);
        String paidAt = Instant.now().toString();

        Map<String, Object> updates = new HashMap<>();
        updates.put("status", "PAID");
        updates.put("paymentMethod", method);
        updates.put("receiptNumber", receipt);
        updates.put("amountPaid", a.getOrDefault("fee", 0));
        updates.put("paidAt", paidAt);
        updates.put("updatedAt", FieldValue.serverTimestamp());
        fs.docRef("appointments", id).update(updates).get();

        fs.createNotification(
                String.valueOf(a.get("doctorUid")),
                "Consultation fee paid",
                a.getOrDefault("patientName", "Patient") + " paid for appointment on " + a.getOrDefault("appointmentDate", "") + ".",
                "PAYMENT"
        );

        Map<String, Object> merged = new HashMap<>(a);
        merged.putAll(updates);
        return fs.formatAppointmentDoc(id, merged);
    }

    private List<Map<String, Object>> listByField(String field, String value)
            throws ExecutionException, InterruptedException {
        List<QueryDocumentSnapshot> docs = fs.db().collection("appointments")
                .whereEqualTo(field, value)
                .limit(100)
                .get().get().getDocuments();
        List<Map<String, Object>> out = new ArrayList<>();
        for (QueryDocumentSnapshot d : docs) {
            out.add(fs.formatAppointmentDoc(d.getId(), d.getData()));
        }
        out.sort((x, y) -> String.valueOf(y.get("createdAt")).compareTo(String.valueOf(x.get("createdAt"))));
        return out;
    }
}
