import React, { useState } from 'react';
import { Plus } from 'lucide-react';

const FAQS = [
  {
    q: 'How do I book my first appointment?',
    a: 'Sign in with your Google account, choose your specialty, pick a doctor and open time slot, and confirm your visit. Your upcoming appointment appears immediately inside your dashboard.',
  },
  {
    q: 'Can I control which doctor sees my medical records?',
    a: 'Yes. Your medical records stay private by default. When a doctor requests access, you decide whether to approve it and can revoke access whenever you wish.',
  },
  {
    q: 'Where can I find my prescriptions after a visit?',
    a: 'Every prescription issued by your doctor is saved right under your past consultations so you can read dosage instructions, check follow-up notes, or download a copy anytime.',
  },
  {
    q: 'Can doctors manage their own clinic hours?',
    a: 'Yes. Doctors can open or pause weekly appointment slots, confirm incoming visit requests, review approved patient history, and send digital prescriptions from one place.',
  },
  {
    q: 'What if I need to change or cancel a visit?',
    a: 'Open your bookings list to review your upcoming schedule and cancel or rebook a time that fits better, so the slot becomes available for other patients.',
  },
  {
    q: 'How quickly do doctor profiles become active?',
    a: 'New doctors can sign up in minutes, add their specialty and practice details, and start organizing their schedule right away while credentials are reviewed.',
  },
];

export default function FaqAccordion() {
  const [openIndex, setOpenIndex] = useState(0);

  return (
    <section id="questions" className="bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 sm:py-24">
        <div className="max-w-xl mb-8 sm:mb-10">
          <h2 className="text-2xl sm:text-4xl font-semibold tracking-tight text-[#0f172a]">
            Common questions
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Straightforward answers about booking visits, prescriptions, and privacy.
          </p>
        </div>

        <div className="divide-y divide-slate-200 border-y border-slate-200">
          {FAQS.map((item, idx) => {
            const isOpen = openIndex === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  className="w-full min-h-[56px] py-4 sm:py-5 flex items-center justify-between gap-4 sm:gap-6 text-left group cursor-pointer"
                >
                  <span className="text-base font-semibold text-[#0f172a] group-hover:text-[#2563eb] transition-colors">
                    {item.q}
                  </span>
                  <Plus
                    size={18}
                    className={`shrink-0 text-slate-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-45 text-[#2563eb]' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div id={panelId} className="pb-5 pr-8 animate-view">
                    <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                      {item.a}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
