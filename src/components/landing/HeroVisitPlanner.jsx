import React, { useState } from 'react';
import { ArrowRight, Calendar, Check, Clock, MapPin } from 'lucide-react';

const SPECIALTY_OPTIONS = [
  {
    id: 'cardiology',
    label: 'Cardiology',
    doctor: 'Dr. Rohan Mehta',
    role: 'Heart & Vascular Specialist',
    avatar: '/src/assets/images/doctor_avatar_mehta_1797839554874.jpg',
    clinic: 'East Wing · Room 204',
    slots: ['09:30 AM', '11:00 AM', '02:15 PM', '04:00 PM'],
    duration: '30 min',
  },
  {
    id: 'internal',
    label: 'Internal Medicine',
    doctor: 'Dr. Priya Nair',
    role: 'Primary Care Physician',
    avatar: '/src/assets/images/doctor_avatar_smith_1797839554847.jpg',
    clinic: 'Main Clinic · Room 108',
    slots: ['10:00 AM', '11:30 AM', '01:45 PM', '03:30 PM'],
    duration: '25 min',
  },
  {
    id: 'pediatrics',
    label: 'Pediatrics',
    doctor: 'Dr. Priya Nair',
    role: 'Family & Child Care',
    avatar: '/src/assets/images/doctor_avatar_smith_1797839554847.jpg',
    clinic: 'Family Care · Room 112',
    slots: ['09:00 AM', '10:30 AM', '02:00 PM', '04:30 PM'],
    duration: '20 min',
  },
  {
    id: 'dermatology',
    label: 'Dermatology',
    doctor: 'Dr. Rohan Mehta',
    role: 'Skin & Allergy Care',
    avatar: '/src/assets/images/doctor_avatar_mehta_1797839554874.jpg',
    clinic: 'West Pavilion · Room 305',
    slots: ['09:45 AM', '12:00 PM', '03:00 PM', '05:00 PM'],
    duration: '20 min',
  },
];

const DAY_OPTIONS = [
  { id: 'tomorrow', label: 'Tomorrow', date: 'Wed' },
  { id: 'thu', label: 'Thu', date: '24 Dec' },
  { id: 'fri', label: 'Fri', date: '25 Dec' },
  { id: 'mon', label: 'Mon', date: '28 Dec' },
];

