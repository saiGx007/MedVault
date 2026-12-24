import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import Layout from './components/Layout';
import { LocationProvider } from './context/LocationContext';
import LocationPickerModal from './components/LocationPickerModal';

import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Register from './pages/Register';
import Profile from './pages/Profile';
import NotificationsPage from './pages/NotificationsPage';

import PatientDashboard from './pages/PatientDashboard';
import BookAppointment from './pages/BookAppointment';
import MyBookings from './pages/MyBookings';
import PaymentGateway from './pages/PaymentGateway';
import MedicalRecords from './pages/MedicalRecords';
import PatientAccessRequests from './pages/PatientAccessRequests';
import PatientFeedback from './pages/PatientFeedback';
import NearbyHospitals from './pages/NearbyHospitals';

import DoctorDashboard from './pages/DoctorDashboard';
import DoctorPendingRequests from './pages/DoctorPendingRequests';
import DoctorConsultations from './pages/DoctorConsultations';
import DoctorPatients from './pages/DoctorPatients';
import DoctorSchedule from './pages/DoctorSchedule';
import DoctorHistory from './pages/DoctorHistory';
import DoctorFeedbacks from './pages/DoctorFeedbacks';
import PrescriptionPage from './pages/PrescriptionPage';

import AdminDashboard from './pages/AdminDashboard';
import AdminUsers from './pages/AdminUsers';
import AdminAppointments from './pages/AdminAppointments';

function PatientPortalShell() {
  return (
    <>
      <Layout />
      <LocationPickerModal />
    </>
  );
}

function App() {
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const handleQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuota);
  }, []);

  return (
    <LocationProvider>
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/documentation/javascript/usage-and-billing"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Patient Portal */}
          <Route
            path="/patient"
            element={
              <ProtectedRoute allowedRole="PATIENT">
                <PatientPortalShell />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<PatientDashboard />} />
            <Route path="book" element={<BookAppointment />} />
            <Route path="hospitals" element={<NearbyHospitals />} />
            <Route path="book-appointment" element={<Navigate to="/patient/book" replace />} />
            <Route path="bookings" element={<MyBookings />} />
            <Route path="appointments" element={<Navigate to="/patient/bookings" replace />} />
            <Route path="medical-records" element={<MedicalRecords />} />
            <Route path="access-requests" element={<PatientAccessRequests />} />
            <Route path="feedback/:appointmentId" element={<PatientFeedback />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="profile" element={<Profile />} />
          </Route>

        <Route
          path="/patient/payment-gateway"
          element={
            <ProtectedRoute allowedRole="PATIENT">
              <PaymentGateway />
            </ProtectedRoute>
          }
        />

        {/* Doctor Portal */}
        <Route
          path="/doctor"
          element={
            <ProtectedRoute allowedRole="DOCTOR">
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<DoctorDashboard />} />
          <Route path="pending" element={<DoctorPendingRequests />} />
          <Route path="consultations" element={<DoctorConsultations />} />
          <Route path="appointments" element={<DoctorConsultations />} />
          <Route path="patients" element={<DoctorPatients />} />
          <Route path="schedule" element={<DoctorSchedule />} />
          <Route path="history" element={<DoctorHistory />} />
          <Route path="feedbacks" element={<DoctorFeedbacks />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<Profile />} />
          <Route path="prescription/:appointmentId" element={<PrescriptionPage />} />
        </Route>

        {/* Admin Console */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRole="ADMIN">
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="appointments" element={<AdminAppointments />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        <Route path="/" element={<LandingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </LocationProvider>
  );
}

export default App;