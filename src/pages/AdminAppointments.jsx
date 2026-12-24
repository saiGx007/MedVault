import React, { useEffect, useState, useMemo } from 'react';
import { Search } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import StatusText from '../components/StatusText';
import SkeletonRows from '../components/SkeletonRows';
import { formatDate, formatTime, formatCurrency, extractErrorMessage } from '../utils/format';

export default function AdminAppointments() {
  const toast = useToast();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .get('/api/admin/appointments')
      .then((res) => setAppointments(res.data || []))
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load appointments.')))
      .finally(() => setLoading(false));
  }, [toast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments.filter((a) => {
      const matchStatus = statusFilter === 'ALL' || a.status === statusFilter;
      const matchSearch =
        !q ||
        a.patient?.user?.fullName?.toLowerCase().includes(q) ||
        a.doctor?.user?.fullName?.toLowerCase().includes(q) ||
        String(a.id).includes(q);
      return matchStatus && matchSearch;
    });
  }, [appointments, statusFilter, search]);

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Platform appointments</h1>
          <p className="text-sm text-[#475569] mt-1">
            Audit ledger of every consultation, fee status, and receipt across MedVault.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient, doctor, or ID..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-1 p-1 bg-[#eef2f6] rounded-lg w-fit">
        {['ALL', 'PENDING', 'APPROVED', 'PAID', 'COMPLETED', 'REJECTED', 'CANCELLED'].map((s) => (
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
        <SkeletonRows rows={5} />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#eef2f6] text-xs font-medium text-[#475569]">
                <th className="px-5 py-3.5">Ref</th>
                <th className="px-5 py-3.5">Patient</th>
                <th className="px-5 py-3.5">Doctor</th>
                <th className="px-5 py-3.5">Scheduled</th>
                <th className="px-5 py-3.5 text-right">Fee</th>
                <th className="px-5 py-3.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f6]">
              {filtered.map((a) => (
                <tr key={a.id} className="hover:bg-[#f4f6fa]/60 transition-colors">
                  <td className="px-5 py-3.5 font-mono text-xs text-[#64748b] whitespace-nowrap">#MV-{a.id}</td>
                  <td className="px-5 py-3.5 font-medium text-[#0f172a] whitespace-nowrap">{a.patient?.user?.fullName}</td>
                  <td className="px-5 py-3.5 text-[#475569] whitespace-nowrap">Dr. {a.doctor?.user?.fullName}</td>
                  <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-[#475569] whitespace-nowrap">
                    {formatDate(a.appointmentDate)} · {formatTime(a.appointmentTime)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-xs tabular-nums text-[#0f172a] whitespace-nowrap">
                    {formatCurrency(a.amountPaid ?? a.doctor?.consultationFees)}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={a.status} />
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
