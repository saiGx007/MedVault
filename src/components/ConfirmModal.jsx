import React from 'react';
import { X } from 'lucide-react';

export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[250] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0f172a]/40 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-modal-title"
        className="w-full sm:max-w-md bg-white border border-[#e2e8f0] rounded-t-2xl sm:rounded-xl p-5 sm:p-6 pb-safe shadow-xl animate-view"
      >
        <div className="flex items-start justify-between gap-4">
          <h3 id="confirm-modal-title" className="text-lg font-semibold text-[#0f172a]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onCancel}
            className="text-[#475569] hover:text-[#0f172a] min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-lg"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>
        {description && <p className="text-sm text-[#475569] mt-2 leading-relaxed">{description}</p>}
        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="min-h-[44px] px-4 py-2.5 text-sm font-medium text-[#0f172a] border border-[#e2e8f0] rounded-lg hover:bg-[#f4f6fa] transition-colors whitespace-nowrap"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`min-h-[44px] px-4 py-2.5 text-sm font-medium text-white rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 ${
              danger ? 'bg-[#b42318] hover:bg-[#911b13]' : 'bg-[#2563eb] hover:bg-[#1d4ed8]'
            }`}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
