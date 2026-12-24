# MedVault

**MedVault** is a full-stack healthcare appointment booking, digital prescription, and medical records platform built with **React + Vite**, **Java Spring Boot**, **Firebase (Auth & Firestore)**, and **Google Maps Platform**.

It provides dedicated role-based portals for **Patients**, **Doctors**, and **Administrators** with consent-gated health records, real-time slot booking, downloadable clinical prescriptions, and nearby hospital discovery.

---

## Key Features

### Patient Portal
- **Smart Specialist Search & Booking** — Filter verified doctors by specialization, hospital, fee, or availability and reserve open time slots.
- **Location-Aware Discovery** — Pick or auto-detect your location to browse nearby hospitals and clinics via Google Maps & Places.
- **Health Vault & Vitals** — Track personal vitals, upload/download medical documents, and control doctor access with explicit consent requests.
- **Digital Prescriptions & Payments** — Download formatted clinical prescription PDFs and complete appointment checkout.
- **Reviews & Alerts** — Rate completed consultations and stay updated with in-app notifications.

### Doctor Portal
- **Dashboard & Requests** — Approve, reject, or complete incoming appointments and monitor consultation stats.
- **Availability Schedule** — Configure weekly working days, clinic hours, and slot intervals.
- **Patients & Vault Access** — View assigned patients and request temporary consent to inspect their medical records.
- **Prescription Builder** — Issue structured prescriptions with diagnosis, dosage instructions, and follow-up notes.
- **Feedback Tracking** — Review patient ratings and comments.

### Admin Portal
- **Platform Overview** — Monitor users, pending license verifications, appointments, prescriptions, and consultation volume.
- **Users & Licensing** — Verify or revoke doctor licenses, activate/deactivate accounts, and **create doctor login accounts** directly (email + password with auto-generated credentials and optional clinic address).
- **Appointment Ledger** — Audit consultations and payment statuses across the platform.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Lucide Icons, jsPDF, Three.js |
| **Backend API** | Java 17, Spring Boot 3.3.5, Spring Security, Firebase Admin SDK, Docker |
| **Auth & Database** | Firebase Authentication (Google + Email/Password), Cloud Firestore |
| **Maps & Location** | Google Maps JavaScript API, Places API (New), Geocoding API |

---

## Project Structure

```text
.
├── src/                      # React frontend
│   ├── api/                  # Axios config (switches between Spring Boot & Firebase adapter)
│   ├── components/           # Shared UI, navigation, modals, landing sections
│   ├── context/              # Auth, Location, and Toast state providers
│   ├── hooks/                # Nearby hospitals & Places autocomplete hooks
│   ├── pages/                # Patient, Doctor, and Admin pages
│   ├── services/             # Firebase initialization & direct Firestore client layer
│   └── utils/                # Formatters & clinical prescription PDF generator
├── backend-springboot/       # Java Spring Boot REST API
│   ├── src/main/java/        # Controllers, services, security filters, Firebase config
│   ├── src/main/resources/   # application.properties
│   ├── Dockerfile            # Multi-stage Docker build (Temurin 17)
│   └── pom.xml
├── firestore.rules           # Firestore security rules
├── firebase-blueprint.json   # Database schema blueprint
├── public/                   # Static assets & MedVault icons
└── .env.example              # Environment variable template
```

---

## Getting Started

### Prerequisites
- **Node.js 20+** (or **Bun**)
- **Java 17+** & **Maven 3.9+** *(only needed when running the Spring Boot backend)*
- A **Firebase** project (Authentication + Cloud Firestore)
- **Google Maps API keys** (Maps JavaScript API, Places API (New), Geocoding API)

### 1. Environment Variables
Copy `.env.example` to `.env` in the project root:

```bash
cp .env.example .env
```

```env
# Frontend (Vite)
VITE_API_BASE_URL=""          # e.g. http://localhost:8080 when running Spring Boot
VITE_GOOGLE_MAPS_API_KEY=""   # Restricted browser key

# Backend (Spring Boot — never prefix with VITE_)
GOOGLE_MAPS_API_KEY=          # Server-side Geocoding key
GOOGLE_APPLICATION_CREDENTIALS=/absolute/path/to/firebase-sa.json
FIREBASE_PROJECT_ID=your-firebase-project-id
FIREBASE_DATABASE_ID=(default)
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:5173
MEDVAULT_ADMIN_EMAIL=your-admin@gmail.com
```

> **Note:** When `VITE_API_BASE_URL` is empty, the frontend connects directly to Firebase using its built-in client layer (`src/services/firestoreApi.ts`). When `VITE_API_BASE_URL` points to Spring Boot, API and geocoding requests route through `backend-springboot`.

### 2. Run the Frontend
```bash
npm install
npm run dev
```
The app starts at `http://localhost:3000`.

### 3. Run the Spring Boot Backend (optional for local dev)
See [`backend-springboot/README.md`](./backend-springboot/README.md) for the full route list and Docker instructions:

```bash
cd backend-springboot
mvn clean spring-boot:run
```

Then set `VITE_API_BASE_URL=http://localhost:8080` in your root `.env` and restart Vite.

---

## Deployment

### Frontend (Cloudflare Pages / Firebase Hosting)
- **Build command:** `npm run build`
- **Output directory:** `dist`
- Configure `VITE_GOOGLE_MAPS_API_KEY` (and `VITE_API_BASE_URL` if deploying Spring Boot).

### Backend (Docker / Oracle Cloud Always Free VM)
```bash
cd backend-springboot
docker build -t medvault-backend .
docker run -d \
  --name medvault-api \
  --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  --env-file /opt/medvault.env \
  -v /opt/medvault-secrets/firebase-sa.json:/secrets/firebase-sa.json:ro \
  medvault-backend
```
Pair with **Caddy** or **Nginx** for automatic HTTPS and add your frontend domain to both `ALLOWED_ORIGINS` and **Firebase Authentication → Authorized domains**.

---

## Security Notes
- Never commit `.env`, `firebase-sa.json`, `*firebase-adminsdk*.json`, or private SSH keys (`.gitignore` excludes these by default).
- Restrict browser Google Maps keys by HTTP referrer and server keys by IP address.
- Enforce least-privilege access via `firestore.rules` and server-side token verification in `FirebaseAuthFilter`.
