import React from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import { useLocationPreference } from '../context/LocationContext';

export default function LocationSelectorButton({ className = '', compact = false }) {
  const { selectedLocation, openPicker } = useLocationPreference();
  const label = selectedLocation?.label || 'Select location';

  return (
    <button
      type="button"
      onClick={openPicker}
      aria-label={`Location: ${label}. Tap to change location`}
      className={`min-h-[44px] inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] hover:bg-[#eff6ff] hover:border-[#bfdbfe] text-[#0f172a] transition-colors max-w-[175px] sm:max-w-[240px] ${className}`}
    >
      <MapPin size={15} className="text-[#2563eb] shrink-0" />
      <span className={`truncate font-medium ${compact ? 'text-xs' : 'text-xs sm:text-sm'}`}>
        {label}
      </span>
      <ChevronDown size={14} className="text-[#64748b] shrink-0" />
    </button>
  );
}
