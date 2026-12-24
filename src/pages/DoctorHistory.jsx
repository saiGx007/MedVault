import React, { useEffect, useState, useMemo } from 'react';
import { History, Search } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import StatusText from '../components/StatusText';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import { formatDate, formatTime, extractErrorMessage } from '../utils/format';

export default function DoctorHistory() {
  const toast = useToast();
  const [history, setHistory] = useState([]);
  const [filter, setFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/doctor/appointments')
      .then((res) =>
        setHistory(
          (res.data || []).filter((a) =>
            ['COMPLETED', 'REJECTED', 'CANCELLED'].includes(a.status)
          )
        )
      )
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load consultation history.')))
      .finally(() => setLoading(false));
  }, [toast]);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return history.filter((item) => {
      const matchStatus = statusFilter === 'ALL' || item.status === statusFilter;
      const matchName = !q || item.patient?.user?.fullName?.toLowerCase().includes(q);
      return matchStatus && matchName;
    });
  }, [history, filter, statusFilter]);

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Consultation history</h1>
          <p className="text-sm text-[#475569] mt-1">Archived completed, declined, and cancelled appointments.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search patient name..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm"
          />
        </div>
      </div>

      <div className="inline-flex p-1 bg-[#eef2f6] rounded-lg">
        {['ALL', 'COMPLETED', 'REJECTED', 'CANCELLED'].map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              statusFilter === s ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#475569]'
            }`}
          >
            {s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="No archived records"
          description="Past consultations will appear here once completed or closed."
        />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#eef2f6] text-xs font-medium text-[#475569]">
                <th className="px-5 py-3.5">Patient</th>
                <th className="px-5 py-3.5">Date & time</th>
                <th className="px-5 py-3.5">Reason</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f6]">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-[#f4f6fa]/60 transition-colors">
                  <td className="px-5 py-3.5 font-medium text-[#0f172a] whitespace-nowrap">
                    {item.patient?.user?.fullName || 'Patient'}
                  </td>
                  <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-[#475569] whitespace-nowrap">
                    {formatDate(item.appointmentDate)} · {formatTime(item.appointmentTime)}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#475569] max-w-xs truncate">
                    {item.reason}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={item.status} />
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs text-[#64748b] whitespace-nowrap">
                    #MV-{item.id}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}