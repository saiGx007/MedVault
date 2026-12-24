import React from 'react';
import { Activity } from 'lucide-react';

export default function MedVaultLogo({
  size = 32,
  theme = 'light',
  showWordmark = true,
  wordmarkClass = 'text-xl',
}) {
  const isDark = theme === 'dark';
  const iconSize = Math.max(14, Math.round(size * 0.58));

  return (
    <span className="group/logo inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <span
        style={{ width: size, height: size }}
        className={`logo-3d inline-flex items-center justify-center rounded-xl shrink-0 ${
          isDark
            ? 'bg-[#2563eb] text-white shadow-lg shadow-[#2563eb]/30'
            : 'bg-[#2563eb] text-white shadow-md shadow-[#2563eb]/25'
        }`}
        aria-hidden="true"
      >
        <Activity size={iconSize} strokeWidth={2.3} />
      </span>
      {showWordmark && (
        <span
          className={`font-display font-bold tracking-tight transition-colors ${wordmarkClass} ${
            isDark ? 'text-white' : 'text-[#0f172a] group-hover/logo:text-[#2563eb]'
          }`}
        >
          MedVault
        </span>
      )}
    </span>
  );
}
