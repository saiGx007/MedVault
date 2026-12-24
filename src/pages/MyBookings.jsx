import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CreditCard, Star, Download, X, CalendarPlus } from 'lucide-react';
import { jsPDF } from 'jspdf';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import DateBadge from '../components/DateBadge';
import StatusText from '../components/StatusText';
import EmptyState from '../components/EmptyState';
import SkeletonRows from '../components/SkeletonRows';
import ConfirmModal from '../components/ConfirmModal';
import { formatDate, formatTime, formatCurrency, extractErrorMessage } from '../utils/format';

const FILTERS = ['ALL', 'PENDING', 'APPROVED', 'PAID', 'COMPLETED', 'CANCELLED'];

export default function MyBookings() {
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUnread } = useAuth();

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [slots, setSlots] = useState([]);
  const [newTime, setNewTime] = useState('');
  const [rescheduling, setRescheduling] = useState(false);

  const fetchBookings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await api.get('/api/appointments/patient/my-bookings');
      setBookings(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load bookings.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  useEffect(() => {
    if (!rescheduleTarget || !newDate) return;
    setNewTime('');
    api
      .get(`/api/doctors/${rescheduleTarget.doctor?.user?.id}/slots?date=${newDate}`)
      .then((res) => setSlots(res.data?.slots || []))
      .catch(() => setSlots([]));
  }, [rescheduleTarget, newDate]);

  const filtered = useMemo(() => {
    if (filter === 'ALL') return bookings;
    if (filter === 'CANCELLED') return bookings.filter((b) => b.status === 'CANCELLED' || b.status === 'REJECTED');
    return bookings.filter((b) => b.status === filter);
  }, [bookings, filter]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.put(`/api/appointments/${cancelTarget.id}/cancel`);
      toast.success('Appointment cancelled.');
      setCancelTarget(null);
      await Promise.all([fetchBookings(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not cancel appointment.'));
    } finally {
      setCancelling(false);
    }
  };

  const handleReschedule = async (e) => {
    e.preventDefault();
    if (!rescheduleTarget || !newDate || !newTime) return;
    setRescheduling(true);
    try {
      await api.put(`/api/appointments/${rescheduleTarget.id}/reschedule`, {
        date: newDate,
        time: newTime,
      });
      toast.success('Appointment rescheduled and sent for approval.');
      setRescheduleTarget(null);
      await Promise.all([fetchBookings(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not reschedule appointment.'));
      if (err?.response?.status === 409 && rescheduleTarget) {
        setNewTime('');
        api
          .get(`/api/doctors/${rescheduleTarget.doctor?.user?.id}/slots?date=${newDate}`)
          .then((res) => setSlots(res.data?.slots || []))
          .catch(() => {});
      }
    } finally {
      setRescheduling(false);
    }
  };

  const downloadReceipt = (apt) => {
    const doc = new jsPDF();
    doc.setFillColor(37, 99, 235);
    doc.rect(0, 0, 210, 32, 'F');
    doc.setTextColor(255);
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('MEDVAULT PAYMENT RECEIPT', 20, 20);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(`Receipt Number: ${apt.receiptNumber || `MV-RCP-${1000 + apt.id}`}`, 20, 50);
    doc.text(`Appointment ID: #MV-${apt.id}`, 20, 58);
    doc.text(`Date Paid: ${apt.paidAt ? formatDate(apt.paidAt) : formatDate(apt.appointmentDate)}`, 20, 66);
    doc.text(`Payment Method: ${apt.paymentMethod || 'Online'}`, 20, 74);

    doc.setDrawColor(226, 232, 240);
    doc.line(20, 84, 190, 84);

    doc.setFont('helvetica', 'bold');
    doc.text('Consultation Details', 20, 96);
    doc.setFont('helvetica', 'normal');
    doc.text(`Patient: ${apt.patient?.user?.fullName || 'Patient'}`, 20, 106);
    doc.text(`Doctor: Dr. ${apt.doctor?.user?.fullName || 'Specialist'} (${apt.doctor?.specialization || ''})`, 20, 114);
    doc.text(`Visit Date: ${formatDate(apt.appointmentDate)} at ${formatTime(apt.appointmentTime)}`, 20, 122);
    doc.text(`Reason: ${apt.reason || 'General Consultation'}`, 20, 130);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(`Total Paid: INR ${apt.amountPaid || apt.doctor?.consultationFees || 0}`, 20, 150);

    doc.save(`MedVault_Receipt_${apt.id}.pdf`);
  };

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">My bookings</h1>
          <p className="text-sm text-[#475569] mt-1">
            Track approvals, pay consultation fees, reschedule, or rate completed visits.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/patient/book')}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
        >
          <CalendarPlus size={15} />
          <span>Book visit</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap gap-1 p-1 bg-[#eef2f6] rounded-lg w-fit">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filter === f ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#475569] hover:text-[#0f172a]'
            }`}
          >
            {f === 'ALL' ? 'All' : f.charAt(0) + f.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonRows rows={4} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title="No appointments found"
          description="Try another filter or schedule a new consultation with a specialist."
          actionLabel="Book a visit"
          onAction={() => navigate('/patient/book')}
        />
      ) : (
        <div className="card-surface divide-y divide-[#f1f5f9] overflow-hidden">
          {filtered.map((apt, idx) => (
            <div
              key={apt.id}
              style={{ animationDelay: `${Math.min(idx * 45, 250)}ms` }}
              className="stagger-in row-lift p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5 min-w-0 flex-1">
                <DateBadge
                  dateStr={apt.appointmentDate}
                  tone={apt.status === 'APPROVED' || apt.status === 'PAID' ? 'accent' : 'neutral'}
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                    <Avatar name={apt.doctor?.user?.fullName} email={apt.doctor?.user?.email} size="sm" />
                    <h3 className="text-sm font-semibold text-[#0f172a]">
                      Dr. {apt.doctor?.user?.fullName || 'Specialist'}
                    </h3>
                    <span className="text-xs text-[#475569]">
                      {apt.doctor?.specialization}
                    </span>
                    <span className="text-xs font-mono text-[#64748b]">#MV-{apt.id}</span>
                  </div>
                  <p className="text-xs text-[#475569] mt-1 font-mono tabular-nums">
                    {formatTime(apt.appointmentTime)} · {formatCurrency(apt.amountPaid ?? apt.doctor?.consultationFees)}
                  </p>
                  <p className="text-xs text-[#475569] mt-1.5 leading-relaxed line-clamp-2">
                    {apt.reason}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 lg:justify-end">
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
                    className="btn-3d inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap"
                  >
                    <CreditCard size={14} />
                    <span>Pay fee</span>
                  </button>
                )}

                {['PENDING', 'APPROVED'].includes(apt.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleTarget(apt);
                        setNewDate(apt.appointmentDate);
                      }}
                      className="px-3 py-1.5 border border-[#e2e8f0] hover:border-[#2563eb] text-xs font-medium text-[#0f172a] rounded-lg whitespace-nowrap"
                    >
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(apt)}
                      className="px-3 py-1.5 text-xs font-medium text-[#b42318] hover:underline whitespace-nowrap"
                    >
                      Cancel
                    </button>
                  </>
                )}

                {apt.receiptNumber && (
                  <button
                    type="button"
                    onClick={() => downloadReceipt(apt)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-[#e2e8f0] text-xs font-medium text-[#0f172a] hover:bg-[#f4f6fa] rounded-lg whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>Receipt</span>
                  </button>
                )}

                {apt.status === 'COMPLETED' && !apt.hasFeedback && (
                  <button
                    type="button"
                    onClick={() => navigate(`/patient/feedback/${apt.id}`)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-medium rounded-lg whitespace-nowrap"
                  >
                    <Star size={13} />
                    <span>Rate visit</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        open={Boolean(cancelTarget)}
        title="Cancel this appointment?"
        description={
          cancelTarget
            ? `Your booking with Dr. ${cancelTarget.doctor?.user?.fullName} on ${formatDate(cancelTarget.appointmentDate)} will be cancelled and the time slot released.`
            : ''
        }
        confirmLabel="Cancel booking"
        danger
        loading={cancelling}
        onConfirm={handleCancel}
        onCancel={() => setCancelTarget(null)}
      />

      {rescheduleTarget && (
        <div className="fixed inset-0 z-[240] flex items-center justify-center p-4 bg-[#0f172a]/40 backdrop-blur-[2px]">
          <form
            onSubmit={handleReschedule}
            className="w-full max-w-md bg-white border border-[#e2e8f0] rounded-xl p-6 shadow-xl space-y-5 animate-view"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-[#0f172a]">Reschedule visit</h3>
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="p-1 text-[#475569] hover:text-[#0f172a]"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>
            <div>
              <label htmlFor="resched-date" className="block text-xs font-medium text-[#475569] mb-1.5">
                New date
              </label>
              <input
                id="resched-date"
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm font-mono"
              />
            </div>
            <div>
              <p className="text-xs font-medium text-[#475569] mb-1.5">Select available slot</p>
              {slots.length === 0 ? (
                <p className="text-xs text-[#a15206]">No slots available on this date.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-40 overflow-y-auto">
                  {slots.map((s) => (
                    <button
                      key={s.time}
                      type="button"
                      disabled={!s.available}
                      onClick={() => setNewTime(s.time)}
                      className={`py-2 px-2 rounded-lg text-xs font-mono border transition-colors ${
                        newTime === s.time
                          ? 'bg-[#2563eb] text-white border-[#2563eb]'
                          : s.available
                          ? 'border-[#e2e8f0] hover:border-[#2563eb]'
                          : 'bg-[#f4f6fa] text-[#64748b] border-[#eef2f6] line-through cursor-not-allowed'
                      }`}
                    >
                      {formatTime(s.time)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRescheduleTarget(null)}
                className="px-4 py-2 text-sm border border-[#e2e8f0] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newTime || rescheduling}
                className="px-4 py-2 text-sm font-medium text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg disabled:opacity-50"
              >
                {rescheduling ? 'Saving...' : 'Request new slot'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}