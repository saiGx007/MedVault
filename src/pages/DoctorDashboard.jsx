import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ShieldAlert,
  CalendarRange,
  Users,
  Inbox,
  Star,
  Wallet,
} from 'lucide-react';
import api from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import SkeletonRows from '../components/SkeletonRows';
import TiltCard from '../components/TiltCard';
import { formatCurrency, formatDate, extractErrorMessage } from '../utils/format';

export default function DoctorDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/doctor/stats');
      setStats(res.data);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const dailyEntries = Object.entries(stats?.dailyCounts || {});
  const maxCount = Math.max(1, ...dailyEntries.map(([, c]) => Number(c) || 0));

  // Smooth SVG area chart coordinates
  const chartW = 560;
  const chartH = 170;
  const padX = 24;
  const padY = 18;
  const points = dailyEntries.map(([dateStr, count], i) => {
    const x =
      dailyEntries.length === 1
        ? chartW / 2
        : padX + (i / (dailyEntries.length - 1)) * (chartW - padX * 2);
    const y = chartH - padY - (Number(count) / maxCount) * (chartH - padY * 2);
    return { x, y, dateStr, count: Number(count) };
  });
  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${chartH - padY} L ${points[0].x.toFixed(1)} ${chartH - padY} Z`
      : '';

  return (
    <div className="space-y-7 animate-view">
      {/* Hero Banner with Interactive 3D DNA Double Helix */}
      <section className="hero-surface relative overflow-hidden p-7 sm:p-8 text-white">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="max-w-lg">
            <p className="text-xs font-medium text-[#bfdbfe]">
              {stats?.acceptingBookings ? 'Accepting new bookings' : 'Bookings currently paused'}
            </p>
            <h1 className="mt-1.5 text-2xl sm:text-3xl font-semibold tracking-tight">
              Dr. {(user?.fullName || 'Physician').replace(/^Dr\.\s*/i, '')}
            </h1>
            <p className="mt-2 text-sm text-white/80">
              <span className="font-mono tabular-nums text-white">{stats?.activeConsultations ?? 0}</span> ready for consultation
              <span className="mx-2 text-white/40">·</span>
              <span className="font-mono tabular-nums text-white">{stats?.pendingAppointments ?? 0}</span> pending approvals
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/doctor/consultations')}
                className="btn-3d px-4 py-2.5 bg-white text-[#0f172a] hover:bg-[#eff6ff] text-sm font-semibold rounded-xl whitespace-nowrap"
              >
                Open queue
              </button>
              <button
                type="button"
                onClick={() => navigate('/doctor/schedule')}
                className="btn-3d inline-flex items-center gap-2 px-4 py-2.5 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-medium rounded-xl whitespace-nowrap"
              >
                <CalendarRange size={15} />
                <span>Availability</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {stats && !stats.verified && (
        <div className="card-surface px-5 py-4 flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#fef3e2] text-[#a15206] flex items-center justify-center shrink-0">
            <ShieldAlert size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#0f172a]">License verification pending</p>
            <p className="text-xs text-[#475569] mt-0.5">
              Your medical license is being reviewed before showing the verified marker to patients.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <SkeletonRows rows={3} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard delay={0} icon={Users} iconClass="bg-[#eff6ff] text-[#2563eb]" label="Patients seen" value={stats?.activePatients ?? 0} sub={`${stats?.completedCount ?? 0} completed visits`} />
            <KpiCard delay={60} icon={Inbox} iconClass="bg-[#fef3e2] text-[#a15206]" label="Pending requests" value={stats?.pendingAppointments ?? 0} sub={`${stats?.pendingAccessRequests ?? 0} vault consents`} />
            <KpiCard
              delay={120}
              icon={Star}
              iconClass="bg-[#eff6ff] text-[#1d4ed8]"
              label="Patient rating"
              value={stats?.averageRating != null ? `${stats.averageRating} / 5` : 'No reviews'}
              sub={stats?.reviewCount ? `From ${stats.reviewCount} reviews` : 'Awaiting feedback'}
            />
            <KpiCard delay={180} icon={Wallet} iconClass="bg-[#e8f5ee] text-[#157347]" label="Earnings" value={formatCurrency(stats?.totalRevenue ?? 0)} sub="Paid & completed" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <section className="lg:col-span-8 card-surface p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-sm font-semibold text-[#0f172a]">Appointment volume trend</h2>
                  <p className="text-xs text-[#475569] mt-0.5">Scheduled visits per day</p>
                </div>
                {hoveredIdx != null && points[hoveredIdx] && (
                  <span className="font-mono text-xs tabular-nums text-[#2563eb] font-medium">
                    {formatDate(points[hoveredIdx].dateStr)} · {points[hoveredIdx].count} visit{points[hoveredIdx].count === 1 ? '' : 's'}
                  </span>
                )}
              </div>

              {points.length === 0 ? (
                <p className="text-sm text-[#475569] py-16 text-center">No scheduled visits recorded yet.</p>
              ) : (
                <div className="w-full overflow-x-auto">
                  <svg viewBox={`0 0 ${chartW} ${chartH + 28}`} className="w-full min-w-[360px] h-52">
                    <defs>
                      <linearGradient id="mvAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2563eb" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#2563eb" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {[0, 0.5, 1].map((frac) => {
                      const gy = padY + frac * (chartH - padY * 2);
                      return (
                        <line
                          key={frac}
                          x1={padX}
                          x2={chartW - padX}
                          y1={gy}
                          y2={gy}
                          stroke="#e2e8f0"
                          strokeDasharray="3 4"
                        />
                      );
                    })}

                    <path d={areaPath} fill="url(#mvAreaGrad)" />
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {points.map((p, i) => (
                      <g
                        key={p.dateStr}
                        onMouseEnter={() => setHoveredIdx(i)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="cursor-pointer"
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={hoveredIdx === i ? 6 : 4}
                          fill="#ffffff"
                          stroke="#2563eb"
                          strokeWidth="2.5"
                        />
                        <text
                          x={p.x}
                          y={chartH + 14}
                          textAnchor="middle"
                          className="fill-[#475569] text-[10px]"
                          style={{ fontFamily: 'var(--font-mono)' }}
                        >
                          {p.dateStr.slice(5)}
                        </text>
                      </g>
                    ))}
                  </svg>
                </div>
              )}
            </section>

            <aside className="lg:col-span-4 card-surface divide-y divide-[#f1f5f9] overflow-hidden">
              <ActionRow title="Pending requests" sub={`${stats?.pendingAppointments ?? 0} awaiting your approval`} onClick={() => navigate('/doctor/pending')} />
              <ActionRow title="Active consultations" sub={`${stats?.activeConsultations ?? 0} paid visits ready`} onClick={() => navigate('/doctor/consultations')} />
              <ActionRow title="Patients & vaults" sub="Request temporary record consent" onClick={() => navigate('/doctor/patients')} />
              <ActionRow title="Patient reviews" sub={`${stats?.reviewCount ?? 0} total submitted`} onClick={() => navigate('/doctor/feedbacks')} />
            </aside>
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

function ActionRow({ title, sub, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group row-lift w-full px-5 py-4 flex items-center justify-between text-left"
    >
      <div>
        <p className="text-sm font-medium text-[#0f172a] group-hover:text-[#2563eb] transition-colors">{title}</p>
        <p className="text-xs text-[#475569] mt-0.5">{sub}</p>
      </div>
      <ArrowRight size={15} className="text-[#475569] group-hover:text-[#2563eb] group-hover:translate-x-1 transition-all shrink-0" />
    </button>
  );
}