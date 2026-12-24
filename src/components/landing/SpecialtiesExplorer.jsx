import React, { useMemo, useState } from 'react';
import { ArrowRight, Clock, Search, X } from 'lucide-react';

const CATEGORIES = ['All', 'Everyday Care', 'Heart & Lungs', 'Family & Motion', 'Specialized'];

const SPECIALTIES = [
  {
    name: 'Internal Medicine',
    category: 'Everyday Care',
    duration: '25 min',
    visits: 'Checkups, fatigue, blood pressure, fever',
    summary: 'Comprehensive adult care for routine health reviews, ongoing conditions, and preventive screening.',
  },
  {
    name: 'Cardiology',
    category: 'Heart & Lungs',
    duration: '30 min',
    visits: 'Chest comfort, pulse, blood pressure, heart health',
    summary: 'Dedicated heart and circulation consultations with clear lifestyle guidance and follow-up plans.',
  },
  {
    name: 'Pediatrics',
    category: 'Family & Motion',
    duration: '20 min',
    visits: 'Growth checks, childhood fevers, immunizations',
    summary: 'Calm, attentive medical care tailored for infants, children, and teenagers alongside their families.',
  },
  {
    name: 'Dermatology',
    category: 'Everyday Care',
    duration: '20 min',
    visits: 'Skin rashes, allergies, acne, sun checks',
    summary: 'Practical evaluation and prescription guidance for skin, scalp, and seasonal allergy concerns.',
  },
  {
    name: 'Orthopedics',
    category: 'Family & Motion',
    duration: '30 min',
    visits: 'Joint pain, sports injuries, back stiffness',
    summary: 'Support for bone, muscle, and joint recovery—from initial injury assessments to mobility follow-ups.',
  },
  {
    name: 'Pulmonology',
    category: 'Heart & Lungs',
    duration: '30 min',
    visits: 'Asthma, breathing checks, persistent cough',
    summary: 'Focused care for lung comfort, breathing routines, and seasonal respiratory management.',
  },
  {
    name: 'Neurology',
    category: 'Specialized',
    duration: '35 min',
    visits: 'Migraines, dizziness, sleep issues, tingling',
    summary: 'Thoughtful assessment for recurring headaches, nerve comfort, and rest-related concerns.',
  },
  {
    name: 'Endocrinology',
    category: 'Specialized',
    duration: '30 min',
    visits: 'Thyroid balance, glucose plans, energy levels',
    summary: 'Long-term hormone and metabolic support paired with structured lab report reviews.',
  },
  {
    name: 'Ophthalmology',
    category: 'Specialized',
    duration: '20 min',
    visits: 'Vision exams, eye strain, redness, dry eyes',
    summary: 'Gentle eye checkups, digital strain guidance, and clear prescription updates.',
  },
  {
    name: 'Gastroenterology',
    category: 'Everyday Care',
    duration: '30 min',
    visits: 'Digestion, acidity, nutrition balance',
    summary: 'Everyday digestive care focused on comfortable routines and clear dietary recommendations.',
  },
];

export default function SpecialtiesExplorer({ onBook, isAuthenticated }) {
  const [category, setCategory] = useState('All');
  const [query, setQuery] = useState('');
  const [selectedName, setSelectedName] = useState('Cardiology');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SPECIALTIES.filter((item) => {
      const matchCat = category === 'All' || item.category === category;
      const matchQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.visits.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q);
      return matchCat && matchQuery;
    });
  }, [category, query]);

  const activeItem =
    filtered.find((item) => item.name === selectedName) || filtered[0] || null;

  return (
    <section id="specialties" className="bg-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-10">
          <div className="max-w-xl">
            <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#0f172a]">
              Find the right specialty
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Filter by care area or search by symptom to preview what each consultation covers.
            </p>
          </div>

          <div className="relative w-full lg:w-80 shrink-0">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search specialty or concern"
              aria-label="Search specialty or concern"
              className="w-full pl-10 pr-9 py-2.5 text-sm bg-[#f8fafc] border border-slate-200 rounded-lg text-[#0f172a] placeholder:text-slate-400 focus:bg-white focus:border-[#2563eb] focus:outline-none transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0f172a] cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="tablist"
          aria-label="Specialty categories"
          className="flex flex-nowrap sm:flex-wrap items-center gap-2 pb-5 sm:pb-6 border-b border-slate-200 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0"
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat)}
                className={`min-h-[42px] px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#0f172a] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/80'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="py-14 text-center">
            <p className="text-base font-medium text-[#0f172a]">
              No specialties matched “{query}”.
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Try a broader word such as heart, skin, joint, or checkup.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('All');
              }}
              className="mt-5 px-4 py-2 text-sm font-medium text-[#2563eb] hover:text-[#1d4ed8] cursor-pointer"
            >
              Show all specialties
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Specialty Grid */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((item) => {
                const isSelected = activeItem && activeItem.name === item.name;
                return (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => setSelectedName(item.name)}
                    className={`p-4 rounded-xl border text-left transition-all duration-150 cursor-pointer ${
                      isSelected
                        ? 'bg-[#eff6ff] border-[#2563eb] shadow-sm'
                        : 'bg-white border-slate-200 hover:border-slate-300 hover:bg-[#f8fafc]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0f172a]">
                        {item.name}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums shrink-0">
                        {item.duration}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1.5 line-clamp-1">
                      {item.visits}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Selected Specialty Detail Card */}
            {activeItem && (
              <div
                key={activeItem.name}
                className="lg:col-span-5 bg-[#f8fafc] border border-slate-200 rounded-2xl p-6 sm:p-7 animate-view lg:sticky lg:top-24"
              >
                <p className="text-xs font-medium text-[#2563eb]">
                  {activeItem.category}
                </p>
                <h3 className="text-2xl font-semibold text-[#0f172a] mt-1 tracking-tight">
                  {activeItem.name}
                </h3>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  {activeItem.summary}
                </p>

                <div className="mt-6 pt-5 border-t border-slate-200 space-y-3 text-sm">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-500">Typical visit length</span>
                    <span className="font-medium text-[#0f172a] flex items-center gap-1.5 tabular-nums">
                      <Clock size={14} className="text-slate-400" />
                      {activeItem.duration}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500 mb-1">Common reasons</span>
                    <span className="font-medium text-[#0f172a] leading-snug block">
                      {activeItem.visits}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onBook(activeItem.name)}
                  className="mt-7 w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold rounded-xl sm:rounded-lg transition-colors cursor-pointer"
                >
                  <span>
                    {isAuthenticated
                      ? `Book ${activeItem.name}`
                      : `Sign in for ${activeItem.name}`}
                  </span>
                  <ArrowRight size={15} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
