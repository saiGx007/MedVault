import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Bell } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';
import LocationSelectorButton from './LocationSelectorButton';

const ROUTE_TITLES = {
  dashboard: 'Overview',
  book: 'Book Visit',
  hospitals: 'Nearby Hospitals',
  bookings: 'My Bookings',
  'medical-records': 'Medical Records',
  'access-requests': 'Access Consent',
  notifications: 'Notifications',
  profile: 'Profile',
  pending: 'Pending Requests',
  consultations: 'Consultations',
  appointments: 'Appointments',
  patients: 'Patients & Vaults',
  schedule: 'Availability',
  history: 'History',
  feedbacks: 'Reviews',
  users: 'Users & Licensing',
  feedback: 'Consultation Review',
  prescription: 'Prescription',
};

const ROLE_LABELS = {
  PATIENT: 'Patient Portal',
  DOCTOR: 'Doctor Portal',
  ADMIN: 'Admin Console',
};

export default function Navbar({ onOpenMobile }) {
  const { user, unreadCount } = useAuth();
  const location = useLocation();
  const role = user?.role || 'PATIENT';
  const rolePrefix = `/${role.toLowerCase()}`;

  const segments = location.pathname.split('/').filter(Boolean);
  const pageKey = segments[1] || 'dashboard';
  const pageTitle = ROUTE_TITLES[pageKey] || 'Overview';

  return (
    <header className="h-14 lg:h-[68px] pt-safe bg-white/95 backdrop-blur-md border-b border-[#e2e8f0] sticky top-0 z-20 px-3 sm:px-5 lg:px-8 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center -ml-1 text-[#475569] hover:text-[#0f172a] rounded-xl active:bg-slate-100"
          aria-label="Open navigation menu"
        >
          <Menu size={20} />
        </button>
        <div className="lg:hidden min-w-0 flex items-center gap-2">
          {role === 'PATIENT' ? (
            <LocationSelectorButton compact />
          ) : (
            <span className="text-base font-semibold text-[#0f172a] truncate">
              {pageTitle}
            </span>
          )}
        </div>
        <div className="hidden lg:flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 text-sm min-w-0 truncate">
            <span className="text-[#475569] whitespace-nowrap">
              {ROLE_LABELS[role] || 'Workspace'}
            </span>
            <span className="text-[#cbd5e1]" aria-hidden="true">/</span>
            <span className="font-semibold text-[#0f172a] truncate">{pageTitle}</span>
          </div>
          {role === 'PATIENT' && <LocationSelectorButton />}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        <Link
          to={`${rolePrefix}/notifications`}
          aria-label="View notifications"
          className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#475569] hover:bg-[#eef2f7] hover:text-[#0f172a] transition-colors"
        >
          <Bell size={19} strokeWidth={1.8} />
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#2563eb] text-white font-mono text-[10px] font-medium flex items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Link>

        <Link
          to={`${rolePrefix}/profile`}
          className="min-h-[44px] flex items-center gap-2.5 pl-1 pr-1 sm:pr-2.5 py-1 rounded-full border border-transparent hover:border-[#e2e8f0] hover:bg-[#f4f6fa] transition-all shrink-0"
        >
          <Avatar name={user?.fullName} email={user?.email} size="sm" />
          <span className="text-sm font-medium text-[#0f172a] hidden sm:inline max-w-[160px] truncate">
            {user?.fullName || 'Account'}
          </span>
        </Link>
      </div>
    </header>
  );
}