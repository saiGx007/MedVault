import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Stethoscope, FileEdit } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import DateBadge from '../components/DateBadge';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import { formatDate, formatTime, extractErrorMessage } from '../utils/format';

export default function DoctorConsultations() {
  const navigate = useNavigate();
  const toast = useToast();
  const [list, setList] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/api/doctor/appointments')
      .then((res) => setList((res.data || []).filter((a) => a.status === 'PAID')))
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load consultations.')))
      .finally(() => setLoading(false));
  }, [toast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter(
      (a) =>
        !q ||
        a.patient?.user?.fullName?.toLowerCase().includes(q) ||
        a.reason?.toLowerCase().includes(q)
    );
  }, [list, search]);

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Active consultations</h1>
          <p className="text-sm text-[#475569] mt-1">
            Paid appointments ready for clinical review and digital prescription.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search patient..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm"
          />
        </div>
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Stethoscope}
          title="No active consultations"
          description="Approved bookings move here as soon as the patient completes payment."
        />
      ) : (
        <div className="card-surface divide-y divide-[#eef2f6] overflow-hidden">
          {filtered.map((con, idx) => (
            <div
              key={con.id}
              style={{ animationDelay: `${Math.min(idx * 50, 250)}ms` }}
              className="stagger-in row-lift p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <DateBadge dateStr={con.appointmentDate} tone="accent" />
                <Avatar name={con.patient?.user?.fullName} email={con.patient?.user?.email} size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <h3 className="text-sm font-semibold text-[#0f172a]">
                      {con.patient?.user?.fullName || 'Patient'}
                    </h3>
                    <span className="text-xs font-mono text-[#64748b]">
                      Age {con.patient?.age || 'N/A'} · {con.patient?.gender || 'N/A'}
                    </span>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#475569] mt-0.5">
                    {formatDate(con.appointmentDate)} · {formatTime(con.appointmentTime)} · #MV-{con.id}
                  </p>
                  <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">{con.reason}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate(`/doctor/prescription/${con.id}`)}
                className="btn-3d inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
              >
                <FileEdit size={14} />
                <span>Write prescription</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}