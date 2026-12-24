import React, { useState } from 'react';
import {
  Bell,
  CalendarCheck,
  Check,
  ChevronRight,
  Download,
  FileText,
  Lock,
  ShieldCheck,
} from 'lucide-react';

const SERVICES = [
  {
    id: 'appointments',
    number: '01',
    icon: CalendarCheck,
    title: 'Specialist Appointments',
    shortDesc: 'Browse verified doctors and reserve open times in seconds.',
    headline: 'A calmer way to book clinic visits',
    description:
      'See open hours clearly before you commit. Choose your preferred day and time, confirm your visit right away, and reschedule cleanly whenever plans change.',
  },
  {
    id: 'prescriptions',
    number: '02',
    icon: FileText,
    title: 'Digital Prescriptions',
    shortDesc: 'Clear medication lists and follow-up guidance after every visit.',
    headline: 'Every prescription, readable and ready',
    description:
      'No misplaced paper slips. Review dosages, timing notes, and doctor guidance neatly organized after each consultation, ready to save or print anytime.',
  },
  {
    id: 'records',
    number: '03',
    icon: ShieldCheck,
    title: 'Private Medical Records',
    shortDesc: 'Choose which doctor can view your health history and for how long.',
    headline: 'Your health history stays under your control',
    description:
      'Keep lab reports, visit summaries, and clinical notes organized in one private place. Grant temporary access to a doctor when you need care, and revoke it anytime.',
  },
  {
    id: 'reminders',
    number: '04',
    icon: Bell,
    title: 'Care Reminders & Updates',
    shortDesc: 'Stay informed about confirmations, prescriptions, and follow-ups.',
    headline: 'Timely updates without the noise',
    description:
      'Receive helpful notices when a consultation is confirmed, when a new prescription is ready, or when it is time to check in for a follow-up visit.',
  },
];

const WEEK_SCHEDULE = [
  {
    day: 'Mon',
    date: '21',
    slots: [
      { time: '09:30 AM', doctor: 'Dr. Priya Nair', open: true },
      { time: '11:00 AM', doctor: 'Dr. Rohan Mehta', open: false },
      { time: '02:30 PM', doctor: 'Dr. Priya Nair', open: true },
    ],
  },
  {
    day: 'Tue',
    date: '22',
    slots: [
      { time: '10:00 AM', doctor: 'Dr. Rohan Mehta', open: true },
      { time: '01:15 PM', doctor: 'Dr. Priya Nair', open: true },
      { time: '04:00 PM', doctor: 'Dr. Rohan Mehta', open: true },
    ],
  },
  {
    day: 'Wed',
    date: '23',
    slots: [
      { time: '09:00 AM', doctor: 'Dr. Priya Nair', open: false },
      { time: '11:30 AM', doctor: 'Dr. Rohan Mehta', open: true },
      { time: '03:45 PM', doctor: 'Dr. Priya Nair', open: true },
    ],
  },
  {
    day: 'Thu',
    date: '24',
    slots: [
      { time: '10:15 AM', doctor: 'Dr. Rohan Mehta', open: true },
      { time: '12:30 PM', doctor: 'Dr. Priya Nair', open: true },
      { time: '04:15 PM', doctor: 'Dr. Rohan Mehta', open: false },
    ],
  },
];

const SAMPLE_PRESCRIPTIONS = [
  {
    id: 'heart',
    title: 'Annual Heart Check',
    doctor: 'Dr. Rohan Mehta',
    date: '14 Dec 2026',
    advice: 'Walk briskly 30 minutes daily and keep a morning blood pressure log for two weeks.',
    items: [
      { name: 'Omega-3 Fish Oil', dose: '1000 mg · Once daily after breakfast', timing: 'Morning' },
      { name: 'Magnesium Glycinate', dose: '200 mg · Before sleep', timing: 'Evening' },
    ],
  },
  {
    id: 'allergy',
    title: 'Seasonal Allergy Plan',
    doctor: 'Dr. Priya Nair',
    date: '04 Dec 2026',
    advice: 'Rinse sinuses after outdoor walks and schedule a brief follow-up if congestion lasts beyond ten days.',
    items: [
      { name: 'Cetirizine 10 mg', dose: '1 tablet · Once daily as needed', timing: 'Evening' },
      { name: 'Saline Nasal Spray', dose: '2 sprays · Morning and night', timing: 'Morning & Evening' },
    ],
  },
];

