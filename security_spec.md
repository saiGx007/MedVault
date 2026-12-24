# MedVault Firestore Security Specification

## 1. Data Invariants
1. **PII Isolation:** `users/{uid}` contains private fields (`email`, `phone`, `dob`, `address`, `vitals`) and is readable only by the owner (`request.auth.uid == uid`) or a verified admin (`saiganeshmanyam18@gmail.com` with `email_verified == true`). Public specialist search reads exclusively from `publicDoctors/{doctorUid}`, which omits email, phone, and address.
2. **Role Integrity:** Users may self-register as `PATIENT` or `DOCTOR` only — never `ADMIN`. Users cannot escalate their `role`, `active`, or `verified` flags on update. Only an admin can verify doctors or toggle account status.
3. **Atomic Anti-Double-Booking:** Every active appointment creates a matching `bookedSlots/{doctorUid}_{YYYY-MM-DD}_{HHMM}` document. Because Firestore `create` fails if the doc already exists, two concurrent bookings for the same doctor and time cannot both succeed.
4. **Terminal State Locking:** `COMPLETED`, `CANCELLED`, and `REJECTED` appointments cannot be modified by patients or doctors (admin override permitted).
5. **Consent-Gated Vault Access:** A doctor can read a patient's `prescriptions` or `documents` only when a matching `accessRequests/{doctorUid}_{patientUid}` document exists with `status == 'APPROVED'`.
6. **Temporal Integrity & Strict Schema:** All `createdAt` and `updatedAt` fields must equal `request.time`. Every write is validated by its `isValid[Entity]()` helper with exact `hasAll` / `hasOnly` keys and size bounds.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Admin Self-Assignment:** `POST /users/{attacker}` with `role: "ADMIN"`.
2. **Self-Verify Doctor:** `PATCH /publicDoctors/{doc}` changing `verified: true` as the doctor.
3. **Ghost / Shadow Field Injection:** `POST /appointments/{id}` adding `isPaid: true` or `overrideFee: 0`.
4. **Unverified Admin Email Spoof:** Auth token with `email: "saiganeshmanyam18@gmail.com"` and `email_verified: false`.
5. **Cross-Patient PII Read:** `GET /users/{victimUid}` as another signed-in patient.
6. **Unbounded Query Scraping:** `LIST /appointments` without filtering by `patientUid` or `doctorUid`.
7. **Double-Booking Overwrite:** `CREATE /bookedSlots/{existingKey}` attempting to overwrite another patient's slot lock.
8. **Patient Self-Approving Booking:** `PATCH /appointments/{id}` changing `status: "APPROVED"` as the patient.
9. **Terminal State Tampering:** `PATCH /appointments/{completedId}` changing `status: "PENDING"` or `reason`.
10. **Prescription Forgery:** `POST /prescriptions/{id}` as a `PATIENT` or a doctor who does not own the appointment.
11. **Consent Bypass:** `GET /documents/{victimDoc}` as a doctor without an `APPROVED` `accessRequests/{doctorUid}_{patientUid}` doc.
12. **Client Timestamp Forgery / ID Poisoning:** `CREATE /feedbacks/{1500-char-junk-id}` or setting `createdAt` to a past timestamp instead of `request.time`.
