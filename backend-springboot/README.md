# MedVault — Java Spring Boot + Firebase Firestore Backend

Complete **Java 17 + Spring Boot 3.3.5 + Firebase Admin SDK** REST backend for MedVault, connected to the exact same Firebase project and Cloud Firestore database used by the React frontend. The legacy Express server has been removed.

## Firebase Configuration
- **Project ID:** `automated-voyager-qg33w`
- **Firestore Database ID:** `ai-studio-medvault-e6d2c7f3-4425-409c-9659-c8bea5c83e4e`
- **Collections:** `users`, `publicDoctors`, `appointments`, `bookedSlots`, `prescriptions`, `documents`, `accessRequests`, `feedbacks`, `notifications`

No secrets or private keys are committed in this repo.

## Prerequisites
- Java **17+**
- Apache Maven **3.9+**
- A Firebase **Service Account JSON** key for project `automated-voyager-qg33w`
- A server-side **Google Maps Geocoding API key** (`GOOGLE_MAPS_API_KEY`) for `/api/location/*`

## Environment Variables
```bash
export GOOGLE_APPLICATION_CREDENTIALS="/absolute/path/to/firebase-service-account.json"
export FIREBASE_PROJECT_ID="automated-voyager-qg33w"
export FIREBASE_DATABASE_ID="ai-studio-medvault-e6d2c7f3-4425-409c-9659-c8bea5c83e4e"
export GOOGLE_MAPS_API_KEY="your-google-maps-geocoding-key"
export ALLOWED_ORIGINS="http://localhost:3000,http://localhost:5173"
export MEDVAULT_ADMIN_EMAIL="saiganeshmanyam18@gmail.com"
export PORT=8080
```

## Run Locally
```bash
cd backend-springboot
mvn clean spring-boot:run
```

Then set `VITE_API_BASE_URL=http://localhost:8080` in the React root `.env` so every frontend API request (including `/api/location/*`) goes straight to this Spring Boot server.

## Build for Deployment (Oracle Cloud Always Free VM)
```bash
cd backend-springboot
mvn clean package -DskipTests
java -Xmx512m -jar target/medvault-backend-1.0.0.jar
```
Or build with Docker using the included `Dockerfile`.

## Complete API Routes
- **Health:** `GET /api/health` (public)
- **Users & Doctors:** `GET /api/users/me`, `PUT /api/users/me`, `PUT /api/users/update-profile`, `GET /api/users/doctors`, `GET /api/doctors/search` (public), `GET /api/doctors/{doctorUid}/slots?date=YYYY-MM-DD` (public)
- **Patient:** `GET /api/patient/profile`, `PUT /api/patient/vitals`
- **Doctor Workspace:** `GET /api/doctor/appointments`, `POST /api/doctor/{approve|reject|complete}/{id}`, `GET /api/doctor/stats`, `GET/PUT /api/doctor/availability`, `GET /api/doctor/patients`, `GET /api/doctor/patients/{patientUid}/records`
- **Appointments:** `POST /api/appointments/book`, `GET /api/appointments/patient/my-bookings`, `GET /api/appointments/doctor/my-consultations`, `GET /api/appointments/{id}`, `PUT /api/appointments/{id}/approve|reject|cancel|reschedule`, `POST /api/appointments/{id}/pay`, `POST /api/appointments/pay/{id}`
- **Prescriptions & Vault Documents:** `POST /api/prescriptions/submit`, `GET /api/prescriptions/patient/my-records`, `GET/POST /api/patient/records/documents`, `DELETE /api/patient/records/documents/{id}`, `GET /api/records/documents/{id}/download`
- **Consent Access Requests:** `GET /api/access-requests/patient`, `POST /api/access-requests/request`, `POST /api/access-requests/{reqId}/respond`, `POST /api/access-requests/{reqId}/revoke`
- **Feedback & Notifications:** `POST /api/feedbacks/submit`, `GET /api/feedbacks/doctor/my-reviews`, `GET /api/notifications/my-alerts`, `PUT /api/notifications/{id}/read`, `PUT /api/notifications/read-all`
- **Location Module (authenticated):** `GET /api/location/reverse-geocode?lat=...&lng=...`, `GET /api/location/geocode?address=...`
- **Admin:** `GET /api/admin/overview`, `GET /api/admin/users`, `POST /api/admin/doctors`, `GET /api/admin/appointments`, `PUT /api/admin/doctors/{doctorUid}/verify`, `PUT /api/admin/users/{targetUid}/status`
