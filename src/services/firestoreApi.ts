import { initializeApp, deleteApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth as getSecondaryAuth,
  signOut as signOutSecondary,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

export const DEFAULT_AVAILABILITY = {
  workingDays: [1, 2, 3, 4, 5, 6],
  startTime: '09:00',
  endTime: '17:00',
  slotMinutes: 30,
  acceptingBookings: true,
};

function makeHttpError(status: number, message: string) {
  const err = new Error(message) as Error & {
    response: { status: number; data: { message: string } };
  };
  err.response = { status, data: { message } };
  return err;
}

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

function toIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  const maybeTs = val as Timestamp;
  if (typeof maybeTs.toDate === 'function') {
    return maybeTs.toDate().toISOString();
  }
  return new Date().toISOString();
}

function cleanObj<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function timeToMinutes(t: string): number {
  const [h, m] = String(t).slice(0, 5).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function minutesToTime(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function normalizeTime(t: string): string {
  return String(t || '').slice(0, 5);
}

function buildSlotKey(doctorUid: string, date: string, time: string): string {
  const safeDoc = doctorUid.replace(/[^a-zA-Z0-9_-]/g, '');
  const safeTime = normalizeTime(time).replace(':', '');
  return `${safeDoc}_${date}_${safeTime}`;
}

function computeAge(dob?: string): string {
  if (!dob) return 'N/A';
  const d = new Date(dob);
  if (Number.isNaN(d.getTime())) return 'N/A';
  const diff = Date.now() - d.getTime();
  return String(Math.max(0, Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000))));
}

function requireUser() {
  const u = auth.currentUser;
  if (!u) {
    throw makeHttpError(401, 'Please sign in to continue.');
  }
  return u;
}

export function isBootstrappedAdmin(email?: string | null, emailVerified?: boolean | null) {
  return Boolean(emailVerified && email && email.toLowerCase() === ADMIN_EMAIL);
}

function formatUserDoc(id: string, d: Record<string, unknown>) {
  const isDoc = d.role === 'DOCTOR';
  const isPat = d.role === 'PATIENT';
  return {
    id,
    uid: id,
    email: (d.email as string) || '',
    fullName: (d.fullName as string) || 'User',
    role: (d.role as string) || 'PATIENT',
    active: d.active !== false,
    gender: (d.gender as string) || '',
    dob: (d.dob as string) || '',
    bloodGroup: (d.bloodGroup as string) || '',
    phone: (d.phone as string) || '',
    address: (d.address as string) || '',
    clinicAddress: (d.clinicAddress as string) || '',
    area: (d.area as string) || '',
    city: (d.city as string) || '',
    state: (d.state as string) || '',
    pincode: (d.pincode as string) || '',
    occupation: (d.occupation as string) || '',
    designation: (d.designation as string) || '',
    specialization: (d.specialization as string) || '',
    hospitalName: (d.hospitalName as string) || '',
    licenseNumber: (d.licenseNumber as string) || '',
    experienceYears: Number(d.experienceYears ?? 0),
    consultationFees: Number(d.consultationFees ?? 0),
    verified: Boolean(d.verified),
    availability: (d.availability as Record<string, unknown>) || DEFAULT_AVAILABILITY,
    vitals: (d.vitals as Record<string, unknown>) || {},
    doctorProfileId: isDoc ? id : undefined,
    patientProfileId: isPat ? id : undefined,
    createdAt: toIso(d.createdAt),
    updatedAt: toIso(d.updatedAt),
  };
}

function formatAppointmentDoc(id: string, d: Record<string, unknown>) {
  return {
    id,
    appointmentDate: (d.appointmentDate as string) || '',
    appointmentTime: `${normalizeTime(d.appointmentTime as string)}:00`,
    durationMinutes: Number(d.durationMinutes ?? 30),
    slotKey: (d.slotKey as string) || '',
    reason: (d.reason as string) || '',
    status: (d.status as string) || 'PENDING',
    paymentMethod: (d.paymentMethod as string) || null,
    receiptNumber: (d.receiptNumber as string) || null,
    amountPaid: d.amountPaid != null ? Number(d.amountPaid) : null,
    hasFeedback: Boolean(d.hasFeedback),
    hasPrescription: Boolean(d.hasPrescription),
    createdAt: toIso(d.createdAt),
    patient: {
      id: (d.patientUid as string) || '',
      userId: (d.patientUid as string) || '',
      user: {
        id: (d.patientUid as string) || '',
        fullName: (d.patientName as string) || 'Patient',
        email: '',
      },
    },
    doctor: {
      id: (d.doctorUid as string) || '',
      userId: (d.doctorUid as string) || '',
      specialization: (d.doctorSpecialization as string) || 'Specialist',
      hospitalName: (d.hospitalName as string) || 'MedVault Partner Clinic',
      consultationFees: Number(d.fee ?? 0),
      user: {
        id: (d.doctorUid as string) || '',
        fullName: (d.doctorName as string) || 'Doctor',
        email: '',
      },
    },
  };
}