export default function HeroVisitPlanner({ onProceed, isAuthenticated }) {
  const [specialtyId, setSpecialtyId] = useState('cardiology');
  const [dayId, setDayId] = useState('tomorrow');
  const [visitType, setVisitType] = useState('First visit');
  const [selectedSlot, setSelectedSlot] = useState('11:00 AM');
  const [confirmed, setConfirmed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState({});

  const specialty =
    SPECIALTY_OPTIONS.find((item) => item.id === specialtyId) || SPECIALTY_OPTIONS[0];
  const day = DAY_OPTIONS.find((item) => item.id === dayId) || DAY_OPTIONS[0];

  const handleSpecialtyChange = (id) => {
    const next = SPECIALTY_OPTIONS.find((item) => item.id === id);
    setSpecialtyId(id);
    setConfirmed(false);
    if (next && !next.slots.includes(selectedSlot)) {
      setSelectedSlot(next.slots[1] || next.slots[0]);
    }
  };

  const handleDayChange = (id) => {
    setDayId(id);
    setConfirmed(false);
  };

  const handleSlotChange = (slot) => {
    setSelectedSlot(slot);
    setConfirmed(false);
  };

  const initials = specialty.doctor
    .split(' ')
    .filter((part) => part !== 'Dr.')
    .map((part) => part[0])
    .join('')
    .slice(0, 2);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-[0_18px_48px_-24px_rgba(15,23,42,0.16)] p-4 sm:p-7 flex flex-col justify-between h-full">
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-semibold text-[#0f172a]">Plan a visit</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Interactive preview · Try selecting a specialty and time
            </p>
          </div>
          <div
            role="group"
            aria-label="Visit type"
            className="grid grid-cols-2 sm:inline-flex items-center p-1 bg-slate-100 rounded-lg shrink-0 w-full sm:w-auto"
          >
            {['First visit', 'Follow-up'].map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => {
                  setVisitType(type);
                  setConfirmed(false);
                }}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  visitType === type
                    ? 'bg-white text-[#0f172a] shadow-sm'
                    : 'text-slate-600 hover:text-[#0f172a]'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>

        {/* Specialty Tabs */}
        <div className="mt-5">
          <label className="block text-xs font-medium text-slate-600 mb-2">
            Specialty
          </label>
          <div className="grid grid-cols-2 gap-2">
            {SPECIALTY_OPTIONS.map((item) => {
              const active = item.id === specialtyId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSpecialtyChange(item.id)}
                  className={`min-h-[44px] px-3 py-2.5 rounded-lg text-left text-xs font-medium border transition-all duration-150 cursor-pointer whitespace-nowrap truncate ${
                    active
                      ? 'bg-[#eff6ff] border-[#2563eb] text-[#1d4ed8]'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Doctor Preview */}
        <div className="mt-5 flex items-center gap-3.5 py-3.5 border-y border-slate-100">
          {!avatarFailed[specialty.avatar] ? (
            <img
              src={specialty.avatar}
              alt={specialty.doctor}
              referrerPolicy="no-referrer"
              onError={() =>
                setAvatarFailed((prev) => ({ ...prev, [specialty.avatar]: true }))
              }
              className="w-11 h-11 rounded-full object-cover object-top shrink-0 border border-slate-200"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-[#eff6ff] text-[#2563eb] font-semibold text-sm flex items-center justify-center shrink-0">
              {initials}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#0f172a] truncate">
              {specialty.doctor}
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5 truncate">
              <span>{specialty.role}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{specialty.duration}</span>
            </p>
          </div>
          <div className="hidden sm:flex items-center gap-1 text-xs text-slate-500 shrink-0">
            <MapPin size={13} className="text-slate-400" />
            <span>{specialty.clinic.split(' · ')[0]}</span>
          </div>
        </div>

        {/* Day Selector */}
        <div className="mt-5">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
              <Calendar size={13} className="text-slate-400" />
              Preferred day
            </span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {DAY_OPTIONS.map((item) => {
              const active = item.id === dayId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleDayChange(item.id)}
                  className={`min-h-[48px] py-2 px-1.5 sm:px-2 rounded-lg text-center border transition-all duration-150 cursor-pointer ${
                    active
                      ? 'bg-[#0f172a] border-[#0f172a] text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span className="block text-xs font-semibold leading-tight truncate">
                    {item.label}
                  </span>
                  <span
                    className={`block text-[11px] mt-0.5 tabular-nums ${
                      active ? 'text-slate-300' : 'text-slate-500'
                    }`}
                  >
                    {item.date}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Slot Selector */}
        <div className="mt-4">
          <span className="text-xs font-medium text-slate-600 flex items-center gap-1.5 mb-2">
            <Clock size={13} className="text-slate-400" />
            Open times
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {specialty.slots.map((slot) => {
              const active = slot === selectedSlot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => handleSlotChange(slot)}
                  className={`min-h-[44px] py-2 px-2 rounded-lg text-xs font-medium tabular-nums border transition-all duration-150 cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#2563eb] border-[#2563eb] text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-[#2563eb]/50 hover:text-[#2563eb]'
                  }`}
                >
                  {slot}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Live Summary & Action */}
      <div className="mt-6 pt-4 border-t border-slate-100">
        {confirmed ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#eff6ff] rounded-xl p-3.5 animate-view">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-6 h-6 rounded-full bg-[#2563eb] text-white flex items-center justify-center shrink-0 mt-0.5">
                <Check size={14} strokeWidth={2.5} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#0f172a]">
                  Slot ready · {specialty.label}
                </p>
                <p className="text-xs text-slate-600 tabular-nums truncate">
                  {day.label} at {selectedSlot} · {visitType}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onProceed}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isAuthenticated ? 'Book now' : 'Sign in to book'}</span>
              <ArrowRight size={13} />
            </button>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-slate-600 tabular-nums truncate">
              <span className="font-semibold text-[#0f172a]">{specialty.label}</span>
              <span aria-hidden="true"> · </span>
              <span>
                {day.label}, {selectedSlot}
              </span>
            </p>
            <button
              type="button"
              onClick={() => setConfirmed(true)}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Preview slot</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
