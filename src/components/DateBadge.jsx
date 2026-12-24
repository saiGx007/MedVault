import React from 'react';

export default function DateBadge({ dateStr, tone = 'neutral' }) {
  if (!dateStr) return null;
  const d = /^\d{4}-\d{2}-\d{2}$/.test(dateStr)
    ? new Date(`${dateStr}T00:00:00`)
    : new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;

  const month = d.toLocaleDateString('en-US', { month: 'short' });
  const day = String(d.getDate()).padStart(2, '0');
  const toneClass =
    tone === 'accent'
      ? 'bg-[#eff6ff] text-[#2563eb] border-[#bfdbfe]'
      : 'bg-[#f1f5f9] text-[#0f172a] border-[#e2e8f0]';

  return (
    <div
      className={`w-12 h-12 rounded-xl border flex flex-col items-center justify-center shrink-0 select-none ${toneClass}`}
      aria-hidden="true"
    >
      <span className="text-[10px] font-medium leading-none opacity-75">{month}</span>
      <span className="font-mono text-base font-semibold tabular-nums leading-tight mt-0.5">{day}</span>
    </div>
  );
}
