import React, { useState } from 'react';
import { getAvatarUrl, getInitials } from '../utils/avatars';

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-14 h-14 text-base',
  xl: 'w-20 h-20 text-xl',
};

export default function Avatar({ name, email, size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const url = getAvatarUrl(email);
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  if (url && !imgFailed) {
    return (
      <img
        src={url}
        alt={name ? `${name} portrait` : 'Profile portrait'}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover object-top bg-[#eef2f6] border border-[#e2e8f0] shrink-0 ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name || 'User avatar'}
      className={`${sizeClass} rounded-full bg-[#eff6ff] text-[#2563eb] font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
