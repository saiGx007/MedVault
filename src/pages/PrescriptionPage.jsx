import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { formatDate, extractErrorMessage } from '../utils/format';

export default function PrescriptionPage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUnread } = useAuth();

  const [appointment, setAppointment] = useState(null);
  const [medicines, setMedicines] = useState([{ name: '', dosage: '' }]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get(`/api/appointments/${appointmentId}`)
      .then((res) => setAppointment(res.data))
      .catch((err) => {
        toast.error(extractErrorMessage(err, 'Could not load consultation.'));
        navigate('/doctor/consultations');
      })
      .finally(() => setLoading(false));
  }, [appointmentId, navigate, toast]);

  const addRow = () => {
    if (medicines.length < 10) setMedicines([...medicines, { name: '', dosage: '' }]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleaned = medicines.filter((m) => m.name.trim() && m.dosage.trim());
    if (cleaned.length === 0) {
      toast.error('Please add at least one medication and dosage.');
      return;
    }
    setSaving(true);
    try {
      const medString = cleaned.map((m) => `${m.name.trim()}: ${m.dosage.trim()}`).join(' | ');
      await api.post('/api/prescriptions/submit', {
        appointmentId: String(appointmentId),
        medicines: medString,
        medications: cleaned.map((m) => ({
          name: m.name.trim(),
          dosage: m.dosage.trim(),
        })),
        notes: notes.trim(),
      });
      await refreshUnread();
      toast.success('Prescription sent and consultation marked completed.');
      navigate('/doctor/consultations');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to issue prescription.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-[#475569]">Loading consultation details...</p>;

  return (
    <div className="max-w-3xl space-y-6 animate-view">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-sm text-[#475569] hover:text-[#0f172a]"
      >
        <ArrowLeft size={15} />
        Back
      </button>

      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Issue prescription</h1>
        <p className="text-sm text-[#475569] mt-1">
          Submitting completes appointment #MV-{appointment?.id} and unlocks patient review.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#e2e8f0] rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-[#eef2f6] text-sm">
          <div>
            <p className="text-xs text-[#475569]">Patient</p>
            <p className="font-semibold text-[#0f172a] mt-0.5">{appointment?.patient?.user?.fullName}</p>
            <p className="text-xs font-mono text-[#475569] mt-0.5">
              Age {appointment?.patient?.age || 'N/A'} · {appointment?.patient?.gender || 'N/A'} · Blood {appointment?.patient?.bloodGroup || '—'}
            </p>
          </div>
          <div className="sm:text-right">
            <p className="text-xs text-[#475569]">Visit</p>
            <p className="font-mono text-xs text-[#0f172a] mt-1">{formatDate(appointment?.appointmentDate)}</p>
            <p className="text-xs text-[#475569] mt-0.5">{appointment?.reason}</p>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0f172a]">Medications (up to 10)</h2>
            <button
              type="button"
              onClick={addRow}
              disabled={medicines.length >= 10}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563eb] hover:underline disabled:opacity-50"
            >
              <Plus size={14} />
              Add row
            </button>
          </div>

          {medicines.map((m, idx) => (
            <div key={idx} className="flex flex-col sm:flex-row gap-2.5 items-start sm:items-center">
              <input
                type="text"
                required
                placeholder="Medication name & strength"
                value={m.name}
                onChange={(e) => {
                  const next = [...medicines];
                  next[idx].name = e.target.value;
                  setMedicines(next);
                }}
                className="w-full sm:flex-[2] px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm"
              />
              <input
                type="text"
                required
                placeholder="Dosage & duration"
                value={m.dosage}
                onChange={(e) => {
                  const next = [...medicines];
                  next[idx].dosage = e.target.value;
                  setMedicines(next);
                }}
                className="w-full sm:flex-1 px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm"
              />
              {medicines.length > 1 && (
                <button
                  type="button"
                  onClick={() => setMedicines(medicines.filter((_, i) => i !== idx))}
                  className="p-2 text-[#475569] hover:text-[#b42318]"
                  aria-label="Remove medication row"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))}
        </div>

        <div>
          <label htmlFor="rx-notes" className="block text-sm font-medium text-[#0f172a] mb-1.5">
            Clinical advice & follow-up notes
          </label>
          <textarea
            id="rx-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Diet, lifestyle guidance, warning signs, or follow-up timing."
            className="w-full px-3.5 py-2.5 border border-[#e2e8f0] rounded-lg text-sm resize-none"
          />
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={() => navigate(-1)} className="px-4 py-2 text-sm border border-[#e2e8f0] rounded-lg">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg disabled:opacity-60"
          >
            {saving ? 'Sending...' : 'Send prescription'}
          </button>
        </div>
      </form>
    </div>
  );
}