import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import StatusText from '../components/StatusText';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import { formatDate, formatRelativeTime, extractErrorMessage } from '../utils/format';

const DURATIONS = [
  { hours: 24, label: '24 hours' },
  { hours: 168, label: '7 days' },
  { hours: 720, label: '30 days' },
];

export default function PatientAccessRequests() {
  const toast = useToast();
  const { refreshUnread } = useAuth();
  const [requests, setRequests] = useState([]);
  const [durationByReq, setDurationByReq] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/access-requests/patient');
      setRequests(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load access requests.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const respond = async (id, decision) => {
    setBusyId(id);
    try {
      await api.post(`/api/access-requests/${id}/respond`, {
        decision,
        durationHours: durationByReq[id] || 168,
      });
      toast.success(decision === 'APPROVE' ? 'Temporary access granted.' : 'Access request declined.');
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update request.'));
    } finally {
      setBusyId(null);
    }
  };

  const revoke = async (id) => {
    setBusyId(id);
    try {
      await api.post(`/api/access-requests/${id}/revoke`);
      toast.success('Access revoked immediately.');
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not revoke access.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 animate-view">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Access consent</h1>
        <p className="text-sm text-[#475569] mt-1">
          Control which physicians can read your past prescriptions, vitals, and lab reports.
        </p>
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : requests.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No access requests"
          description="When a doctor requests read-only access to your vault before a visit, you can approve or revoke it here."
        />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl divide-y divide-[#eef2f6]">
          {requests.map((r) => (
            <div key={r.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <Avatar name={r.doctor?.user?.fullName} email={r.doctor?.user?.email} size="md" />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <h3 className="text-sm font-semibold text-[#0f172a]">
                      Dr. {r.doctor?.user?.fullName || 'Physician'}
                    </h3>
                    <span className="text-xs text-[#475569]">{r.doctor?.specialization}</span>
                    <span className="text-xs text-[#64748b]">{formatRelativeTime(r.requestedAt)}</span>
                  </div>
                  <p className="text-xs text-[#475569] mt-1 leading-relaxed">{r.reason}</p>
                  {r.status === 'APPROVED' && r.expiresAt && (
                    <p className="text-xs font-mono text-[#157347] mt-1">
                      Access expires {formatDate(r.expiresAt)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                {r.status === 'PENDING' ? (
                  <>
                    <select
                      aria-label="Access duration"
                      value={durationByReq[r.id] || 168}
                      onChange={(e) => setDurationByReq({ ...durationByReq, [r.id]: Number(e.target.value) })}
                      className="px-2.5 py-1.5 border border-[#e2e8f0] rounded-lg text-xs bg-white text-[#0f172a]"
                    >
                      {DURATIONS.map((d) => (
                        <option key={d.hours} value={d.hours}>{d.label}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => respond(r.id, 'REJECT')}
                      className="px-3 py-1.5 text-xs font-medium text-[#b42318] hover:underline"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => respond(r.id, 'APPROVE')}
                      className="px-3.5 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg"
                    >
                      Approve access
                    </button>
                  </>
                ) : r.status === 'APPROVED' ? (
                  <>
                    <StatusText status="APPROVED" labelOverride="Access active" />
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => revoke(r.id)}
                      className="px-3 py-1.5 border border-[#e2e8f0] hover:border-[#b42318] text-xs font-medium text-[#b42318] rounded-lg"
                    >
                      Revoke
                    </button>
                  </>
                ) : (
                  <StatusText status={r.status} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
