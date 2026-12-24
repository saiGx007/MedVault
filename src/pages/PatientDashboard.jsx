import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CalendarPlus,
  FileText,
  ShieldCheck,
  X,
  Star,
  HeartPulse,
  Droplets,
  Activity,
  Scale,
  MapPin,
  Building2,
} from 'lucide-react';
import api from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useLocationPreference } from '../context/LocationContext';
import Avatar from '../components/Avatar';
import DateBadge from '../components/DateBadge';
import StatusText from '../components/StatusText';
import SkeletonRows from '../components/SkeletonRows';
import TiltCard from '../components/TiltCard';
import { formatTime, extractErrorMessage } from '../utils/format';

export default function PatientDashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const { selectedLocation, openPicker } = useLocationPreference();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [pendingAccessCount, setPendingAccessCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editingVitals, setEditingVitals] = useState(false);
  const [savingVitals, setSavingVitals] = useState(false);
  const [vitalsForm, setVitalsForm] = useState({
    heartRate: '',
    bloodSugar: '',
    bloodPressure: '',
    weightKg: '',
    allergies: '',
    chronicConditions: '',
  });

  const loadData = useCallback(async () => {
    try {
      const [profileRes, bookingsRes, accessRes] = await Promise.all([
        api.get('/api/patient/profile'),
        api.get('/api/appointments/patient/my-bookings'),
        api.get('/api/access-requests/patient'),
      ]);
      setProfile(profileRes.data);
      const v = profileRes.data?.vitals || {};
      setVitalsForm({
        heartRate: v.heartRate ?? '',
        bloodSugar: v.bloodSugar ?? '',
        bloodPressure: v.bloodPressure || '',
        weightKg: v.weightKg ?? '',
        allergies: v.allergies || '',
        chronicConditions: v.chronicConditions || '',
      });
      setBookings(bookingsRes.data || []);
      setPendingAccessCount((accessRes.data || []).filter((r) => r.status === 'PENDING').length);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveVitals = async (e) => {
    e.preventDefault();
    setSavingVitals(true);
    try {
      const res = await api.put('/api/patient/vitals', vitalsForm);
      setProfile(res.data);
      setEditingVitals(false);
      toast.success('Vitals updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Failed to update vitals.'));
    } finally {
      setSavingVitals(false);
    }
  };

  const vitals = profile?.vitals || {};
  const recentBookings = bookings.slice(0, 4);
  const completedCount = bookings.filter((b) => b.status === 'COMPLETED').length;
  const awaitingPayment = bookings.filter((b) => b.status === 'APPROVED').length;
  const firstName = (profile?.user?.fullName || user?.fullName || 'Patient').split(' ')[0];

  return (
    <div className="space-y-7 animate-view">
      {/* Hero Banner with Interactive 3D Pulse Shield */}
      <section className="hero-surface relative overflow-hidden p-7 sm:p-8 text-white">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-lg">
            <p className="text-xs font-medium text-[#bfdbfe]">Personal health overview</p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight">
              Welcome back, {firstName}
            </h1>
            <p className="mt-2 text-sm text-white/80">
              <span className="font-mono tabular-nums text-white">{bookings.length}</span> visits recorded
              <span className="mx-2 text-white/40">·</span>
              <span className="font-mono tabular-nums text-white">{completedCount}</span> completed
              <span className="mx-2 text-white/40">·</span>
              <span className="font-mono tabular-nums text-white">{awaitingPayment}</span> awaiting payment
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/patient/book')}
                className="btn-3d inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0f172a] hover:bg-[#eff6ff] text-sm font-semibold rounded-xl whitespace-nowrap"
              >
                <CalendarPlus size={16} />
                <span>Book a visit</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/patient/medical-records')}
                className="btn-3d px-4 py-2.5 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-medium rounded-xl whitespace-nowrap"
              >
                View records
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Nearby Doctors Location Strip */}
      <div className="card-surface p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
            <MapPin size={19} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#64748b]">
              {selectedLocation ? 'Selected location' : 'Find doctors near you'}
            </p>
            <p className="text-sm font-semibold text-[#0f172a] truncate">
              {selectedLocation ? selectedLocation.label : 'Set your area to see nearby clinics & doctors'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={openPicker}
            className="min-h-[44px] px-3.5 py-2 border border-[#e2e8f0] hover:border-[#2563eb] bg-white text-xs font-semibold text-[#0f172a] rounded-xl whitespace-nowrap"
          >
            {selectedLocation ? 'Change location' : 'Set location'}
          </button>
          <button
            type="button"
            onClick={() => navigate('/patient/hospitals')}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#eff6ff] hover:bg-[#dbeafe] text-[#1d4ed8] text-xs font-semibold rounded-xl whitespace-nowrap"
          >
            <Building2 size={14} />
            <span>Hospitals</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/patient/book')}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-xl whitespace-nowrap"
          >
            <span>Browse doctors</span>
            <ArrowRight size={13} />
          </button>
        </div>
      </div>

      {/* Pending Consent Callout */}
      {pendingAccessCount > 0 && (
        <div className="card-surface px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#fef3e2] text-[#a15206] flex items-center justify-center shrink-0">
              <ShieldCheck size={19} />
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0f172a]">
                {pendingAccessCount} pending record access {pendingAccessCount === 1 ? 'request' : 'requests'}
              </p>
              <p className="text-xs text-[#475569] mt-0.5">
                Decide whether to grant a physician temporary read-only access to your vault.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/patient/access-requests')}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
          >
            <span>Review requests</span>
            <ArrowRight size={13} />
          </button>
        </div>
      )}

      {/* Vitals Grid */}
      <section>
        <div className="flex items-center justify-between mb-3.5">
          <h2 className="text-sm font-semibold text-[#0f172a]">Latest vitals</h2>
          <button
            type="button"
            onClick={() => setEditingVitals(true)}
            className="text-xs font-medium text-[#2563eb] hover:underline whitespace-nowrap"
          >
            Update vitals
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <VitalCard
            delay={0}
            icon={HeartPulse}
            iconClass="bg-[#fdecec] text-[#b42318]"
            label="Heart rate"
            value={vitals.heartRate ? `${vitals.heartRate} bpm` : '—'}
            note="Resting pulse"
          />
          <VitalCard
            delay={60}
            icon={Droplets}
            iconClass="bg-[#eff6ff] text-[#2563eb]"
            label="Blood sugar"
            value={vitals.bloodSugar ? `${vitals.bloodSugar} mg/dL` : '—'}
            note="Fasting reading"
          />
          <VitalCard
            delay={120}
            icon={Activity}
            iconClass="bg-[#eff6ff] text-[#1d4ed8]"
            label="Blood pressure"
            value={vitals.bloodPressure || '—'}
            note="Systolic / diastolic"
          />
          <VitalCard
            delay={180}
            icon={Scale}
            iconClass="bg-[#fef3e2] text-[#a15206]"
            label="Weight"
            value={vitals.weightKg ? `${vitals.weightKg} kg` : '—'}
            note={profile?.bloodGroup ? `Blood group ${profile.bloodGroup}` : 'Profile metric'}
          />
        </div>
      </section>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8">
          <div className="flex items-center justify-between mb-3.5">
            <h2 className="text-sm font-semibold text-[#0f172a]">Recent appointments</h2>
            <button
              type="button"
              onClick={() => navigate('/patient/bookings')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563eb] hover:underline whitespace-nowrap"
            >
              <span>View all</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {loading ? (
            <SkeletonRows rows={3} />
          ) : recentBookings.length === 0 ? (
            <div className="card-surface px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[#0f172a]">No appointments yet</p>
              <p className="text-xs text-[#475569] mt-1">Book your first consultation with a verified specialist.</p>
              <button
                type="button"
                onClick={() => navigate('/patient/book')}
                className="mt-4 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg"
              >
                Book a visit
              </button>
            </div>
          ) : (
            <div className="card-surface divide-y divide-[#f1f5f9] overflow-hidden">
              {recentBookings.map((apt) => (
                <div
                  key={apt.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#f8fafc] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <DateBadge
                      dateStr={apt.appointmentDate}
                      tone={apt.status === 'APPROVED' || apt.status === 'PAID' ? 'accent' : 'neutral'}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Avatar name={apt.doctor?.user?.fullName} email={apt.doctor?.user?.email} size="sm" />
                        <p className="text-sm font-semibold text-[#0f172a] truncate">
                          Dr. {apt.doctor?.user?.fullName || 'Specialist'}
                        </p>
                      </div>
                      <p className="text-xs text-[#475569] mt-1 truncate">
                        {apt.doctor?.specialization || 'Consultation'} · <span className="font-mono tabular-nums">{formatTime(apt.appointmentTime)}</span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 shrink-0 pl-15 sm:pl-0">
                    <StatusText status={apt.status} />
                    {apt.status === 'APPROVED' && (
                      <button
                        type="button"
                        onClick={() =>
                          navigate('/patient/payment-gateway', {
                            state: {
                              appointmentId: apt.id,
                              amount: apt.doctor?.consultationFees,
                              doctorName: apt.doctor?.user?.fullName,
                            },
                          })
                        }
                        className="px-3 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap"
                      >
                        Pay fee
                      </button>
                    )}
                    {apt.status === 'COMPLETED' && !apt.hasFeedback && (
                      <button
                        type="button"
                        onClick={() => navigate(`/patient/feedback/${apt.id}`)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2563eb] hover:underline whitespace-nowrap"
                      >
                        <Star size={13} />
                        <span>Rate</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="lg:col-span-4 space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-[#0f172a] mb-3.5">Health profile notes</h2>
            <div className="card-surface p-5 space-y-4">
              <div>
                <p className="text-xs text-[#475569]">Known allergies</p>
                <p className="text-sm font-medium text-[#0f172a] mt-1">
                  {vitals.allergies || 'None recorded'}
                </p>
              </div>
              <div className="pt-4 border-t border-[#f1f5f9]">
                <p className="text-xs text-[#475569]">Chronic conditions</p>
                <p className="text-sm font-medium text-[#0f172a] mt-1">
                  {vitals.chronicConditions || 'None recorded'}
                </p>
              </div>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-semibold text-[#0f172a] mb-3.5">Quick access</h2>
            <div className="card-surface divide-y divide-[#f1f5f9] overflow-hidden">
              <ShortcutRow
                icon={FileText}
                title="Prescriptions & reports"
                subtitle="Download PDFs or upload labs"
                onClick={() => navigate('/patient/medical-records')}
              />
              <ShortcutRow
                icon={ShieldCheck}
                title="Record consent"
                subtitle="Approve or revoke doctor access"
                onClick={() => navigate('/patient/access-requests')}
              />
            </div>
          </div>
        </aside>
      </div>

      {editingVitals && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-[#0f172a]/50 backdrop-blur-[2px]">
          <form
            onSubmit={handleSaveVitals}
            className="w-full max-w-lg card-surface p-6 shadow-2xl space-y-5 animate-view"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#0f172a]">Update health vitals</h3>
              <button
                type="button"
                onClick={() => setEditingVitals(false)}
                className="p-1 text-[#475569] hover:text-[#0f172a]"
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <InputField label="Heart rate (bpm)" type="number" value={vitalsForm.heartRate} onChange={(v) => setVitalsForm({ ...vitalsForm, heartRate: v })} placeholder="72" />
              <InputField label="Blood sugar (mg/dL)" type="number" value={vitalsForm.bloodSugar} onChange={(v) => setVitalsForm({ ...vitalsForm, bloodSugar: v })} placeholder="98" />
              <InputField label="Blood pressure" value={vitalsForm.bloodPressure} onChange={(v) => setVitalsForm({ ...vitalsForm, bloodPressure: v })} placeholder="120/80" />
              <InputField label="Weight (kg)" type="number" value={vitalsForm.weightKg} onChange={(v) => setVitalsForm({ ...vitalsForm, weightKg: v })} placeholder="70" />
            </div>

            <InputField label="Allergies" value={vitalsForm.allergies} onChange={(v) => setVitalsForm({ ...vitalsForm, allergies: v })} placeholder="e.g. Penicillin, Peanuts" />
            <InputField label="Chronic conditions" value={vitalsForm.chronicConditions} onChange={(v) => setVitalsForm({ ...vitalsForm, chronicConditions: v })} placeholder="e.g. Asthma, Hypertension" />

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingVitals(false)}
                className="px-4 py-2 text-sm font-medium text-[#0f172a] border border-[#e2e8f0] rounded-lg hover:bg-[#f4f6fa]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingVitals}
                className="px-4 py-2 text-sm font-medium text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg disabled:opacity-60"
              >
                {savingVitals ? 'Saving...' : 'Save vitals'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function VitalCard({ icon: Icon, iconClass, label, value, note, delay = 0 }) {
  return (
    <TiltCard
      maxTilt={7}
      style={{ animationDelay: `${delay}ms` }}
      className="stagger-in card-surface p-5 hover:border-[#bfdbfe] hover:shadow-[0_14px_28px_-14px_rgba(37,99,235,0.22)]"
    >
      <div className={`icon-float w-10 h-10 rounded-xl flex items-center justify-center mb-4 ${iconClass}`}>
        <Icon size={18} strokeWidth={1.9} />
      </div>
      <p className="text-xs text-[#475569]">{label}</p>
      <p className="mt-1 font-mono tabular-nums text-xl font-semibold text-[#0f172a]">{value}</p>
      <p className="mt-0.5 text-xs text-[#64748b]">{note}</p>
    </TiltCard>
  );
}

function ShortcutRow({ icon: Icon, title, subtitle, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group row-lift w-full px-5 py-4 flex items-center gap-3.5 text-left"
    >
      <div className="icon-float w-9 h-9 rounded-lg bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
        <Icon size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[#0f172a] truncate group-hover:text-[#2563eb] transition-colors">{title}</p>
        <p className="text-xs text-[#475569] truncate">{subtitle}</p>
      </div>
      <ArrowRight size={14} className="text-[#475569] group-hover:text-[#2563eb] group-hover:translate-x-1 transition-all shrink-0" />
    </button>
  );
}

function InputField({ label, type = 'text', value, onChange, placeholder }) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#475569] mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full px-3.5 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm text-[#0f172a] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
      />
    </div>
  );
}