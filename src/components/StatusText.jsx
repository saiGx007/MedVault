import React from 'react';

const STATUS_MAP = {
  PENDING: { label: 'Pending review', color: 'text-[#a15206]' },
  APPROVED: { label: 'Approved · Awaiting payment', color: 'text-[#2563eb]' },
  PAID: { label: 'Paid · Ready', color: 'text-[#157347]' },
  COMPLETED: { label: 'Completed', color: 'text-[#157347]' },
  REJECTED: { label: 'Declined', color: 'text-[#b42318]' },
  CANCELLED: { label: 'Cancelled', color: 'text-[#475569]' },
  REVOKED: { label: 'Revoked / Expired', color: 'text-[#475569]' },
  NONE: { label: 'No access', color: 'text-[#475569]' },
  ACTIVE: { label: 'Active', color: 'text-[#157347]' },
  INACTIVE: { label: 'Inactive', color: 'text-[#b42318]' },
  VERIFIED: { label: 'Verified', color: 'text-[#157347]' },
  UNVERIFIED: { label: 'Pending verification', color: 'text-[#a15206]' },
};

export default function StatusText({ status, labelOverride }) {
  const entry = STATUS_MAP[status] || { label: status || 'Unknown', color: 'text-[#475569]' };
  return (
    <span className={`text-xs font-medium whitespace-nowrap ${entry.color}`}>
      {labelOverride || entry.label}
    </span>
  );
}
