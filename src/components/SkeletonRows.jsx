import React from 'react';

export default function SkeletonRows({ rows = 4 }) {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-xl divide-y divide-[#eef2f6]">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-9 h-9 rounded-full bg-[#eef2f6] shrink-0" />
            <div className="space-y-2 flex-1 max-w-xs">
              <div className="h-3.5 bg-[#eef2f6] rounded w-2/3" />
              <div className="h-3 bg-[#eef2f6] rounded w-1/2" />
            </div>
          </div>
          <div className="h-3.5 bg-[#eef2f6] rounded w-24 hidden sm:block" />
          <div className="h-8 bg-[#eef2f6] rounded-lg w-20" />
        </div>
      ))}
    </div>
  );
}
