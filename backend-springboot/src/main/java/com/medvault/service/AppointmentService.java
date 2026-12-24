package com.medvault.service;

import com.google.api.core.ApiFuture;
import com.google.cloud.firestore.*;
import com.medvault.security.AuthenticatedUser;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.time.format.DateTimeParseException;
import java.util.*;
import java.util.concurrent.ExecutionException;

@Service
public class AppointmentService {

    private final FirestoreService fs;

    public AppointmentService(FirestoreService fs) {
        this.fs = fs;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getAvailableSlots(String doctorUid, String dateStr) {
        try {
            DocumentSnapshot docSnap = fs.docRef("publicDoctors", doctorUid).get().get();
            if (!docSnap.exists() || docSnap.getData() == null) {
                throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Doctor not found.");
            }
            Map<String, Object> avail = (Map<String, Object>) docSnap.getData()
                    .getOrDefault("availability", FirestoreService.DEFAULT_AVAILABILITY);
            boolean accepting = !Boolean.FALSE.equals(avail.get("acceptingBookings"));
            int slotMinutes = Math.max(15, ((Number) avail.getOrDefault("slotMinutes", 30)).intValue());

            LocalDate parsed = parseDate(dateStr);
            int dow = parsed.getDayOfWeek().getValue() % 7; // Sunday=0..Saturday=6
            List<Number> workingDays = (List<Number>) avail.getOrDefault("workingDays", List.of(1, 2, 3, 4, 5, 6));
            boolean worksDay = workingDays.stream().map(Number::intValue).anyMatch(d -> d == dow);

            if (!accepting || !worksDay) {
                Map<String, Object> empty = new LinkedHashMap<>();
                empty.put("slots", List.of());
                empty.put("acceptingBookings", accepting);
                empty.put("slotMinutes", slotMinutes);
                empty.put("bookedCount", 0);
                return empty;
            }

            int start = toMinutes(String.valueOf(avail.getOrDefault("startTime", "09:00")));
            int end = toMinutes(String.valueOf(avail.getOrDefault("endTime", "17:00")));

            // Support both appointmentDate/appointmentTime (primary) and legacy date/time fields
            QuerySnapshot lockedPrimary = fs.db().collection("bookedSlots")
                    .whereEqualTo("doctorUid", doctorUid)
                    .whereEqualTo("appointmentDate", dateStr)
                    .limit(80)
                    .get().get();
            QuerySnapshot lockedLegacy = fs.db().collection("bookedSlots")
                    .whereEqualTo("doctorUid", doctorUid)
                    .whereEqualTo("date", dateStr)
                    .limit(80)
                    .get().get();

            Set<String> taken = new HashSet<>();
            for (QueryDocumentSnapshot s : lockedPrimary.getDocuments()) {
                Object tVal = s.get("appointmentTime") != null ? s.get("appointmentTime") : s.get("time");
                if (tVal != null) taken.add(FirestoreService.normalizeTime(String.valueOf(tVal)));
            }
            for (QueryDocumentSnapshot s : lockedLegacy.getDocuments()) {
                Object tVal = s.get("appointmentTime") != null ? s.get("appointmentTime") : s.get("time");
                if (tVal != null) taken.add(FirestoreService.normalizeTime(String.valueOf(tVal)));
            }

            LocalDate today = LocalDate.now();
            boolean isPastDate = parsed.isBefore(today);
            boolean isToday = parsed.isEqual(today);
            int nowMinutes = LocalTime.now().getHour() * 60 + LocalTime.now().getMinute();

            List<Map<String, Object>> slots = new ArrayList<>();
            int bookedCount = 0;
            for (int m = start; m + slotMinutes <= end; m += slotMinutes) {
                String t = String.format("%02d:%02d", m / 60, m % 60);
                boolean isBooked = taken.contains(t);
                boolean isPast = isPastDate || (isToday && m <= nowMinutes);
                if (isBooked) bookedCount++;
                Map<String, Object> slot = new LinkedHashMap<>();
                slot.put("time", t);
                slot.put("available", !isBooked && !isPast);
                if (isBooked) {
                    slot.put("reason", "Booked");
                } else if (isPast) {
                    slot.put("reason", "Past");
                }
                slots.add(slot);
            }

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("slots", slots);
            result.put("acceptingBookings", true);
            result.put("slotMinutes", slotMinutes);
            result.put("bookedCount", bookedCount);
            return result;
        } catch (InterruptedException | ExecutionException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to load slots.");
        }
    }

    /**
     * Atomically books an appointment AND claims bookedSlots/{doctorUid}_{date}_{HHMM}
     * inside a single Firestore transaction so concurrent requests can never double-book.
     */
    @SuppressWarnings("unchecked")
    public Map<String, Object> bookAppointment(AuthenticatedUser user, Map<String, Object> body) {
        Map<String, Object> patient = fs.requireUserProfile(user);
        String doctorUid = String.valueOf(body.getOrDefault("doctorId", body.getOrDefault("doctorUid", ""))).trim();
        Object rawDate = body.get("date") != null ? body.get("date") : body.get("appointmentDate");
        Object rawTime = body.get("time") != null ? body.get("time") : body.get("appointmentTime");
        String date = rawDate == null ? "" : String.valueOf(rawDate).trim();
        String time = FirestoreService.normalizeTime(rawTime == null ? "" : String.valueOf(rawTime));
        String reason = FirestoreService.limitText(body.getOrDefault("reason", "Consultation"), 600);

        if (doctorUid.isEmpty() || date.isEmpty() || rawTime == null || reason.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Doctor, date, time, and reason are required.");
        }
        LocalDate parsedDate = parseDate(date);
        if (parsedDate.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot book an appointment in the past.");
        }

        String aptId = FirestoreService.makeId("apt");
        String slotKey = FirestoreService.buildSlotKey(doctorUid, date, time);

        try {
            ApiFuture<Map<String, Object>> txFuture = fs.db().runTransaction(tx -> {
                DocumentReference docRef = fs.docRef("publicDoctors", doctorUid);
                DocumentReference slotRef = fs.docRef("bookedSlots", slotKey);
                DocumentReference aptRef = fs.docRef("appointments", aptId);

                DocumentSnapshot docSnap = tx.get(docRef).get();
                if (!docSnap.exists() || docSnap.getData() == null) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Selected doctor not found.");
                }
                Map<String, Object> d = docSnap.getData();
                Map<String, Object> avail = (Map<String, Object>) d.getOrDefault("availability", FirestoreService.DEFAULT_AVAILABILITY);
                if (Boolean.FALSE.equals(d.get("active")) || Boolean.FALSE.equals(avail.get("acceptingBookings"))) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This doctor is currently not accepting new bookings.");
                }

                validateBookingWindow(avail, parsedDate, time);

                DocumentSnapshot existingSlot = tx.get(slotRef).get();
                if (existingSlot.exists()) {
                    boolean samePatient = user.uid().equals(existingSlot.getString("patientUid"));
                    throw new ResponseStatusException(
                            HttpStatus.CONFLICT,
                            samePatient
                                    ? "You already have a booking with this doctor at that time."
                                    : "This time slot is already reserved for another patient. Please choose a different slot."
                    );
                }

                Number fee = d.get("consultationFees") instanceof Number n ? n : 0;
                int duration = avail.get("slotMinutes") instanceof Number n ? Math.max(15, n.intValue()) : 30;

                Map<String, Object> slotPayload = new HashMap<>();
                slotPayload.put("slotKey", slotKey);
                slotPayload.put("doctorUid", doctorUid);
                slotPayload.put("patientUid", user.uid());
                slotPayload.put("appointmentId", aptId);
                slotPayload.put("appointmentDate", date);
                slotPayload.put("appointmentTime", time);
                slotPayload.put("createdAt", FieldValue.serverTimestamp());
                tx.set(slotRef, slotPayload);

                Map<String, Object> aptPayload = new HashMap<>();
                aptPayload.put("id", aptId);
                aptPayload.put("patientUid", user.uid());
                aptPayload.put("patientName", String.valueOf(patient.getOrDefault("fullName", "Patient")));
                aptPayload.put("doctorUid", doctorUid);
                aptPayload.put("doctorName", String.valueOf(d.getOrDefault("fullName", "Doctor")));
                aptPayload.put("doctorSpecialization", String.valueOf(d.getOrDefault("specialization", "Specialist")));
                aptPayload.put("hospitalName", String.valueOf(d.getOrDefault("hospitalName", "MedVault Partner Clinic")));
                aptPayload.put("appointmentDate", date);
                aptPayload.put("appointmentTime", time + ":00");
                aptPayload.put("durationMinutes", duration);
                aptPayload.put("slotKey", slotKey);
                aptPayload.put("reason", reason);
                aptPayload.put("status", "PENDING");
                aptPayload.put("fee", fee);
                aptPayload.put("hasFeedback", false);
                aptPayload.put("hasPrescription", false);
                aptPayload.put("createdAt", FieldValue.serverTimestamp());
                aptPayload.put("updatedAt", FieldValue.serverTimestamp());
                tx.set(aptRef, aptPayload);

                return fs.formatAppointmentDoc(aptId, aptPayload);
            });

            Map<String, Object> created = txFuture.get();
            fs.createNotification(
                    doctorUid,
                    "New booking request",
                    patient.getOrDefault("fullName", "A patient") + " requested an appointment on " + date + " at " + time + ".",
                    "APPOINTMENT"
            );
            return created;
        } catch (ExecutionException e) {
            if (e.getCause() instanceof ResponseStatusException rse) throw rse;
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not book appointment.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Booking interrupted.");
        }
    }

    public Map<String, Object> updateStatus(AuthenticatedUser user, String aptId, String nextStatus) {
        try {
            Map<String, Object> result = fs.db().runTransaction(tx -> {
                DocumentReference aptRef = fs.docRef("appointments", aptId);
                DocumentSnapshot snap = tx.get(aptRef).get();
                if (!snap.exists() || snap.getData() == null) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found.");
                }
                Map<String, Object> a = snap.getData();
                String patientUid = String.valueOf(a.get("patientUid"));
                String doctorUid = String.valueOf(a.get("doctorUid"));

                if ("APPROVED".equals(nextStatus) || "REJECTED".equals(nextStatus) || "COMPLETED".equals(nextStatus)) {
                    if (!user.uid().equals(doctorUid) && !user.admin()) {
                        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only the assigned doctor can perform this action.");
                    }
                } else {
                    boolean isOwner = user.uid().equals(patientUid) || user.uid().equals(doctorUid) || user.admin();
                    if (!isOwner) {
                        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied.");
                    }
                }

                tx.update(aptRef, Map.of(
                        "status", nextStatus,
                        "updatedAt", FieldValue.serverTimestamp()
                ));

                if (("CANCELLED".equals(nextStatus) || "REJECTED".equals(nextStatus)) && a.get("slotKey") != null) {
                    String slotKey = String.valueOf(a.get("slotKey"));
                    if (!slotKey.isBlank()) {
                        tx.delete(fs.docRef("bookedSlots", slotKey));
                    }
                }

                Map<String, Object> updated = new HashMap<>(a);
                updated.put("status", nextStatus);
                return fs.formatAppointmentDoc(aptId, updated);
            }).get();

            String notifyUid = user.uid().equals(
                    String.valueOf(((Map<?, ?>) result.get("doctor")).get("id"))
            )
                    ? String.valueOf(((Map<?, ?>) result.get("patient")).get("id"))
                    : String.valueOf(((Map<?, ?>) result.get("doctor")).get("id"));
            fs.createNotification(
                    notifyUid,
                    "Appointment " + nextStatus.toLowerCase(),
                    "Appointment status is now " + nextStatus + ".",
                    "APPOINTMENT"
            );
            return result;
        } catch (ExecutionException e) {
            if (e.getCause() instanceof ResponseStatusException rse) throw rse;
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not update appointment.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Update interrupted.");
        }
    }

    public Map<String, Object> reschedule(AuthenticatedUser user, String aptId, String newDate, String newTimeRaw) {
        LocalDate parsedDate = parseDate(newDate);
        if (parsedDate.isBefore(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot reschedule to a past date.");
        }
        String newTime = FirestoreService.normalizeTime(newTimeRaw);
        try {
            return fs.db().runTransaction(tx -> {
                DocumentReference aptRef = fs.docRef("appointments", aptId);
                DocumentSnapshot snap = tx.get(aptRef).get();
                if (!snap.exists() || snap.getData() == null) {
                    throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Appointment not found.");
                }
                Map<String, Object> a = snap.getData();
                if (!user.uid().equals(a.get("patientUid")) && !user.uid().equals(a.get("doctorUid")) && !user.admin()) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Forbidden.");
                }
                String currentStatus = String.valueOf(a.getOrDefault("status", ""));
                if (!"PENDING".equals(currentStatus) && !"APPROVED".equals(currentStatus)) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only pending or approved appointments can be rescheduled.");
                }
                String doctorUid = String.valueOf(a.get("doctorUid"));
                String oldKey = String.valueOf(a.getOrDefault("slotKey", ""));
                String newKey = FirestoreService.buildSlotKey(doctorUid, newDate, newTime);

                if (!oldKey.equals(newKey)) {
                    DocumentReference newSlotRef = fs.docRef("bookedSlots", newKey);
                    if (tx.get(newSlotRef).get().exists()) {
                        throw new ResponseStatusException(HttpStatus.CONFLICT, "Target time slot is already booked.");
                    }
                    if (!oldKey.isBlank()) {
                        tx.delete(fs.docRef("bookedSlots", oldKey));
                    }
                    Map<String, Object> slotPayload = new HashMap<>();
                    slotPayload.put("slotKey", newKey);
                    slotPayload.put("doctorUid", doctorUid);
                    slotPayload.put("patientUid", a.get("patientUid"));
                    slotPayload.put("appointmentId", aptId);
                    slotPayload.put("appointmentDate", newDate);
                    slotPayload.put("appointmentTime", newTime);
                    slotPayload.put("createdAt", FieldValue.serverTimestamp());
                    tx.set(newSlotRef, slotPayload);
                }

                tx.update(aptRef, Map.of(
                        "appointmentDate", newDate,
                        "appointmentTime", newTime + ":00",
                        "slotKey", newKey,
                        "status", "PENDING",
                        "updatedAt", FieldValue.serverTimestamp()
                ));

                Map<String, Object> updated = new HashMap<>(a);
                updated.put("appointmentDate", newDate);
                updated.put("appointmentTime", newTime + ":00");
                updated.put("slotKey", newKey);
                updated.put("status", "PENDING");
                return fs.formatAppointmentDoc(aptId, updated);
            }).get();
        } catch (ExecutionException e) {
            if (e.getCause() instanceof ResponseStatusException rse) throw rse;
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Reschedule failed.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Reschedule interrupted.");
        }
    }

    @SuppressWarnings("unchecked")
    private void validateBookingWindow(Map<String, Object> avail, LocalDate date, String timeStr) {
        int dow = date.getDayOfWeek().getValue() % 7;
        List<Number> workingDays = (List<Number>) avail.getOrDefault("workingDays", List.of(1, 2, 3, 4, 5, 6));
        if (workingDays.stream().map(Number::intValue).noneMatch(d -> d == dow)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The doctor is not scheduled on the selected day.");
        }
        int start = toMinutes(String.valueOf(avail.getOrDefault("startTime", "09:00")));
        int end = toMinutes(String.valueOf(avail.getOrDefault("endTime", "17:00")));
        int step = Math.max(15, ((Number) avail.getOrDefault("slotMinutes", 30)).intValue());
        int requested = toMinutes(timeStr);
        if (requested < start || requested + step > end) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected time is outside the doctor's working hours.");
        }
        if (date.isEqual(LocalDate.now())) {
            int nowMinutes = LocalTime.now().getHour() * 60 + LocalTime.now().getMinute();
            if (requested <= nowMinutes) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selected time slot has already passed today.");
            }
        }
    }

    private LocalDate parseDate(String dateStr) {
        try {
            return LocalDate.parse(dateStr == null ? "" : dateStr.trim());
        } catch (DateTimeParseException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Date must be in YYYY-MM-DD format.");
        }
    }

    private int toMinutes(String t) {
        String[] parts = FirestoreService.normalizeTime(t).split(":");
        return Integer.parseInt(parts[0]) * 60 + Integer.parseInt(parts[1]);
    }
}
