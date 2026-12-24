import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CalendarClock,
  CalendarPlus,
  FileText,
  Inbox,
  LayoutDashboard,
  Menu,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const TABS_BY_ROLE = {
  PATIENT: [
    { label: 'Home', icon: LayoutDashboard, path: '/patient/dashboard' },
    { label: 'Book', icon: CalendarPlus, path: '/patient/book' },
    { label: 'Visits', icon: CalendarClock, path: '/patient/bookings' },
    { label: 'Records', icon: FileText, path: '/patient/medical-records' },
  ],
  DOCTOR: [
    { label: 'Home', icon: LayoutDashboard, path: '/doctor/dashboard' },
    { label: 'Requests', icon: Inbox, path: '/doctor/pending' },
    { label: 'Visits', icon: Stethoscope, path: '/doctor/consultations' },
    { label: 'Patients', icon: Users, path: '/doctor/patients' },
  ],
  ADMIN: [
    { label: 'Home', icon: LayoutDashboard, path: '/admin/dashboard' },
    { label: 'Users', icon: Users, path: '/admin/users' },
    { label: 'Visits', icon: CalendarClock, path: '/admin/appointments' },
  ],
};

export default function MobileBottomNav({ onOpenMore }) {
  const { user, unreadCount } = useAuth();
  const location = useLocation();
  const role = user?.role || 'PATIENT';
  const tabs = TABS_BY_ROLE[role] || TABS_BY_ROLE.PATIENT;
  const colClass = tabs.length === 3 ? 'grid-cols-4' : 'grid-cols-5';

  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
    >
      <div className={`grid ${colClass} items-center h-16 px-1`}>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            location.pathname === tab.path ||
            (tab.path.endsWith('/consultations') &&
              location.pathname === '/doctor/appointments');
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl transition-colors ${
                isActive ? 'text-[#2563eb]' : 'text-slate-500 active:bg-slate-100'
              }`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.2 : 1.75} />
              <span
                className={`text-[11px] leading-none whitespace-nowrap ${
                  isActive ? 'font-semibold' : 'font-medium'
                }`}
              >
                {tab.label}
              </span>
            </Link>
          );
        })}

        <button
          type="button"
          onClick={onOpenMore}
          aria-label="Open full menu"
          className="relative min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-xl text-slate-500 active:bg-slate-100 cursor-pointer"
        >
          <span className="relative">
            <Menu size={20} strokeWidth={1.75} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#2563eb] text-white text-[9px] font-semibold flex items-center justify-center leading-none">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </span>
          <span className="text-[11px] font-medium leading-none whitespace-nowrap">
            More
          </span>
        </button>
      </div>
    </nav>
  );
}
