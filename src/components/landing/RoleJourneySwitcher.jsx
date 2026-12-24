import React, { useState } from 'react';
import { ArrowRight, HeartPulse, Stethoscope } from 'lucide-react';

const JOURNEYS = {
  patient: {
    label: 'For patients',
    image: '/src/assets/images/landing_patient_care_1798001917297.jpg',
    imageAlt: 'Doctor speaking warmly with a patient during a consultation',
    headline: 'Keep every visit and prescription in one calm space',
    description:
      'Skip phone tag and scattered folders. Book an open appointment, share only the records you choose, and leave with clear guidance after every consultation.',
    ctaLabel: 'Join as a patient',
    steps: [
      {
        num: '01',
        title: 'Create your profile',
        summary: 'Sign in with Google and finish your basic care details in moments.',
        detail: 'Keep emergency notes, contact preferences, and appointment alerts neatly organized so every check-in feels effortless.',
      },
      {
        num: '02',
        title: 'Pick a verified doctor',
        summary: 'Browse specialties and reserve an open slot that matches your day.',
        detail: 'View available hours across cardiology, internal medicine, pediatrics, and more—then receive instant confirmation once booked.',
      },
      {
        num: '03',
        title: 'Follow up with clarity',
        summary: 'Read prescriptions, control record sharing, and leave visit feedback.',
        detail: 'Every medication schedule and doctor note stays ready whenever you return, and you choose which specialist can view your past reports.',
      },
    ],
  },
  doctor: {
    label: 'For doctors',
    image: '/src/assets/images/landing_doctor_clinic_desk_1798003841696.jpg',
    imageAlt: 'Physician reviewing a clinic appointment schedule at a sunlit wooden desk',
    headline: 'Spend more focus on patients and less on paperwork',
    description:
      'Set your weekly clinic hours once, review incoming appointment requests cleanly, and share clear digital prescriptions right from your consultation desk.',
    ctaLabel: 'Join as a doctor',
    steps: [
      {
        num: '01',
        title: 'Set up your practice profile',
        summary: 'Add your specialty, clinic details, and consultation hours.',
        detail: 'Your profile helps patients understand what you treat and when you are available, with no clutter or double-booked slots.',
      },
      {
        num: '02',
        title: 'Manage daily visits smoothly',
        summary: 'Accept pending requests and stay aligned with your weekly schedule.',
        detail: 'Move between consultations, past visit notes, and follow-up schedules from one organized workspace built for calm clinics.',
      },
      {
        num: '03',
        title: 'Share records & prescriptions',
        summary: 'View patient-approved history and send structured care plans.',
        detail: 'Patients grant access only when needed, while your prescriptions remain easy for families to read, save, and follow accurately.',
      },
    ],
  },
};

export default function RoleJourneySwitcher({ onJoin, isAuthenticated }) {
  const [role, setRole] = useState('patient');
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [imgFailed, setImgFailed] = useState({});

  const current = JOURNEYS[role];

  const handleRoleSwitch = (nextRole) => {
    setRole(nextRole);
    setActiveStepIndex(0);
  };

  return (
    <section id="how-it-works" className="bg-[#f8fafc] border-y border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5 sm:gap-6 mb-10 sm:mb-12">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#0f172a]">
              How MedVault works
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Switch between the patient and doctor experience to see how care stays simple on both sides.
            </p>
          </div>

          {/* Interactive Role Segmented Control */}
          <div
            role="tablist"
            aria-label="Choose perspective"
            className="grid grid-cols-2 sm:inline-flex items-center p-1 bg-white border border-slate-200 rounded-xl shadow-sm shrink-0 w-full sm:w-auto"
          >
            {[
              { id: 'patient', label: 'For patients', icon: HeartPulse },
              { id: 'doctor', label: 'For doctors', icon: Stethoscope },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = role === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleRoleSwitch(tab.id)}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#2563eb] text-white shadow-sm'
                      : 'text-slate-600 hover:text-[#0f172a]'
                  }`}
                >
                  <Icon size={15} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          key={role}
          className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch animate-view"
        >
          {/* Left: Interactive 3-Step Journey */}
          <div className="lg:col-span-6 flex flex-col justify-between">
            <div>
              <h3 className="text-2xl font-semibold text-[#0f172a] tracking-tight">
                {current.headline}
              </h3>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                {current.description}
              </p>

              <div className="mt-8 space-y-3">
                {current.steps.map((step, idx) => {
                  const isOpen = activeStepIndex === idx;
                  return (
                    <button
                      key={step.num}
                      type="button"
                      onClick={() => setActiveStepIndex(idx)}
                      aria-expanded={isOpen}
                      className={`w-full text-left p-5 rounded-xl border transition-all duration-150 cursor-pointer ${
                        isOpen
                          ? 'bg-white border-[#2563eb]/60 shadow-[0_10px_28px_-18px_rgba(37,99,235,0.28)]'
                          : 'bg-transparent border-slate-200 hover:bg-white/70'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums mt-1 ${
                            isOpen ? 'text-[#2563eb]' : 'text-slate-400'
                          }`}
                        >
                          {step.num}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-base font-semibold text-[#0f172a]">
                            {step.title}
                          </p>
                          <p className="text-sm text-slate-600 mt-1">{step.summary}</p>
                          {isOpen && (
                            <p className="text-sm text-slate-500 mt-3 pt-3 border-t border-slate-100 leading-relaxed animate-view">
                              {step.detail}
                            </p>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-8">
              <button
                type="button"
                onClick={onJoin}
                className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#0f172a] hover:bg-slate-800 text-white text-sm font-semibold rounded-xl sm:rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{isAuthenticated ? 'Open dashboard' : current.ctaLabel}</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>

          {/* Right: Matched Editorial Photograph */}
          <div className="lg:col-span-6 flex">
            <div className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[4/3] lg:aspect-auto lg:min-h-[420px]">
              {!imgFailed[current.image] ? (
                <img
                  src={current.image}
                  alt={current.imageAlt}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgFailed((prev) => ({ ...prev, [current.image]: true }))
                  }
                  className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.02]"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-10 text-center bg-gradient-to-br from-[#eff6ff] to-slate-100">
                  {role === 'patient' ? (
                    <HeartPulse size={36} className="text-[#2563eb] mb-3" />
                  ) : (
                    <Stethoscope size={36} className="text-[#2563eb] mb-3" />
                  )}
                  <p className="text-base font-semibold text-[#0f172a]">{current.label}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
