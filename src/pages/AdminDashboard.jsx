import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Users,
  CalendarClock,
  Wallet,
  BadgeCheck,
  Plus,
} from 'lucide-react';
import api from '../api/axiosConfig';
import { seedSampleDoctors } from '../services/firestoreApi';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import DateBadge from '../components/DateBadge';
import StatusText from '../components/StatusText';
import SkeletonRows from '../components/SkeletonRows';
import TiltCard from '../components/TiltCard';
import { formatCurrency, formatTime, extractErrorMessage } from '../utils/format';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUnread } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [seeding, setSeeding] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/overview');
      setData(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load admin overview.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const verifyDoctor = async (doctorId) => {
    setBusyId(doctorId);
    try {
      await api.put(`/api/admin/doctors/${doctorId}/verify`, { verified: true });
      toast.success('Doctor license verified.');
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not verify doctor.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedSpecialists = async () => {
    setSeeding(true);
    try {
      const result = await seedSampleDoctors();
      toast.success(`Added ${result.seeded} sample specialists to Firestore.`);
      await load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not add sample specialists.'));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-7 animate-view">
      <section className="hero-surface relative overflow-hidden p-7 sm:p-8 text-white">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-lg">
            <p className="text-xs font-medium text-[#bfdbfe]">Platform operations</p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight">
              MedVault overview
            </h1>
            <p className="mt-2 text-sm text-white/80">
              Monitor accounts, verify physician credentials, and audit consultation activity.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/admin/users')}
                className="btn-3d inline-flex items-center gap-2 px-4 py-2.5 bg-white text-[#0f172a] hover:bg-[#eff6ff] text-sm font-semibold rounded-xl whitespace-nowrap"
              >
                <span>Manage users</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedSpecialists}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-medium rounded-xl whitespace-nowrap disabled:opacity-60 transition-colors"
              >
                <Plus size={15} />
                <span>{seeding ? 'Adding...' : 'Add sample specialists'}</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard delay={0} icon={Users} iconClass="bg-[#eff6ff] text-[#2563eb]" label="Total users" value={data?.totalUsers ?? 0} sub={`${data?.totalPatients ?? 0} patients · ${data?.totalDoctors ?? 0} doctors`} />
            <KpiCard delay={60} icon={BadgeCheck} iconClass="bg-[#fef3e2] text-[#a15206]" label="Pending verification" value={data?.unverifiedDoctors ?? 0} sub="Doctor licenses" />
            <KpiCard delay={120} icon={CalendarClock} iconClass="bg-[#eff6ff] text-[#1d4ed8]" label="Appointments" value={data?.totalAppointments ?? 0} sub={`${data?.completedAppointments ?? 0} completed`} />
            <KpiCard delay={180} icon={Wallet} iconClass="bg-[#e8f5ee] text-[#157347]" label="Consultation volume" value={formatCurrency(data?.totalRevenue ?? 0)} sub={`${data?.totalPrescriptions ?? 0} prescriptions`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#0f172a]">Doctor verification queue</h2>
                <button
                  type="button"
                  onClick={() => navigate('/admin/users')}
                  className="text-xs font-medium text-[#2563eb] hover:underline"
                >
                  All doctors
                </button>
              </div>
              {data?.pendingDoctors?.length ? (
                <div className="card-surface divide-y divide-[#f1f5f9] overflow-hidden">
                  {data.pendingDoctors.map((doc) => (
                    <div key={doc.id} className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={doc.user?.fullName} email={doc.user?.email} size="md" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#0f172a] truncate">Dr. {doc.user?.fullName}</p>
                          <p className="text-xs text-[#475569] truncate">
                            {doc.specialization} · <span className="font-mono">{doc.licenseNumber}</span>
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyId === doc.id}
                        onClick={() => verifyDoctor(doc.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap shrink-0"
                      >
                        <ShieldCheck size={13} />
                        <span>Verify</span>
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="card-surface p-8 text-center text-sm text-[#475569]">
                  All registered doctors are verified.
                </div>
              )}
            </section>

            <section className="lg:col-span-7 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#0f172a]">Recent appointments</h2>
                <button
                  type="button"
                  onClick={() => navigate('/admin/appointments')}
                  className="text-xs font-medium text-[#2563eb] hover:underline"
                >
                  View ledger
                </button>
              </div>
              <div className="card-surface divide-y divide-[#f1f5f9] overflow-hidden">
                {(data?.recentAppointments || []).map((apt) => (
                  <div key={apt.id} className="row-lift px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <DateBadge dateStr={apt.appointmentDate} />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#0f172a] truncate">
                          {apt.patient?.user?.fullName} <span className="text-[#64748b] font-normal">with</span> Dr. {apt.doctor?.user?.fullName}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-[#475569]">
                          {formatTime(apt.appointmentTime)} · #MV-{apt.id}
                        </p>
                      </div>
                    </div>
                    <StatusText status={apt.status} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

function KpiCard({ icon: Icon, iconClass, label, value, sub, delay = 0 }) {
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
      <p className="mt-0.5 text-xs text-[#64748b]">{sub}</p>
    </TiltCard>
  );
}