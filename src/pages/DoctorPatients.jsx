import React, { useEffect, useState, useCallback } from 'react';
import { Users, ShieldCheck, Download, X } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import StatusText from '../components/StatusText';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import { formatDate, formatBytes, extractErrorMessage } from '../utils/format';

export default function DoctorPatients() {
  const toast = useToast();
  const { refreshUnread } = useAuth();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);

  const [requestTarget, setRequestTarget] = useState(null);
  const [reason, setReason] = useState('');
  const [requesting, setRequesting] = useState(false);

  const [viewerData, setViewerData] = useState(null);
  const [loadingVault, setLoadingVault] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/doctor/patients');
      setPatients(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load patients.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const handleRequestAccess = async (e) => {
    e.preventDefault();
    if (!requestTarget) return;
    setRequesting(true);
    try {
      await api.post('/api/access-requests/request', {
        patientId: requestTarget.id,
        reason: reason.trim() || 'Review prior history ahead of consultation.',
      });
      toast.success('Vault access request sent to patient.');
      setRequestTarget(null);
      setReason('');
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not send request.'));
    } finally {
      setRequesting(false);
    }
  };

  const openVault = async (patient) => {
    setLoadingVault(true);
    try {
      const res = await api.get(`/api/doctor/patients/${patient.id}/records`);
      setViewerData(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Consent is required to view records.'));
    } finally {
      setLoadingVault(false);
    }
  };

  const downloadDoc = async (docItem) => {
    try {
      const res = await api.get(`/api/records/documents/${docItem.id}/download`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = docItem.fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not download report.'));
    }
  };

  return (
    <div className="space-y-6 animate-view">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Patients & vaults</h1>
        <p className="text-sm text-[#475569] mt-1">
          Request temporary consent to review patient vitals, prescriptions, and lab reports.
        </p>
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : patients.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No patients yet"
          description="Patients who book consultations with you will appear in this directory."
        />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl divide-y divide-[#eef2f6]">
          {patients.map((p) => (
            <div key={p.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <Avatar name={p.user?.fullName} email={p.user?.email} size="md" />
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-[#0f172a]">{p.user?.fullName}</h3>
                  <p className="text-xs text-[#475569] mt-0.5 font-mono tabular-nums">
                    Age {p.age} · {p.gender} · Blood {p.bloodGroup || '—'} · {p.visitCount} visits · Last {formatDate(p.lastVisit)}
                  </p>
                  {p.accessStatus === 'APPROVED' && p.accessExpiresAt && (
                    <p className="text-xs text-[#157347] font-mono mt-1">
                      Consent active until {formatDate(p.accessExpiresAt)}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                {p.accessStatus === 'APPROVED' ? (
                  <button
                    type="button"
                    disabled={loadingVault}
                    onClick={() => openVault(p)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap"
                  >
                    <ShieldCheck size={14} />
                    <span>Open vault</span>
                  </button>
                ) : p.accessStatus === 'PENDING' ? (
                  <StatusText status="PENDING" labelOverride="Consent pending" />
                ) : (
                  <button
                    type="button"
                    onClick={() => setRequestTarget(p)}
                    className="px-3.5 py-2 border border-[#e2e8f0] hover:border-[#2563eb] text-xs font-medium text-[#0f172a] rounded-lg whitespace-nowrap"
                  >
                    Request record access
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Request Access Modal */}
      {requestTarget && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-[#0f172a]/40 backdrop-blur-[2px]">
          <form
            onSubmit={handleRequestAccess}
            className="w-full max-w-md bg-white border border-[#e2e8f0] rounded-xl p-6 shadow-xl space-y-4 animate-view"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#0f172a]">Request vault access</h3>
              <button type="button" onClick={() => setRequestTarget(null)} className="p-1 text-[#475569]">
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-[#475569]">
              Explain why you need temporary access to {requestTarget.user?.fullName}'s medical records.
            </p>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Review previous cardiac prescriptions before follow-up visit."
              className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm resize-none"
            />
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setRequestTarget(null)} className="px-4 py-2 text-sm border border-[#e2e8f0] rounded-lg">
                Cancel
              </button>
              <button type="submit" disabled={requesting} className="px-4 py-2 text-sm font-medium text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg disabled:opacity-60">
                {requesting ? 'Sending...' : 'Send request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Read-Only Vault Modal */}
      {viewerData && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-[#0f172a]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white border border-[#e2e8f0] rounded-xl p-6 shadow-xl space-y-6 animate-view">
            <div className="flex items-start justify-between pb-4 border-b border-[#eef2f6]">
              <div>
                <h3 className="text-lg font-semibold text-[#0f172a]">
                  {viewerData.patient?.user?.fullName} — Medical vault
                </h3>
                <p className="text-xs text-[#475569] mt-0.5 font-mono tabular-nums">
                  Read-only access · Blood {viewerData.patient?.bloodGroup || '—'} · Age {viewerData.patient?.age}
                </p>
              </div>
              <button type="button" onClick={() => setViewerData(null)} className="p-1 text-[#475569]">
                <X size={18} />
              </button>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#475569] mb-2">Vitals & notes</h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm bg-[#f4f6fa] rounded-lg p-4">
                <div><span className="block text-xs text-[#475569]">Heart rate</span><span className="font-mono font-medium">{viewerData.patient?.vitals?.heartRate ?? '—'} bpm</span></div>
                <div><span className="block text-xs text-[#475569]">Blood sugar</span><span className="font-mono font-medium">{viewerData.patient?.vitals?.bloodSugar ?? '—'} mg/dL</span></div>
                <div><span className="block text-xs text-[#475569]">Blood pressure</span><span className="font-mono font-medium">{viewerData.patient?.vitals?.bloodPressure || '—'}</span></div>
                <div><span className="block text-xs text-[#475569]">Weight</span><span className="font-mono font-medium">{viewerData.patient?.vitals?.weightKg ?? '—'} kg</span></div>
              </div>
              <p className="text-xs text-[#475569] mt-2">
                Allergies: <span className="text-[#0f172a] font-medium">{viewerData.patient?.vitals?.allergies || 'None'}</span> · Conditions: <span className="text-[#0f172a] font-medium">{viewerData.patient?.vitals?.chronicConditions || 'None'}</span>
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#475569] mb-2">
                Prescriptions ({viewerData.prescriptions?.length || 0})
              </h4>
              {viewerData.prescriptions?.length ? (
                <div className="divide-y divide-[#eef2f6] border border-[#e2e8f0] rounded-lg">
                  {viewerData.prescriptions.map((rx) => (
                    <div key={rx.id} className="p-3.5 text-xs space-y-1">
                      <p className="font-medium text-[#0f172a]">
                        {formatDate(rx.issuedDate)} · Dr. {rx.appointment?.doctor?.user?.fullName}
                      </p>
                      <p className="text-[#0f172a]">{String(rx.medicines).replace(/ \| /g, ' · ')}</p>
                      {rx.doctorNotes && <p className="text-[#475569]">{rx.doctorNotes}</p>}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#475569]">No prescriptions on file.</p>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-[#475569] mb-2">
                Uploaded reports ({viewerData.documents?.length || 0})
              </h4>
              {viewerData.documents?.length ? (
                <div className="divide-y divide-[#eef2f6] border border-[#e2e8f0] rounded-lg">
                  {viewerData.documents.map((doc) => (
                    <div key={doc.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-medium text-[#0f172a]">{doc.title}</p>
                        <p className="text-[#475569] font-mono">{doc.category} · {formatBytes(doc.sizeBytes)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => downloadDoc(doc)}
                        className="inline-flex items-center gap-1 text-[#2563eb] font-medium hover:underline"
                      >
                        <Download size={13} />
                        Download
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#475569]">No lab documents uploaded.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