async function createNotification(
  userId: string,
  title: string,
  message: string,
  type = 'INFO'
) {
  if (!userId) return;
  const id = makeId('ntf');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId,
      title: title.slice(0, 120),
      message: message.slice(0, 500),
      type: type.slice(0, 40),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification skipped:', err);
  }
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  fullName: string,
  emailVerified: boolean
) {
  const userRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return formatUserDoc(snap.id, snap.data() as Record<string, unknown>);
    }
    if (isBootstrappedAdmin(email, emailVerified)) {
      const payload = {
        uid,
        email,
        fullName: fullName || 'MedVault Admin',
        role: 'ADMIN',
        active: true,
        verified: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(userRef, payload);
      const created = await getDoc(userRef);
      return formatUserDoc(created.id, created.data() as Record<string, unknown>);
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function registerUserProfile(input: {
  role: 'PATIENT' | 'DOCTOR';
  fullName: string;
  gender?: string;
  dob?: string;
  bloodGroup?: string;
  phone?: string;
  occupation?: string;
  specialization?: string;
  designation?: string;
  hospitalName?: string;
  clinicAddress?: string;
  area?: string;
  city?: string;
  state?: string;
  pincode?: string;
  licenseNumber?: string;
  experienceYears?: number;
  consultationFees?: number;
}) {
  const u = requireUser();
  const role = input.role === 'DOCTOR' ? 'DOCTOR' : 'PATIENT';
  const batch = writeBatch(db);
  const userRef = doc(db, 'users', u.uid);

  const userPayload = cleanObj({
    uid: u.uid,
    email: u.email || '',
    fullName: (input.fullName || u.displayName || 'User').slice(0, 120),
    role,
    active: true,
    gender: input.gender || undefined,
    dob: input.dob || undefined,
    bloodGroup: input.bloodGroup || undefined,
    phone: input.phone || undefined,
    occupation: input.occupation || undefined,
    designation: role === 'DOCTOR' ? input.designation || 'Specialist' : undefined,
    specialization: role === 'DOCTOR' ? input.specialization || 'General Practice' : undefined,
    hospitalName: role === 'DOCTOR' ? input.hospitalName || 'MedVault Partner Clinic' : undefined,
    clinicAddress: role === 'DOCTOR' && input.clinicAddress ? input.clinicAddress.slice(0, 300) : undefined,
    area: role === 'DOCTOR' && input.area ? input.area.slice(0, 120) : undefined,
    city: role === 'DOCTOR' && input.city ? input.city.slice(0, 100) : undefined,
    state: role === 'DOCTOR' && input.state ? input.state.slice(0, 100) : undefined,
    pincode: role === 'DOCTOR' && input.pincode ? input.pincode.slice(0, 20) : undefined,
    licenseNumber: role === 'DOCTOR' ? input.licenseNumber || 'PENDING-VERIFICATION' : undefined,
    experienceYears: role === 'DOCTOR' ? Number(input.experienceYears || 0) : undefined,
    consultationFees: role === 'DOCTOR' ? Number(input.consultationFees || 600) : undefined,
    verified: role === 'DOCTOR' ? false : undefined,
    availability: role === 'DOCTOR' ? DEFAULT_AVAILABILITY : undefined,
    vitals: role === 'PATIENT' ? {} : undefined,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(userRef, userPayload);

  if (role === 'DOCTOR') {
    const pubRef = doc(db, 'publicDoctors', u.uid);
    batch.set(
      pubRef,
      cleanObj({
        doctorUid: u.uid,
        fullName: (input.fullName || u.displayName || 'Doctor').slice(0, 120),
        specialization: (input.specialization || 'General Practice').slice(0, 100),
        designation: (input.designation || 'Specialist').slice(0, 100),
        hospitalName: (input.hospitalName || 'MedVault Partner Clinic').slice(0, 150),
        clinicAddress: input.clinicAddress ? input.clinicAddress.slice(0, 300) : undefined,
        area: input.area ? input.area.slice(0, 120) : undefined,
        city: input.city ? input.city.slice(0, 100) : undefined,
        state: input.state ? input.state.slice(0, 100) : undefined,
        pincode: input.pincode ? input.pincode.slice(0, 20) : undefined,
        licenseNumber: (input.licenseNumber || 'PENDING-VERIFICATION').slice(0, 64),
        experienceYears: Number(input.experienceYears || 0),
        consultationFees: Number(input.consultationFees || 600),
        verified: false,
        active: true,
        availability: DEFAULT_AVAILABILITY,
        averageRating: 0,
        reviewCount: 0,
        updatedAt: serverTimestamp(),
      })
    );
  }

  try {
    await batch.commit();
    const created = await getDoc(userRef);
    return formatUserDoc(created.id, created.data() as Record<string, unknown>);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${u.uid}`);
  }
}

export async function seedSampleDoctors() {
  const u = requireUser();
  if (!isBootstrappedAdmin(u.email, u.emailVerified)) {
    throw makeHttpError(403, 'Only administrators can seed demo specialists.');
  }
  const batch = writeBatch(db);
  const demos = [
    {
      doctorUid: 'demo_dr_priya_smith',
      fullName: 'Priya Smith',
      specialization: 'Cardiology',
      designation: 'Senior Consultant',
      hospitalName: 'MedVault Heart Institute',
      licenseNumber: 'MCI-45291',
      experienceYears: 12,
      consultationFees: 800,
      verified: true,
      active: true,
      availability: DEFAULT_AVAILABILITY,
      averageRating: 4.9,
      reviewCount: 14,
      updatedAt: serverTimestamp(),
    },
    {
      doctorUid: 'demo_dr_rohan_mehta',
      fullName: 'Rohan Mehta',
      specialization: 'Neurology',
      designation: 'Lead Neurologist',
      hospitalName: 'City Neuro Care',
      licenseNumber: 'MCI-61820',
      experienceYears: 9,
      consultationFees: 1200,
      verified: true,
      active: true,
      availability: DEFAULT_AVAILABILITY,
      averageRating: 4.8,
      reviewCount: 9,
      updatedAt: serverTimestamp(),
    },
  ];
  for (const d of demos) {
    batch.set(doc(db, 'publicDoctors', d.doctorUid), d);
  }
  try {
    await batch.commit();
    return { seeded: demos.length };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'publicDoctors');
  }
}

async function getMyProfile() {
  const u = requireUser();
  const snap = await getDoc(doc(db, 'users', u.uid));
  if (!snap.exists()) {
    throw makeHttpError(404, 'Profile not found. Complete registration.');
  }
  return formatUserDoc(snap.id, snap.data() as Record<string, unknown>);
}

function validateBookingWindow(
  avail: Record<string, unknown>,
  dateStr: string,
  timeStr: string
) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw makeHttpError(400, 'Please pick a valid appointment date.');
  }
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  if (dateStr < todayStr) {
    throw makeHttpError(400, 'Cannot book an appointment in the past.');
  }
  const dObj = new Date(`${dateStr}T00:00:00`);
  const day = dObj.getDay();
  const workingDays = (avail.workingDays as number[]) || DEFAULT_AVAILABILITY.workingDays;
  if (!workingDays.includes(day)) {
    throw makeHttpError(400, 'The doctor does not accept consultations on that day.');
  }
  const startM = timeToMinutes((avail.startTime as string) || '09:00');
  const endM = timeToMinutes((avail.endTime as string) || '17:00');
  const slotM = Number(avail.slotMinutes || 30);
  const reqM = timeToMinutes(timeStr);
  if (reqM < startM || reqM + slotM > endM || (reqM - startM) % slotM !== 0) {
    throw makeHttpError(400, 'Please select one of the doctor’s listed appointment slots.');
  }
  if (dateStr === todayStr) {
    const nowM = now.getHours() * 60 + now.getMinutes();
    if (reqM <= nowM) {
      throw makeHttpError(400, 'That time slot has already passed today.');
    }
  }
}

function parsePath(url: string) {
  const [pathname, queryStr = ''] = url.split('?');
  const params = new URLSearchParams(queryStr);
  return { pathname, params };
}

export async function firestoreRequest(
  method: string,
  url: string,
  data?: Record<string, unknown>
): Promise<{ data: unknown; status: number }> {
  const { pathname, params } = parsePath(url);
  const upper = method.toUpperCase();

  // --- USERS / PROFILE ---
  if (upper === 'GET' && pathname === '/api/users/me') {
    const profile = await getMyProfile();
    return { status: 200, data: profile };
  }

  if (upper === 'PUT' && pathname === '/api/users/update-profile') {
    const u = requireUser();
    const current = await getMyProfile();
    const allowed: Record<string, unknown> = cleanObj({
      fullName: data?.fullName != null ? String(data.fullName).slice(0, 120) : undefined,
      gender: data?.gender != null ? String(data.gender).slice(0, 24) : undefined,
      dob: data?.dob != null ? String(data.dob).slice(0, 20) : undefined,
      bloodGroup: data?.bloodGroup != null ? String(data.bloodGroup).slice(0, 10) : undefined,
      phone: data?.phone != null ? String(data.phone).slice(0, 32) : undefined,
      address: data?.address != null ? String(data.address).slice(0, 300) : undefined,
      clinicAddress:
        data?.clinicAddress != null ? String(data.clinicAddress).slice(0, 300) : undefined,
      area: data?.area != null ? String(data.area).slice(0, 120) : undefined,
      city: data?.city != null ? String(data.city).slice(0, 100) : undefined,
      state: data?.state != null ? String(data.state).slice(0, 100) : undefined,
      pincode: data?.pincode != null ? String(data.pincode).slice(0, 20) : undefined,
      occupation: data?.occupation != null ? String(data.occupation).slice(0, 100) : undefined,
      designation: data?.designation != null ? String(data.designation).slice(0, 100) : undefined,
      specialization:
        data?.specialization != null ? String(data.specialization).slice(0, 100) : undefined,
      hospitalName:
        data?.hospitalName != null ? String(data.hospitalName).slice(0, 150) : undefined,
      licenseNumber:
        data?.licenseNumber != null ? String(data.licenseNumber).slice(0, 64) : undefined,
      experienceYears:
        data?.experienceYears != null ? Number(data.experienceYears) : undefined,
      consultationFees:
        data?.consultationFees != null ? Number(data.consultationFees) : undefined,
      updatedAt: serverTimestamp(),
    });
    try {
      await updateDoc(doc(db, 'users', u.uid), allowed);
      if (current.role === 'DOCTOR') {
        const pubAllowed = cleanObj({
          fullName: allowed.fullName,
          specialization: allowed.specialization,
          designation: allowed.designation,
          hospitalName: allowed.hospitalName,
          clinicAddress: allowed.clinicAddress,
          area: allowed.area,
          city: allowed.city,
          state: allowed.state,
          pincode: allowed.pincode,
          licenseNumber: allowed.licenseNumber,
          experienceYears: allowed.experienceYears,
          consultationFees: allowed.consultationFees,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'publicDoctors', u.uid), pubAllowed);
      }
      return { status: 200, data: await getMyProfile() };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${u.uid}`);
    }
  }

  if (upper === 'GET' && pathname === '/api/users/doctors') {
    requireUser();
    try {
      const snap = await getDocs(
        query(collection(db, 'publicDoctors'), where('active', '==', true), limit(50))
      );
      const list = snap.docs.map((docSnap) => {
        const d = docSnap.data() as Record<string, unknown>;
        return {
          id: docSnap.id,
          doctorProfileId: docSnap.id,
          fullName: d.fullName,
          specialization: d.specialization,
          designation: d.designation || 'Specialist',
          hospitalName: d.hospitalName || 'MedVault Partner Clinic',
          clinicAddress: (d.clinicAddress as string) || '',
          area: (d.area as string) || '',
          city: (d.city as string) || '',
          state: (d.state as string) || '',
          pincode: (d.pincode as string) || '',
          licenseNumber: d.licenseNumber || '',
          experienceYears: Number(d.experienceYears ?? 0),
          consultationFees: Number(d.consultationFees ?? 0),
          verified: Boolean(d.verified),
          active: Boolean(d.active),
          availability: d.availability || DEFAULT_AVAILABILITY,
          averageRating: Number(d.averageRating ?? 0),
          reviewCount: Number(d.reviewCount ?? 0),
          email: '',
        };
      });
      return { status: 200, data: list };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'publicDoctors');
    }
  }

  // --- DOCTOR SLOTS ---
  const slotsMatch = pathname.match(/^\/api\/doctors\/([^/]+)\/slots$/);
  if (upper === 'GET' && slotsMatch) {
    requireUser();
    const doctorUid = slotsMatch[1];
    const dateStr = params.get('date') || new Date().toISOString().slice(0, 10);
    try {
      const docSnap = await getDoc(doc(db, 'publicDoctors', doctorUid));
      if (!docSnap.exists()) throw makeHttpError(404, 'Doctor not found.');
      const docData = docSnap.data() as Record<string, unknown>;
      const avail = (docData.availability as Record<string, unknown>) || DEFAULT_AVAILABILITY;
      const accepting = avail.acceptingBookings !== false;
      const slotMinutes = Number(avail.slotMinutes || 30);
      const workingDays = (avail.workingDays as number[]) || DEFAULT_AVAILABILITY.workingDays;
      const dObj = new Date(`${dateStr}T00:00:00`);
      if (!accepting || Number.isNaN(dObj.getTime()) || !workingDays.includes(dObj.getDay())) {
        return {
          status: 200,
          data: { slots: [], acceptingBookings: accepting, slotMinutes, bookedCount: 0 },
        };
      }

      const bookedSnap = await getDocs(
        query(
          collection(db, 'bookedSlots'),
          where('doctorUid', '==', doctorUid),
          where('appointmentDate', '==', dateStr),
          limit(60)
        )
      );
      const bookedTimes = new Set(
        bookedSnap.docs.map((b) => normalizeTime(String(b.data().appointmentTime || '')))
      );

      const startM = timeToMinutes((avail.startTime as string) || '09:00');
      const endM = timeToMinutes((avail.endTime as string) || '17:00');
      const now = new Date();
      const isToday = dateStr === now.toISOString().slice(0, 10);
      const nowM = now.getHours() * 60 + now.getMinutes();

      const slots = [];
      let bookedCount = 0;
      for (let m = startM; m + slotMinutes <= endM; m += slotMinutes) {
        const t = minutesToTime(m);
        const isBooked = bookedTimes.has(t);
        const isPast = dateStr < now.toISOString().slice(0, 10) || (isToday && m <= nowM);
        if (isBooked) bookedCount++;
        slots.push({
          time: t,
          available: !isBooked && !isPast,
          reason: isBooked ? 'Booked' : isPast ? 'Past' : undefined,
        });
      }
      return {
        status: 200,
        data: { slots, acceptingBookings: true, slotMinutes, bookedCount },
      };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.LIST, 'bookedSlots');
    }
  }

  // --- PATIENT PROFILE & VITALS ---
  if (upper === 'GET' && pathname === '/api/patient/profile') {
    const p = await getMyProfile();
    return {
      status: 200,
      data: {
        id: p.uid,
        userId: p.uid,
        bloodGroup: p.bloodGroup,
        dateOfBirth: p.dob,
        phone: p.phone,
        address: p.address,
        age: computeAge(p.dob),
        gender: p.gender,
        vitals: p.vitals || {},
        user: p,
      },
    };
  }

  if (upper === 'PUT' && pathname === '/api/patient/vitals') {
    const u = requireUser();
    const vitals = cleanObj({
      heartRate: data?.heartRate !== '' && data?.heartRate != null ? Number(data.heartRate) : undefined,
      bloodSugar: data?.bloodSugar !== '' && data?.bloodSugar != null ? Number(data.bloodSugar) : undefined,
      bloodPressure: data?.bloodPressure ? String(data.bloodPressure).slice(0, 24) : undefined,
      weightKg: data?.weightKg !== '' && data?.weightKg != null ? Number(data.weightKg) : undefined,
      allergies: data?.allergies ? String(data.allergies).slice(0, 240) : undefined,
      chronicConditions: data?.chronicConditions
        ? String(data.chronicConditions).slice(0, 240)
        : undefined,
      updatedAt: new Date().toISOString(),
    });
    try {
      await updateDoc(doc(db, 'users', u.uid), {
        vitals,
        updatedAt: serverTimestamp(),
      });
      const updated = await getMyProfile();
      return {
        status: 200,
        data: {
          id: updated.uid,
          userId: updated.uid,
          bloodGroup: updated.bloodGroup,
          dateOfBirth: updated.dob,
          phone: updated.phone,
          address: updated.address,
          age: computeAge(updated.dob),
          gender: updated.gender,
          vitals: updated.vitals || vitals,
          user: updated,
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${u.uid}`);
    }
  }

  // --- APPOINTMENTS ---
  if (upper === 'POST' && pathname === '/api/appointments/book') {
    const u = requireUser();
    const myProfile = await getMyProfile();
    const doctorUid = String(data?.doctorId || '');
    const dateStr = String(data?.date || '');
    const timeStr = normalizeTime(String(data?.time || ''));
    const reason = String(data?.reason || '').trim().slice(0, 600);
    if (!doctorUid || !dateStr || !timeStr || !reason) {
      throw makeHttpError(400, 'Doctor, date, time, and reason are required.');
    }

    const doctorRef = doc(db, 'publicDoctors', doctorUid);
    const slotKey = buildSlotKey(doctorUid, dateStr, timeStr);
    const slotRef = doc(db, 'bookedSlots', slotKey);
    const aptId = makeId('apt');
    const aptRef = doc(db, 'appointments', aptId);

    try {
      const result = await runTransaction(db, async (tx) => {
        const docSnap = await tx.get(doctorRef);
        if (!docSnap.exists()) throw makeHttpError(404, 'Selected doctor not found.');
        const docData = docSnap.data() as Record<string, unknown>;
        const avail = (docData.availability as Record<string, unknown>) || DEFAULT_AVAILABILITY;
        if (avail.acceptingBookings === false) {
          throw makeHttpError(400, 'This doctor is currently not accepting new bookings.');
        }
        validateBookingWindow(avail, dateStr, timeStr);

        const existingSlot = await tx.get(slotRef);
        if (existingSlot.exists()) {
          const samePatient = existingSlot.data()?.patientUid === u.uid;
          throw makeHttpError(
            409,
            samePatient
              ? 'You already have a booking with this doctor at that time.'
              : 'This time slot is already reserved for another patient. Please choose a different slot.'
          );
        }

        const fee = Number(docData.consultationFees ?? 0);
        tx.set(slotRef, {
          slotKey,
          doctorUid,
          patientUid: u.uid,
          appointmentId: aptId,
          appointmentDate: dateStr,
          appointmentTime: timeStr,
          createdAt: serverTimestamp(),
        });

        const aptPayload = {
          id: aptId,
          patientUid: u.uid,
          patientName: myProfile.fullName,
          doctorUid,
          doctorName: (docData.fullName as string) || 'Doctor',
          doctorSpecialization: (docData.specialization as string) || 'Specialist',
          hospitalName: (docData.hospitalName as string) || 'MedVault Partner Clinic',
          appointmentDate: dateStr,
          appointmentTime: `${timeStr}:00`,
          durationMinutes: Number(avail.slotMinutes || 30),
          slotKey,
          reason,
          status: 'PENDING',
          fee,
          hasFeedback: false,
          hasPrescription: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        tx.set(aptRef, aptPayload);
        return aptPayload;
      });

      await createNotification(
        doctorUid,
        'New booking request',
        `${myProfile.fullName} requested an appointment on ${dateStr} at ${timeStr}.`,
        'APPOINTMENT'
      );

      return { status: 201, data: formatAppointmentDoc(aptId, result) };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.CREATE, `appointments/${aptId}`);
    }
  }

  if (upper === 'GET' && pathname === '/api/appointments/patient/my-bookings') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(
          collection(db, 'appointments'),
          where('patientUid', '==', u.uid),
          limit(50)
        )
      );
      const list = snap.docs
        .map((d) => formatAppointmentDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { status: 200, data: list };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'appointments');
    }
  }

  const cancelMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/cancel$/);
  if (upper === 'PUT' && cancelMatch) {
    const u = requireUser();
    const aptId = cancelMatch[1];
    try {
      await runTransaction(db, async (tx) => {
        const aptRef = doc(db, 'appointments', aptId);
        const snap = await tx.get(aptRef);
        if (!snap.exists()) throw makeHttpError(404, 'Appointment not found.');
        const d = snap.data() as Record<string, unknown>;
        if (d.patientUid !== u.uid && !isBootstrappedAdmin(u.email, u.emailVerified)) {
          throw makeHttpError(403, 'Not authorized to cancel this appointment.');
        }
        if (!['PENDING', 'APPROVED'].includes(String(d.status))) {
          throw makeHttpError(400, 'Only pending or approved appointments can be cancelled.');
        }
        tx.update(aptRef, { status: 'CANCELLED', updatedAt: serverTimestamp() });
        if (d.slotKey) {
          tx.delete(doc(db, 'bookedSlots', String(d.slotKey)));
        }
      });
      return { status: 200, data: { cancelled: true } };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${aptId}`);
    }
  }

  const reschMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/reschedule$/);
  if (upper === 'PUT' && reschMatch) {
    const u = requireUser();
    const aptId = reschMatch[1];
    const newDate = String(data?.date || '');
    const newTime = normalizeTime(String(data?.time || ''));
    try {
      await runTransaction(db, async (tx) => {
        const aptRef = doc(db, 'appointments', aptId);
        const snap = await tx.get(aptRef);
        if (!snap.exists()) throw makeHttpError(404, 'Appointment not found.');
        const d = snap.data() as Record<string, unknown>;
        if (d.patientUid !== u.uid) throw makeHttpError(403, 'Forbidden.');
        if (!['PENDING', 'APPROVED'].includes(String(d.status))) {
          throw makeHttpError(400, 'This appointment can no longer be rescheduled.');
        }
        const doctorUid = String(d.doctorUid);
        const docSnap = await tx.get(doc(db, 'publicDoctors', doctorUid));
        const avail =
          ((docSnap.data() as Record<string, unknown>)?.availability as Record<string, unknown>) ||
          DEFAULT_AVAILABILITY;
        validateBookingWindow(avail, newDate, newTime);

        const newSlotKey = buildSlotKey(doctorUid, newDate, newTime);
        const oldSlotKey = String(d.slotKey || '');
        if (newSlotKey !== oldSlotKey) {
          const newSlotRef = doc(db, 'bookedSlots', newSlotKey);
          const taken = await tx.get(newSlotRef);
          if (taken.exists()) {
            throw makeHttpError(409, 'That slot is already reserved for another appointment.');
          }
          tx.set(newSlotRef, {
            slotKey: newSlotKey,
            doctorUid,
            patientUid: u.uid,
            appointmentId: aptId,
            appointmentDate: newDate,
            appointmentTime: newTime,
            createdAt: serverTimestamp(),
          });
          if (oldSlotKey) {
            tx.delete(doc(db, 'bookedSlots', oldSlotKey));
          }
        }
        tx.update(aptRef, {
          appointmentDate: newDate,
          appointmentTime: `${newTime}:00`,
          slotKey: newSlotKey,
          status: 'PENDING',
          updatedAt: serverTimestamp(),
        });
      });
      return { status: 200, data: { rescheduled: true } };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${aptId}`);
    }
  }

  const payMatch = pathname.match(/^\/api\/appointments\/pay\/([^/]+)$/);
  if (upper === 'POST' && payMatch) {
    const u = requireUser();
    const aptId = payMatch[1];
    const methodLabel = String(data?.method || 'CARD').slice(0, 40);
    const receiptNumber = `RCP-${Date.now().toString(36).toUpperCase()}`;
    try {
      const aptRef = doc(db, 'appointments', aptId);
      const snap = await getDoc(aptRef);
      if (!snap.exists()) throw makeHttpError(404, 'Appointment not found.');
      const d = snap.data() as Record<string, unknown>;
      if (d.patientUid !== u.uid) throw makeHttpError(403, 'Forbidden.');
      if (d.status !== 'APPROVED') {
        throw makeHttpError(400, 'Only approved appointments can be paid.');
      }
      const fee = Number(d.fee ?? 0);
      await updateDoc(aptRef, {
        status: 'PAID',
        paymentMethod: methodLabel,
        receiptNumber,
        amountPaid: fee,
        updatedAt: serverTimestamp(),
      });
      await createNotification(
        String(d.doctorUid),
        'Consultation paid',
        `${d.patientName || 'Patient'} paid ${fee} (${receiptNumber}).`,
        'PAYMENT'
      );
      return {
        status: 200,
        data: { receiptNumber, amountPaid: fee, status: 'PAID' },
      };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${aptId}`);
    }
  }

  const aptGetMatch = pathname.match(/^\/api\/appointments\/([^/]+)$/);
  if (upper === 'GET' && aptGetMatch) {
    requireUser();
    const aptId = aptGetMatch[1];
    try {
      const snap = await getDoc(doc(db, 'appointments', aptId));
      if (!snap.exists()) throw makeHttpError(404, 'Appointment not found.');
      return {
        status: 200,
        data: formatAppointmentDoc(snap.id, snap.data() as Record<string, unknown>),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `appointments/${aptId}`);
    }
  }

  // --- DOCTOR WORKSPACE ---
  if (upper === 'GET' && pathname === '/api/doctor/appointments') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(collection(db, 'appointments'), where('doctorUid', '==', u.uid), limit(50))
      );
      const list = snap.docs
        .map((d) => formatAppointmentDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { status: 200, data: list };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'appointments');
    }
  }

  const docActionMatch = pathname.match(/^\/api\/doctor\/(approve|reject|complete)\/([^/]+)$/);
  if (upper === 'POST' && docActionMatch) {
    const u = requireUser();
    const action = docActionMatch[1];
    const aptId = docActionMatch[2];
    const nextStatus =
      action === 'approve' ? 'APPROVED' : action === 'reject' ? 'REJECTED' : 'COMPLETED';
    try {
      let patientUid = '';
      await runTransaction(db, async (tx) => {
        const aptRef = doc(db, 'appointments', aptId);
        const snap = await tx.get(aptRef);
        if (!snap.exists()) throw makeHttpError(404, 'Appointment not found.');
        const d = snap.data() as Record<string, unknown>;
        if (d.doctorUid !== u.uid) throw makeHttpError(403, 'Forbidden.');
        patientUid = String(d.patientUid);
        tx.update(aptRef, { status: nextStatus, updatedAt: serverTimestamp() });
        if (nextStatus === 'REJECTED' && d.slotKey) {
          tx.delete(doc(db, 'bookedSlots', String(d.slotKey)));
        }
      });
      await createNotification(
        patientUid,
        `Appointment ${nextStatus.toLowerCase()}`,
        `Your appointment status is now ${nextStatus}.`,
        'APPOINTMENT'
      );
      return { status: 200, data: { status: nextStatus } };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.UPDATE, `appointments/${aptId}`);
    }
  }

  if (upper === 'GET' && (pathname === '/api/doctor/stats' || pathname === '/api/appointments/doctor/stats')) {
    const u = requireUser();
    const myProfile = await getMyProfile();
    try {
      const [aptSnap, fbSnap, accSnap] = await Promise.all([
        getDocs(query(collection(db, 'appointments'), where('doctorUid', '==', u.uid), limit(100))),
        getDocs(query(collection(db, 'feedbacks'), where('doctorUid', '==', u.uid), limit(50))),
        getDocs(query(collection(db, 'accessRequests'), where('doctorUid', '==', u.uid), limit(50))),
      ]);
      const apts = aptSnap.docs.map((d) => d.data() as Record<string, unknown>);
      const patientIds = new Set(apts.map((a) => String(a.patientUid)));
      const dailyCounts: Record<string, number> = {};
      let totalRevenue = 0;
      let completedCount = 0;
      let pendingAppointments = 0;
      let activeConsultations = 0;
      for (const a of apts) {
        const ds = String(a.appointmentDate || '');
        if (ds) dailyCounts[ds] = (dailyCounts[ds] || 0) + 1;
        if (a.status === 'COMPLETED') {
          completedCount++;
          totalRevenue += Number(a.amountPaid ?? a.fee ?? 0);
        } else if (a.status === 'PAID') {
          activeConsultations++;
          totalRevenue += Number(a.amountPaid ?? a.fee ?? 0);
        } else if (a.status === 'PENDING') {
          pendingAppointments++;
        }
      }
      const fbs = fbSnap.docs.map((d) => Number(d.data().rating || 0)).filter((r) => r > 0);
      const averageRating =
        fbs.length > 0 ? Math.round((fbs.reduce((s, r) => s + r, 0) / fbs.length) * 10) / 10 : null;
      const pendingAccessRequests = accSnap.docs.filter((d) => d.data().status === 'PENDING').length;

      return {
        status: 200,
        data: {
          activePatients: patientIds.size,
          completedCount,
          pendingAppointments,
          activeConsultations,
          totalRevenue,
          averageRating,
          reviewCount: fbs.length,
          pendingAccessRequests,
          verified: myProfile.verified,
          acceptingBookings: myProfile.availability?.acceptingBookings !== false,
          dailyCounts,
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'appointments');
    }
  }

  if (upper === 'GET' && pathname === '/api/doctor/availability') {
    const p = await getMyProfile();
    return { status: 200, data: p.availability || DEFAULT_AVAILABILITY };
  }

  if (upper === 'PUT' && pathname === '/api/doctor/availability') {
    const u = requireUser();
    const avail = {
      workingDays: Array.isArray(data?.workingDays) ? data.workingDays : DEFAULT_AVAILABILITY.workingDays,
      startTime: String(data?.startTime || '09:00').slice(0, 5),
      endTime: String(data?.endTime || '17:00').slice(0, 5),
      slotMinutes: Number(data?.slotMinutes || 30),
      acceptingBookings: data?.acceptingBookings !== false,
    };
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', u.uid), { availability: avail, updatedAt: serverTimestamp() });
      batch.update(doc(db, 'publicDoctors', u.uid), {
        availability: avail,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return { status: 200, data: avail };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `publicDoctors/${u.uid}`);
    }
  }

  if (upper === 'GET' && pathname === '/api/doctor/patients') {
    const u = requireUser();
    try {
      const [aptSnap, accSnap] = await Promise.all([
        getDocs(query(collection(db, 'appointments'), where('doctorUid', '==', u.uid), limit(100))),
        getDocs(query(collection(db, 'accessRequests'), where('doctorUid', '==', u.uid), limit(100))),
      ]);
      const accByPatient = new Map(
        accSnap.docs.map((d) => [String(d.data().patientUid), d.data() as Record<string, unknown>])
      );
      const patientMap = new Map<string, Record<string, unknown>>();
      for (const snap of aptSnap.docs) {
        const a = snap.data() as Record<string, unknown>;
        const pid = String(a.patientUid);
        if (!patientMap.has(pid)) {
          const req = accByPatient.get(pid);
          patientMap.set(pid, {
            id: pid,
            userId: pid,
            fullName: String(a.patientName || 'Patient'),
            email: '',
            lastVisitDate: String(a.appointmentDate || ''),
            accessStatus: req ? String(req.status) : 'NONE',
            accessRequestId: req ? String(req.id) : null,
          });
        }
      }
      return { status: 200, data: Array.from(patientMap.values()) };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'appointments');
    }
  }

  const docPatRecMatch = pathname.match(/^\/api\/doctor\/patients\/([^/]+)\/records$/);
  if (upper === 'GET' && docPatRecMatch) {
    const u = requireUser();
    const patientUid = docPatRecMatch[1];
    try {
      const accSnap = await getDoc(doc(db, 'accessRequests', `${u.uid}_${patientUid}`));
      if (!accSnap.exists() || accSnap.data().status !== 'APPROVED') {
        throw makeHttpError(403, 'Patient consent is required before viewing these records.');
      }
      const [rxSnap, docSnap, patSnap] = await Promise.all([
        getDocs(query(collection(db, 'prescriptions'), where('patientUid', '==', patientUid), limit(50))),
        getDocs(query(collection(db, 'documents'), where('patientUid', '==', patientUid), limit(50))),
        getDoc(doc(db, 'users', patientUid)),
      ]);
      const formatRx = (id: string, rx: Record<string, unknown>) => {
        const medsList = Array.isArray(rx.medications)
          ? (rx.medications as { name?: string; dosage?: string }[])
          : [];
        const medStr =
          (rx.medicines as string) ||
          medsList.map((m) => `${m.name || ''}: ${m.dosage || 'As directed'}`).join(' | ');
        const createdIso = toIso(rx.createdAt);
        return {
          ...rx,
          id,
          appointmentId: rx.appointmentId,
          medicines: medStr,
          doctorNotes: (rx.notes as string) || '',
          issuedDate: createdIso.slice(0, 10),
          createdAt: createdIso,
          appointment: {
            id: rx.appointmentId,
            doctor: { user: { fullName: (rx.doctorName as string) || 'Doctor' } },
          },
        };
      };
      const patFormatted = patSnap.exists()
        ? formatUserDoc(patSnap.id, patSnap.data() as Record<string, unknown>)
        : null;
      return {
        status: 200,
        data: {
          patient: patFormatted
            ? {
                ...patFormatted,
                age: computeAge(patFormatted.dob),
                user: { fullName: patFormatted.fullName, email: patFormatted.email },
              }
            : null,
          prescriptions: rxSnap.docs.map((d) =>
            formatRx(d.id, d.data() as Record<string, unknown>)
          ),
          documents: docSnap.docs.map((d) => {
            const docData = d.data() as Record<string, unknown>;
            return {
              ...docData,
              id: d.id,
              notes: docData.summary || '',
              uploadedAt: toIso(docData.createdAt),
              createdAt: toIso(docData.createdAt),
            };
          }),
        },
      };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.GET, `accessRequests/${u.uid}_${patientUid}`);
    }
  }

  // --- PRESCRIPTIONS ---
  if (upper === 'POST' && pathname === '/api/prescriptions/submit') {
    const u = requireUser();
    const myProfile = await getMyProfile();
    const aptId = String(data?.appointmentId || '');
    const notes = String(data?.notes || '').slice(0, 2000);
    let meds: { name: string; dosage: string }[] = Array.isArray(data?.medications)
      ? (data.medications as { name: string; dosage: string }[]).slice(0, 10)
      : [];
    if (meds.length === 0 && typeof data?.medicines === 'string' && data.medicines.trim()) {
      meds = data.medicines
        .split(' | ')
        .filter(Boolean)
        .slice(0, 10)
        .map((entry: string) => {
          const idx = entry.indexOf(': ');
          return idx >= 0
            ? { name: entry.slice(0, idx), dosage: entry.slice(idx + 2) }
            : { name: entry, dosage: 'As directed' };
        });
    }
    if (!aptId || meds.length === 0) {
      throw makeHttpError(400, 'Appointment and at least one medication are required.');
    }
    const rxId = makeId('rx');
    try {
      let patientUid = '';
      await runTransaction(db, async (tx) => {
        const aptRef = doc(db, 'appointments', aptId);
        const snap = await tx.get(aptRef);
        if (!snap.exists()) throw makeHttpError(404, 'Appointment not found.');
        const a = snap.data() as Record<string, unknown>;
        if (a.doctorUid !== u.uid) throw makeHttpError(403, 'Forbidden.');
        patientUid = String(a.patientUid);
        tx.set(doc(db, 'prescriptions', rxId), {
          id: rxId,
          appointmentId: aptId,
          patientUid,
          patientName: String(a.patientName || 'Patient'),
          doctorUid: u.uid,
          doctorName: myProfile.fullName,
          notes,
          medications: meds,
          createdAt: serverTimestamp(),
        });
        tx.update(aptRef, {
          status: 'COMPLETED',
          hasPrescription: true,
          updatedAt: serverTimestamp(),
        });
      });
      await createNotification(
        patientUid,
        'Prescription issued',
        `Dr. ${myProfile.fullName} issued your digital prescription.`,
        'PRESCRIPTION'
      );
      return { status: 201, data: { id: rxId } };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.CREATE, `prescriptions/${rxId}`);
    }
  }

  if (upper === 'GET' && pathname === '/api/prescriptions/patient/my-records') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(collection(db, 'prescriptions'), where('patientUid', '==', u.uid), limit(50))
      );
      const list = snap.docs.map((d) => {
        const rx = d.data() as Record<string, unknown>;
        const medsList = Array.isArray(rx.medications)
          ? (rx.medications as { name?: string; dosage?: string }[])
          : [];
        const medStr =
          (rx.medicines as string) ||
          medsList.map((m) => `${m.name || ''}: ${m.dosage || 'As directed'}`).join(' | ');
        const createdIso = toIso(rx.createdAt);
        return {
          id: d.id,
          appointmentId: rx.appointmentId,
          notes: rx.notes || '',
          doctorNotes: rx.notes || '',
          medicines: medStr,
          medications: medsList,
          issuedDate: createdIso.slice(0, 10),
          createdAt: createdIso,
          appointment: {
            id: rx.appointmentId,
            doctor: { user: { fullName: rx.doctorName || 'Doctor' } },
          },
        };
      });
      return { status: 200, data: list };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'prescriptions');
    }
  }

  // --- DOCUMENTS (metadata only — no base64 blobs in Firestore) ---
  if (upper === 'GET' && pathname === '/api/patient/records/documents') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(collection(db, 'documents'), where('patientUid', '==', u.uid), limit(50))
      );
      return {
        status: 200,
        data: snap.docs.map((d) => {
          const docData = d.data() as Record<string, unknown>;
          return {
            ...docData,
            id: d.id,
            notes: docData.summary || '',
            uploadedAt: toIso(docData.createdAt),
          };
        }),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'documents');
    }
  }

  if (upper === 'POST' && pathname === '/api/patient/records/documents') {
    const u = requireUser();
    const id = makeId('doc');
    const title = String(data?.title || 'Medical Document').slice(0, 150);
    const category = String(data?.category || 'Lab Report').slice(0, 60);
    const fileName = String(data?.fileName || 'record.txt').slice(0, 160);
    const contentType = String(data?.contentType || 'text/plain').slice(0, 100);
    const summary = String(data?.notes || data?.summary || '').slice(0, 1500);
    try {
      await setDoc(doc(db, 'documents', id), {
        id,
        patientUid: u.uid,
        title,
        category,
        fileName,
        contentType,
        sizeBytes: Number(data?.sizeBytes || 0),
        summary,
        createdAt: serverTimestamp(),
      });
      return { status: 201, data: { id, title, category, fileName } };
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `documents/${id}`);
    }
  }

  const dlDocMatch = pathname.match(/^\/api\/records\/documents\/([^/]+)\/download$/);
  if (upper === 'GET' && dlDocMatch) {
    requireUser();
    const id = dlDocMatch[1];
    try {
      const snap = await getDoc(doc(db, 'documents', id));
      if (!snap.exists()) throw makeHttpError(404, 'Document not found.');
      const d = snap.data() as Record<string, unknown>;
      const content = `MedVault Record Metadata\nTitle: ${d.title}\nCategory: ${d.category}\nFile: ${d.fileName}\nSummary: ${d.summary || 'None'}`;
      return { status: 200, data: new Blob([content], { type: 'text/plain' }) };
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `documents/${id}`);
    }
  }

  const delDocMatch = pathname.match(/^\/api\/patient\/records\/documents\/([^/]+)$/);
  if (upper === 'DELETE' && delDocMatch) {
    requireUser();
    const id = delDocMatch[1];
    try {
      await deleteDoc(doc(db, 'documents', id));
      return { status: 200, data: { deleted: true } };
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `documents/${id}`);
    }
  }

  // --- ACCESS REQUESTS (CONSENT) ---
  if (upper === 'GET' && pathname === '/api/access-requests/patient') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(collection(db, 'accessRequests'), where('patientUid', '==', u.uid), limit(50))
      );
      return {
        status: 200,
        data: snap.docs.map((d) => {
          const r = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            doctorName: r.doctorName || 'Doctor',
            doctorSpecialization: r.doctorSpecialization || 'Specialist',
            reason: r.reason || '',
            status: r.status || 'PENDING',
            requestedAt: toIso(r.createdAt),
            createdAt: toIso(r.createdAt),
          };
        }),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'accessRequests');
    }
  }

  if (upper === 'POST' && pathname === '/api/access-requests/request') {
    const u = requireUser();
    const myProfile = await getMyProfile();
    const patientUid = String(data?.patientId || '');
    const patientName = String(data?.patientName || 'Patient').slice(0, 120);
    const reason = String(data?.reason || 'Review prior medical records').slice(0, 500);
    const reqId = `${u.uid}_${patientUid}`;
    try {
      const ref = doc(db, 'accessRequests', reqId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, { reason, status: 'PENDING', updatedAt: serverTimestamp() });
      } else {
        await setDoc(ref, {
          id: reqId,
          doctorUid: u.uid,
          doctorName: myProfile.fullName,
          doctorSpecialization: myProfile.specialization || 'Specialist',
          patientUid,
          patientName,
          reason,
          status: 'PENDING',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await createNotification(
        patientUid,
        'Record access request',
        `Dr. ${myProfile.fullName} requested read-only access to your medical records.`,
        'CONSENT'
      );
      return { status: 201, data: { id: reqId, status: 'PENDING' } };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `accessRequests/${reqId}`);
    }
  }

  const accRespondMatch = pathname.match(/^\/api\/access-requests\/([^/]+)\/(respond|revoke)$/);
  if (upper === 'POST' && accRespondMatch) {
    requireUser();
    const reqId = accRespondMatch[1];
    const mode = accRespondMatch[2];
    const status =
      mode === 'revoke'
        ? 'REVOKED'
        : String(data?.decision || '').toUpperCase() === 'APPROVED' || data?.approved === true
        ? 'APPROVED'
        : 'DENIED';
    try {
      await updateDoc(doc(db, 'accessRequests', reqId), {
        status,
        updatedAt: serverTimestamp(),
      });
      return { status: 200, data: { id: reqId, status } };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `accessRequests/${reqId}`);
    }
  }

  // --- FEEDBACK ---
  if (upper === 'POST' && pathname === '/api/feedbacks/submit') {
    const u = requireUser();
    const myProfile = await getMyProfile();
    const aptId = String(data?.appointmentId || '');
    const rating = Math.min(5, Math.max(1, Number(data?.rating || 5)));
    const comment = String(data?.comment || data?.comments || '').slice(0, 1000);
    const fbId = makeId('fb');
    try {
      await runTransaction(db, async (tx) => {
        const aptRef = doc(db, 'appointments', aptId);
        const snap = await tx.get(aptRef);
        if (!snap.exists()) throw makeHttpError(404, 'Appointment not found.');
        const a = snap.data() as Record<string, unknown>;
        if (a.patientUid !== u.uid) throw makeHttpError(403, 'Forbidden.');
        tx.set(doc(db, 'feedbacks', fbId), {
          id: fbId,
          appointmentId: aptId,
          patientUid: u.uid,
          patientName: myProfile.fullName,
          doctorUid: String(a.doctorUid),
          rating,
          comment,
          createdAt: serverTimestamp(),
        });
        tx.update(aptRef, { hasFeedback: true, updatedAt: serverTimestamp() });
      });
      return { status: 201, data: { id: fbId } };
    } catch (error) {
      if ((error as { response?: unknown }).response) throw error;
      handleFirestoreError(error, OperationType.CREATE, `feedbacks/${fbId}`);
    }
  }

  if (upper === 'GET' && pathname === '/api/feedbacks/doctor/my-reviews') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(collection(db, 'feedbacks'), where('doctorUid', '==', u.uid), limit(50))
      );
      return {
        status: 200,
        data: snap.docs.map((d) => ({
          ...(d.data() as Record<string, unknown>),
          id: d.id,
          createdAt: toIso(d.data().createdAt),
        })),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'feedbacks');
    }
  }

  // --- NOTIFICATIONS ---
  if (upper === 'GET' && pathname === '/api/notifications/my-alerts') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(collection(db, 'notifications'), where('userId', '==', u.uid), limit(50))
      );
      const list = snap.docs
        .map((d) => {
          const n = d.data() as Record<string, unknown>;
          return {
            id: d.id,
            title: n.title || 'MedVault Alert',
            message: n.message || '',
            type: n.type || 'INFO',
            read: Boolean(n.read),
            createdAt: toIso(n.createdAt),
          };
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { status: 200, data: list };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    }
  }

  const readOneMatch = pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (upper === 'PUT' && readOneMatch) {
    requireUser();
    const id = readOneMatch[1];
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
      return { status: 200, data: { read: true } };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
    }
  }

  if (upper === 'PUT' && pathname === '/api/notifications/read-all') {
    const u = requireUser();
    try {
      const snap = await getDocs(
        query(
          collection(db, 'notifications'),
          where('userId', '==', u.uid),
          where('read', '==', false),
          limit(50)
        )
      );
      const batch = writeBatch(db);
      for (const d of snap.docs) {
        batch.update(d.ref, { read: true });
      }
      await batch.commit();
      return { status: 200, data: { updated: snap.size } };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  }

  // --- ADMIN ---
  if (upper === 'GET' && (pathname === '/api/admin/overview' || pathname === '/api/admin/dashboard')) {
    requireUser();
    try {
      const [usersSnap, docsSnap, aptsSnap, rxSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'publicDoctors'), limit(100))),
        getDocs(query(collection(db, 'appointments'), limit(100))),
        getDocs(query(collection(db, 'prescriptions'), limit(100))),
      ]);
      const users = usersSnap.docs.map((d) => formatUserDoc(d.id, d.data() as Record<string, unknown>));
      const doctors = docsSnap.docs.map((d) => d.data() as Record<string, unknown>);
      const apts = aptsSnap.docs
        .map((d) => formatAppointmentDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      const totalRevenue = apts
        .filter((a) => a.status === 'PAID' || a.status === 'COMPLETED')
        .reduce((s, a) => s + Number(a.amountPaid ?? a.doctor.consultationFees ?? 0), 0);

      const pendingDoctors = doctors
        .filter((d) => !d.verified)
        .map((d) => ({
          id: String(d.doctorUid),
          specialization: String(d.specialization || 'Specialist'),
          licenseNumber: String(d.licenseNumber || ''),
          user: { fullName: String(d.fullName || 'Doctor'), email: '' },
        }));

      return {
        status: 200,
        data: {
          totalUsers: users.length,
          totalPatients: users.filter((u) => u.role === 'PATIENT').length,
          totalDoctors: doctors.length,
          unverifiedDoctors: pendingDoctors.length,
          totalAppointments: apts.length,
          completedAppointments: apts.filter((a) => a.status === 'COMPLETED').length,
          totalPrescriptions: rxSnap.size,
          totalRevenue,
          pendingDoctors,
          recentAppointments: apts.slice(0, 8),
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'admin');
    }
  }

  if (upper === 'GET' && pathname === '/api/admin/users') {
    requireUser();
    try {
      const snap = await getDocs(query(collection(db, 'users'), limit(100)));
      return {
        status: 200,
        data: snap.docs.map((d) => {
          const u = formatUserDoc(d.id, d.data() as Record<string, unknown>);
          return { ...u, doctorId: u.role === 'DOCTOR' ? u.uid : null };
        }),
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  }

  if (upper === 'POST' && pathname === '/api/admin/doctors') {
    const adminUser = requireUser();
    if (!isBootstrappedAdmin(adminUser.email, adminUser.emailVerified)) {
      throw makeHttpError(403, 'Administrator access required.');
    }

    const email = String(data?.email || '').trim().toLowerCase().slice(0, 200);
    const password = String(data?.password || '');
    const fullName = String(data?.fullName || '').trim().slice(0, 120);
    const specialization = String(data?.specialization || '').trim().slice(0, 100);
    const hospitalName = String(data?.hospitalName || '').trim().slice(0, 150) || 'MedVault Partner Clinic';
    const designation = String(data?.designation || '').trim().slice(0, 100) || 'Consultant';
    const gender = String(data?.gender || 'OTHER').trim().slice(0, 24);
    const phone = String(data?.phone || '').trim().slice(0, 32);
    const licenseNumber = String(data?.licenseNumber || '').trim().slice(0, 64) || 'PENDING-VERIFICATION';
    const clinicAddress = String(data?.clinicAddress || '').trim().slice(0, 300);
    const area = String(data?.area || '').trim().slice(0, 120);
    const city = String(data?.city || '').trim().slice(0, 100);
    const state = String(data?.state || '').trim().slice(0, 100);
    const pincode = String(data?.pincode || '').trim().slice(0, 20);
    const experienceYears = Math.max(0, Math.min(80, Number(data?.experienceYears || 0) || 0));
    const consultationFees = Math.max(0, Math.min(100000, Number(data?.consultationFees || 600) || 0));
    const verified = data?.verified !== false;

    if (!email || !email.includes('@')) {
      throw makeHttpError(400, 'Please enter a valid email address.');
    }
    if (password.length < 6) {
      throw makeHttpError(400, 'Password must be at least 6 characters.');
    }
    if (!fullName || !specialization) {
      throw makeHttpError(400, 'Doctor name and specialization are required.');
    }

    const secondaryName = `doctor-creator-${Date.now()}`;
    const secondaryApp = initializeApp(firebaseConfig, secondaryName);
    const secondaryAuth = getSecondaryAuth(secondaryApp);
    let newUid = '';

    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
      newUid = cred.user.uid;
    } catch (authErr) {
      const code = String((authErr as { code?: string })?.code || '');
      if (code === 'auth/email-already-in-use') {
        throw makeHttpError(409, 'An account with this email already exists.');
      }
      if (code === 'auth/invalid-email') {
        throw makeHttpError(400, 'Please provide a valid email address.');
      }
      if (code === 'auth/weak-password') {
        throw makeHttpError(400, 'Password must be at least 6 characters.');
      }
      if (code === 'auth/operation-not-allowed') {
        throw makeHttpError(
          400,
          'Enable Email/Password sign-in in Firebase Console (Authentication → Sign-in method) to create doctor logins.'
        );
      }
      throw makeHttpError(400, 'Could not create doctor login account.');
    } finally {
      try {
        await signOutSecondary(secondaryAuth);
      } catch {
        // ignore cleanup signout error
      }
      try {
        await deleteApp(secondaryApp);
      } catch {
        // ignore cleanup delete error
      }
    }

    try {
      const batch = writeBatch(db);
      batch.set(
        doc(db, 'users', newUid),
        cleanObj({
          uid: newUid,
          email,
          fullName,
          role: 'DOCTOR',
          active: true,
          verified,
          gender,
          phone: phone || undefined,
          designation,
          specialization,
          hospitalName,
          clinicAddress: clinicAddress || undefined,
          area: area || undefined,
          city: city || undefined,
          state: state || undefined,
          pincode: pincode || undefined,
          licenseNumber,
          experienceYears,
          consultationFees,
          availability: DEFAULT_AVAILABILITY,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      batch.set(
        doc(db, 'publicDoctors', newUid),
        cleanObj({
          doctorUid: newUid,
          fullName,
          specialization,
          designation,
          hospitalName,
          clinicAddress: clinicAddress || undefined,
          area: area || undefined,
          city: city || undefined,
          state: state || undefined,
          pincode: pincode || undefined,
          licenseNumber,
          experienceYears,
          consultationFees,
          verified,
          active: true,
          availability: DEFAULT_AVAILABILITY,
          averageRating: 0,
          reviewCount: 0,
          updatedAt: serverTimestamp(),
        })
      );
      await batch.commit();
      return {
        status: 201,
        data: {
          id: newUid,
          uid: newUid,
          doctorId: newUid,
          email,
          fullName,
          role: 'DOCTOR',
          specialization,
          verified,
          active: true,
        },
      };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${newUid}`);
    }
  }

  const statusMatch = pathname.match(/^\/api\/admin\/users\/([^/]+)\/status$/);
  if (upper === 'PUT' && statusMatch) {
    requireUser();
    const targetUid = statusMatch[1];
    const active = Boolean(data?.active);
    try {
      await updateDoc(doc(db, 'users', targetUid), { active, updatedAt: serverTimestamp() });
      const pubRef = doc(db, 'publicDoctors', targetUid);
      const pubSnap = await getDoc(pubRef);
      if (pubSnap.exists()) {
        await updateDoc(pubRef, { active, updatedAt: serverTimestamp() });
      }
      return { status: 200, data: { id: targetUid, active } };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
    }
  }

  const verifyMatch = pathname.match(/^\/api\/admin\/doctors\/([^/]+)\/verify$/);
  if (upper === 'PUT' && verifyMatch) {
    requireUser();
    const docUid = verifyMatch[1];
    const verified = Boolean(data?.verified);
    try {
      const batch = writeBatch(db);
      const pubRef = doc(db, 'publicDoctors', docUid);
      batch.update(pubRef, { verified, updatedAt: serverTimestamp() });
      const userRef = doc(db, 'users', docUid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        batch.update(userRef, { verified, updatedAt: serverTimestamp() });
      }
      await batch.commit();
      return { status: 200, data: { id: docUid, verified } };
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `publicDoctors/${docUid}`);
    }
  }

  if (upper === 'GET' && pathname === '/api/admin/appointments') {
    requireUser();
    try {
      const snap = await getDocs(query(collection(db, 'appointments'), limit(100)));
      const list = snap.docs
        .map((d) => formatAppointmentDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { status: 200, data: list };
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'appointments');
    }
  }

  throw makeHttpError(404, `Endpoint not found: ${upper} ${pathname}`);
}
