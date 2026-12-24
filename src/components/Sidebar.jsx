import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CalendarPlus,
  CalendarClock,
  FileText,
  ShieldCheck,
  Bell,
  User,
  LogOut,
  Inbox,
  Stethoscope,
  Users,
  CalendarRange,
  History,
  MessageSquare,
  X,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import MedVaultLogo from './MedVaultLogo';
import Avatar from './Avatar';

const MENU_BY_ROLE = {
  PATIENT: [
    { name: 'Overview', icon: LayoutDashboard, path: '/patient/dashboard' },
    { name: 'Book Visit', icon: CalendarPlus, path: '/patient/book' },
    { name: 'Hospitals', icon: Building2, path: '/patient/hospitals' },
    { name: 'My Bookings', icon: CalendarClock, path: '/patient/bookings' },
    { name: 'Medical Records', icon: FileText, path: '/patient/medical-records' },
    { name: 'Access Consent', icon: ShieldCheck, path: '/patient/access-requests' },
    { name: 'Notifications', icon: Bell, path: '/patient/notifications', showUnread: true },
    { name: 'Profile', icon: User, path: '/patient/profile' },
  ],
  DOCTOR: [
    { name: 'Overview', icon: LayoutDashboard, path: '/doctor/dashboard' },
    { name: 'Pending Requests', icon: Inbox, path: '/doctor/pending' },
    { name: 'Consultations', icon: Stethoscope, path: '/doctor/consultations' },
    { name: 'Patients & Vaults', icon: Users, path: '/doctor/patients' },
    { name: 'Availability', icon: CalendarRange, path: '/doctor/schedule' },
    { name: 'History', icon: History, path: '/doctor/history' },
    { name: 'Reviews', icon: MessageSquare, path: '/doctor/feedbacks' },
    { name: 'Notifications', icon: Bell, path: '/doctor/notifications', showUnread: true },
    { name: 'Profile', icon: User, path: '/doctor/profile' },
  ],
  ADMIN: [
    { name: 'Overview', icon: LayoutDashboard, path: '/admin/dashboard' },
    { name: 'Users & Licensing', icon: Users, path: '/admin/users' },
    { name: 'Appointments', icon: CalendarClock, path: '/admin/appointments' },
    { name: 'Notifications', icon: Bell, path: '/admin/notifications', showUnread: true },
    { name: 'Profile', icon: User, path: '/admin/profile' },
  ],
};

const ROLE_SUB = {
  PATIENT: 'Patient Account',
  DOCTOR: 'Physician Portal',
  ADMIN: 'Administrator',
};

export default function Sidebar({ mobileOpen, onCloseMobile }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout, unreadCount } = useAuth();
  const role = user?.role || 'PATIENT';
  const items = MENU_BY_ROLE[role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  React.useEffect(() => {
    if (!mobileOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseMobile?.();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileOpen, onCloseMobile]);

  const navContent = (
    <div className="flex flex-col h-full bg-[#0f172a] text-white pb-safe">
      <div className="h-[68px] px-5 flex items-center justify-between border-b border-white/10 shrink-0">
        <Link
          to={`/${role.toLowerCase()}/dashboard`}
          onClick={onCloseMobile}
          className="hover:opacity-90 transition-opacity"
        >
          <MedVaultLogo size={30} theme="dark" wordmarkClass="text-[19px]" />
        </Link>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center text-white/70 hover:text-white rounded-lg"
          aria-label="Close navigation menu"
        >
          <X size={20} />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1" aria-label="Primary navigation">
        {items.map((item) => {
          const isActive =
            location.pathname === item.path ||
            (item.path.endsWith('/consultations') && location.pathname === '/doctor/appointments');
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onCloseMobile}
              className={`min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                isActive
                  ? 'bg-[#2563eb] text-white shadow-md shadow-[#2563eb]/25'
                  : 'text-[#cbd5e1] hover:bg-white/8 hover:text-white'
              }`}
            >
              <item.icon
                size={17}
                strokeWidth={isActive ? 2.1 : 1.75}
                className={isActive ? 'text-white shrink-0' : 'shrink-0'}
              />
              <span className="truncate flex-1">{item.name}</span>
              {item.showUnread && unreadCount > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums px-1.5 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-[#2563eb]/25 text-[#93c5fd]'
                  }`}
                >
                  {unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
        <Link
          to={`/${role.toLowerCase()}/profile`}
          onClick={onCloseMobile}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/8 transition-colors"
        >
          <Avatar name={user?.fullName} email={user?.email} size="sm" className="border-white/20" />
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">{user?.fullName || 'Account'}</p>
            <p className="text-[11px] text-[#94a3b8] truncate">{ROLE_SUB[role]}</p>
          </div>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-medium text-[#cbd5e1] hover:bg-white/8 hover:text-[#f8b4b0] transition-colors whitespace-nowrap"
        >
          <LogOut size={15} strokeWidth={1.8} />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block fixed inset-y-0 left-0 w-[256px] z-30">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-[#0f172a]/55 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <aside className="relative w-[272px] max-w-[84vw] h-full z-10 shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}