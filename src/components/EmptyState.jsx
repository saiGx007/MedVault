import React from 'react';

export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-xl px-6 py-14 text-center">
      {Icon && (
        <div className="w-11 h-11 rounded-lg bg-[#eef2f6] text-[#475569] flex items-center justify-center mx-auto mb-4">
          <Icon size={20} />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#0f172a]">{title}</h3>
      {description && (
        <p className="text-sm text-[#475569] mt-1.5 max-w-md mx-auto leading-relaxed">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
