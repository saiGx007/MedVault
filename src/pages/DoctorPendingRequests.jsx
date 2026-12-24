import React, { useEffect, useState, useCallback } from 'react';
import { Inbox } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import DateBadge from '../components/DateBadge';
import StatusText from '../components/StatusText';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import { formatDate, formatTime, extractErrorMessage } from '../utils/format';

export default function DoctorPendingRequests() {
  const toast = useToast();
  const { refreshUnread } = useAuth();
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/doctor/appointments');
      setRequests((res.data || []).filter((a) => a.status === 'PENDING' || a.status === 'APPROVED'));
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load pending requests.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAction = async (id, action) => {
    setBusyId(id);
    try {
      await api.post(`/api/doctor/${action}/${id}`);
      toast.success(action === 'approve' ? 'Appointment approved.' : 'Appointment declined.');
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Action failed.'));
      if (err?.response?.status === 409) {
        await load();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-view">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Pending requests</h1>
        <p className="text-sm text-[#475569] mt-1">
          Approve incoming bookings or monitor visits awaiting patient payment.
        </p>
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No pending requests"
          description="New patient appointment requests will appear here for review."
        />
      ) : (
        <div className="card-surface divide-y divide-[#eef2f6] overflow-hidden">
          {requests.map((req, idx) => (
            <div
              key={req.id}
              style={{ animationDelay: `${Math.min(idx * 50, 250)}ms` }}
              className="stagger-in row-lift p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <DateBadge dateStr={req.appointmentDate} tone={req.status === 'APPROVED' ? 'accent' : 'neutral'} />
                <Avatar name={req.patient?.user?.fullName} email={req.patient?.user?.email} size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <h3 className="text-sm font-semibold text-[#0f172a]">
                      {req.patient?.user?.fullName || 'Patient'}
                    </h3>
                    <span className="text-xs font-mono text-[#64748b]">#MV-{req.id}</span>
                  </div>
                  <p className="text-xs font-mono tabular-nums text-[#475569] mt-0.5">
                    {formatDate(req.appointmentDate)} · {formatTime(req.appointmentTime)}
                  </p>
                  <p className="text-xs text-[#475569] mt-1.5 leading-relaxed">{req.reason}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0 pl-15 lg:pl-0">
                {req.status === 'PENDING' ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req.id, 'reject')}
                      className="px-3.5 py-2 text-xs font-medium text-[#b42318] hover:underline whitespace-nowrap"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleAction(req.id, 'approve')}
                      className="btn-3d px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap disabled:opacity-60"
                    >
                      Approve request
                    </button>
                  </>
                ) : (
                  <StatusText status="APPROVED" labelOverride="Awaiting patient payment" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}