const INITIAL_PRIVACY = [
  { id: 'labs', label: 'Blood & Lab Reports', shared: true, updated: 'Updated 12 Dec' },
  { id: 'visits', label: 'Past Visit Summaries', shared: true, updated: 'Updated 04 Dec' },
  { id: 'imaging', label: 'Scan & Imaging Notes', shared: false, updated: 'Updated 19 Oct' },
];

const INITIAL_REMINDERS = [
  { id: 'r1', label: 'Morning visit confirmation sent', detail: 'Thu at 10:15 AM · Dr. Rohan Mehta', done: true },
  { id: 'r2', label: 'Bring recent lab report copy', detail: 'Attach privately before arriving', done: false },
  { id: 'r3', label: 'Share feedback after consultation', detail: 'Takes less than a minute', done: false },
];

function AppointmentsPreview() {
  const [dayIndex, setDayIndex] = useState(1);
  const [reservedKey, setReservedKey] = useState('1-10:00 AM');
  const activeDay = WEEK_SCHEDULE[dayIndex];

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <p className="text-sm font-semibold text-[#0f172a]">Open clinic schedule</p>
          <p className="text-xs text-slate-500 mt-0.5">Select a day and tap an open time</p>
        </div>
        <span className="text-xs text-slate-500 tabular-nums">December 2026</span>
      </div>

      <div className="grid grid-cols-4 gap-2 mt-4">
        {WEEK_SCHEDULE.map((entry, idx) => (
          <button
            key={entry.day}
            type="button"
            onClick={() => setDayIndex(idx)}
            className={`py-2.5 rounded-lg border text-center transition-colors cursor-pointer ${
              dayIndex === idx
                ? 'bg-[#0f172a] border-[#0f172a] text-white'
                : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            <span className="block text-xs font-medium">{entry.day}</span>
            <span className="block text-sm font-semibold tabular-nums mt-0.5">{entry.date}</span>
          </button>
        ))}
      </div>

      <div className="mt-4 divide-y divide-slate-100">
        {activeDay.slots.map((slot) => {
          const key = `${dayIndex}-${slot.time}`;
          const isReserved = reservedKey === key;
          return (
            <div key={slot.time} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#0f172a] tabular-nums">{slot.time}</p>
                <p className="text-xs text-slate-500 truncate">{slot.doctor}</p>
              </div>
              {slot.open ? (
                <button
                  type="button"
                  onClick={() => setReservedKey(isReserved ? '' : key)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isReserved
                      ? 'bg-[#eff6ff] text-[#1d4ed8] border border-[#2563eb]'
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-[#2563eb] hover:text-[#2563eb]'
                  }`}
                >
                  {isReserved ? 'Selected' : 'Reserve'}
                </button>
              ) : (
                <span className="text-xs text-slate-400 whitespace-nowrap shrink-0">Booked</span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PrescriptionsPreview() {
  const [selectedId, setSelectedId] = useState('heart');
  const [taken, setTaken] = useState({});
  const [savedNotice, setSavedNotice] = useState(false);

  const rx = SAMPLE_PRESCRIPTIONS.find((p) => p.id === selectedId) || SAMPLE_PRESCRIPTIONS[0];

  const handleSave = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-5 overflow-x-auto no-scrollbar">
        {SAMPLE_PRESCRIPTIONS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelectedId(item.id);
              setSavedNotice(false);
            }}
            className={`min-h-[40px] flex-1 py-2 px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              selectedId === item.id
                ? 'bg-white text-[#0f172a] shadow-sm'
                : 'text-slate-600 hover:text-[#0f172a]'
            }`}
          >
            {item.title}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
        <div>
          <p className="text-sm font-semibold text-[#0f172a]">{rx.title}</p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {rx.doctor} · {rx.date}
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 hover:border-[#2563eb] text-xs font-medium text-slate-700 hover:text-[#2563eb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {savedNotice ? <Check size={13} /> : <Download size={13} />}
          <span>{savedNotice ? 'Copy ready' : 'Save copy'}</span>
        </button>
      </div>

      <div className="divide-y divide-slate-100 mt-2">
        {rx.items.map((med) => {
          const checkKey = `${rx.id}-${med.name}`;
          const checked = Boolean(taken[checkKey]);
          return (
            <button
              key={med.name}
              type="button"
              onClick={() => setTaken((prev) => ({ ...prev, [checkKey]: !prev[checkKey] }))}
              className="w-full py-3.5 flex items-start justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                    checked
                      ? 'bg-[#2563eb] border-[#2563eb] text-white'
                      : 'border-slate-300 group-hover:border-[#2563eb]'
                  }`}
                >
                  {checked && <Check size={12} strokeWidth={2.5} />}
                </span>
                <div>
                  <p
                    className={`text-sm font-medium ${
                      checked ? 'text-slate-400 line-through' : 'text-[#0f172a]'
                    }`}
                  >
                    {med.name}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{med.dose}</p>
                </div>
              </div>
              <span className="text-xs text-slate-500 whitespace-nowrap shrink-0 mt-0.5">
                {med.timing}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 pt-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed">
        <span className="font-medium text-[#0f172a]">Doctor note:</span> {rx.advice}
      </p>
    </div>
  );
}

function RecordsPreview() {
  const [records, setRecords] = useState(INITIAL_PRIVACY);
  const [duration, setDuration] = useState('7 days');

  const sharedCount = records.filter((item) => item.shared).length;
  const privateCount = records.length - sharedCount;

  const toggleRecord = (id) => {
    setRecords((prev) =>
      prev.map((item) => (item.id === id ? { ...item, shared: !item.shared } : item))
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div>
          <p className="text-sm font-semibold text-[#0f172a]">Doctor access controls</p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {sharedCount} shared · {privateCount} private
          </p>
        </div>
        <Lock size={16} className="text-[#2563eb] shrink-0" />
      </div>

      <div className="divide-y divide-slate-100 mt-1">
        {records.map((item) => (
          <div key={item.id} className="py-3.5 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[#0f172a] truncate">{item.label}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                {item.shared ? `Shared for ${duration}` : 'Visible only to you'} · {item.updated}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={item.shared}
              aria-label={`Share ${item.label}`}
              onClick={() => toggleRecord(item.id)}
              className={`relative w-11 h-6 rounded-full transition-colors duration-200 shrink-0 cursor-pointer ${
                item.shared ? 'bg-[#2563eb]' : 'bg-slate-200'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
                  item.shared ? 'translate-x-[22px]' : 'translate-x-[2px]'
                }`}
              />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <span className="text-xs font-medium text-slate-600">Access window</span>
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
          {['7 days', '30 days', 'One visit'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setDuration(option)}
              className={`min-h-[38px] px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                duration === option
                  ? 'bg-white text-[#0f172a] shadow-sm'
                  : 'text-slate-600 hover:text-[#0f172a]'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function RemindersPreview() {
  const [items, setItems] = useState(INITIAL_REMINDERS);
  const [cadence, setCadence] = useState('1 day before');

  const doneCount = items.filter((item) => item.done).length;
  const pct = Math.round((doneCount / items.length) * 100);

  const toggleItem = (id) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, done: !item.done } : item))
    );
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 pb-3">
        <div>
          <p className="text-sm font-semibold text-[#0f172a]">Upcoming visit checklist</p>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {doneCount} of {items.length} completed
          </p>
        </div>
        <span className="text-xs font-semibold text-[#2563eb] tabular-nums">{pct}%</span>
      </div>

      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden mb-4">
        <div
          className="h-full bg-[#2563eb] rounded-full origin-left transition-transform duration-300"
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      </div>

      <div className="divide-y divide-slate-100">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => toggleItem(item.id)}
            className="w-full py-3 flex items-start gap-3 text-left group cursor-pointer"
          >
            <span
              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                item.done
                  ? 'bg-[#2563eb] border-[#2563eb] text-white'
                  : 'border-slate-300 group-hover:border-[#2563eb]'
              }`}
            >
              {item.done && <Check size={12} strokeWidth={2.5} />}
            </span>
            <div>
              <p
                className={`text-sm font-medium ${
                  item.done ? 'text-slate-400 line-through' : 'text-[#0f172a]'
                }`}
              >
                {item.label}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">{item.detail}</p>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <span className="text-xs font-medium text-slate-600">Reminder timing</span>
        <div className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-full sm:w-auto">
          {['Same day', '1 day before', '2 days before'].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setCadence(option)}
              className={`min-h-[38px] px-2 py-1.5 text-[11px] sm:text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cadence === option
                  ? 'bg-white text-[#0f172a] shadow-sm'
                  : 'text-slate-600 hover:text-[#0f172a]'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function InteractiveServicesShowcase() {
  const [activeId, setActiveId] = useState('appointments');
  const activeService = SERVICES.find((s) => s.id === activeId) || SERVICES[0];

  const handleKeyDown = (event, index) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowRight') {
      event.preventDefault();
      setActiveId(SERVICES[(index + 1) % SERVICES.length].id);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') {
      event.preventDefault();
      setActiveId(SERVICES[(index - 1 + SERVICES.length) % SERVICES.length].id);
    }
  };

  const renderPreview = () => {
    switch (activeId) {
      case 'prescriptions':
        return <PrescriptionsPreview />;
      case 'records':
        return <RecordsPreview />;
      case 'reminders':
        return <RemindersPreview />;
      default:
        return <AppointmentsPreview />;
    }
  };

  return (
    <section id="services" className="bg-[#f8fafc] border-y border-slate-200">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
        <div className="max-w-2xl mb-8 sm:mb-12">
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#0f172a]">
            Services built for everyday care
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Explore each service below and try the interactive previews to see how MedVault supports your visits from booking to follow-up.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Interactive Tab List */}
          <div
            role="tablist"
            aria-label="Healthcare services"
            className="lg:col-span-5 flex flex-col divide-y divide-slate-200 border-y border-slate-200"
          >
            {SERVICES.map((service, index) => {
              const Icon = service.icon;
              const isActive = service.id === activeId;
              return (
                <button
                  key={service.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveId(service.id)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                  className={`w-full py-5 px-4 text-left flex items-start gap-4 transition-all duration-150 cursor-pointer ${
                    isActive
                      ? 'bg-white shadow-[0_8px_24px_-16px_rgba(15,23,42,0.14)] rounded-xl my-1 border border-slate-200'
                      : 'hover:bg-white/60'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                      isActive
                        ? 'bg-[#2563eb] text-white'
                        : 'bg-[#eff6ff] text-[#2563eb]'
                    }`}
                  >
                    <Icon size={18} strokeWidth={1.8} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-base font-semibold text-[#0f172a]">
                        <span className="font-mono text-xs font-medium text-slate-400 mr-2 tabular-nums">
                          {service.number}.
                        </span>
                        {service.title}
                      </span>
                      <ChevronRight
                        size={16}
                        className={`shrink-0 transition-transform duration-150 ${
                          isActive
                            ? 'text-[#2563eb] translate-x-0.5'
                            : 'text-slate-300'
                        }`}
                      />
                    </div>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {service.shortDesc}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Interactive Preview Panel */}
          <div
            role="tabpanel"
            key={activeId}
            className="lg:col-span-7 animate-view"
          >
            <div className="mb-5">
              <h3 className="text-xl sm:text-2xl font-semibold text-[#0f172a] tracking-tight">
                {activeService.headline}
              </h3>
              <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                {activeService.description}
              </p>
            </div>
            {renderPreview()}
          </div>
        </div>
      </div>
    </section>
  );
}
