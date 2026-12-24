import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Search, Star, ShieldCheck, Check, MapPin, Building2, X } from 'lucide-react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import {
  useLocationPreference,
  formatDoctorAddress,
  getDoctorLocationMatch,
} from '../context/LocationContext';
import Avatar from '../components/Avatar';
import SkeletonRows from '../components/SkeletonRows';
import { formatCurrency, formatDate, formatTime, extractErrorMessage } from '../utils/format';

export default function BookAppointment() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();
  const { refreshUnread } = useAuth();
  const { selectedLocation, openPicker } = useLocationPreference();

  const initialHospital = searchParams.get('hospital') || '';
  const [step, setStep] = useState(1);
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);
  const [search, setSearch] = useState(initialHospital);
  const [hospitalFilter, setHospitalFilter] = useState(initialHospital);
  const [specFilter, setSpecFilter] = useState('All');
  const [showAllLocations, setShowAllLocations] = useState(Boolean(initialHospital));

  const [selectedDoctor, setSelectedDoctor] = useState(null);
  const [date, setDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [slots, setSlots] = useState([]);
  const [bookedCount, setBookedCount] = useState(0);
  const [slotsMessage, setSlotsMessage] = useState('');
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedTime, setSelectedTime] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoadingDoctors(true);
    api
      .get('/api/users/doctors')
      .then((res) => setDoctors(res.data || []))
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load doctors.')))
      .finally(() => setLoadingDoctors(false));
  }, [toast]);

  const fetchSlots = useCallback(async (docId, dateStr) => {
    if (!docId || !dateStr) return;
    setLoadingSlots(true);
    setSelectedTime('');
    setSlotsMessage('');
    try {
      const res = await api.get(`/api/doctors/${docId}/slots?date=${dateStr}`);
      setSlots(res.data?.slots || []);
      setBookedCount(res.data?.bookedCount || 0);
      setSlotsMessage(res.data?.message || '');
    } catch {
      setSlots([]);
      setBookedCount(0);
      setSlotsMessage('Could not load available slots.');
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDoctor && date) {
      fetchSlots(selectedDoctor.id, date);
    }
  }, [selectedDoctor, date, fetchSlots]);

  useEffect(() => {
    const h = searchParams.get('hospital') || '';
    setHospitalFilter(h);
    if (h) {
      setSearch(h);
      setShowAllLocations(true);
    }
  }, [searchParams]);

  useEffect(() => {
    if (selectedLocation && !hospitalFilter) {
      setShowAllLocations(false);
    }
  }, [selectedLocation, hospitalFilter]);

  const clearHospitalFilter = () => {
    setHospitalFilter('');
    setSearch('');
    const next = new URLSearchParams(searchParams);
    next.delete('hospital');
    setSearchParams(next, { replace: true });
    if (selectedLocation) setShowAllLocations(false);
  };

  const specializations = useMemo(() => {
    const set = new Set(doctors.map((d) => d.specialization).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [doctors]);

  const nearbyCount = useMemo(() => {
    if (!selectedLocation) return doctors.length;
    return doctors.filter((d) => getDoctorLocationMatch(d, selectedLocation).matched).length;
  }, [doctors, selectedLocation]);

  const filteredDoctors = useMemo(() => {
    const q = search.trim().toLowerCase();
    return doctors
      .map((doc) => ({
        doc,
        match: getDoctorLocationMatch(doc, selectedLocation),
      }))
      .filter(({ doc, match }) => {
        const matchSpec = specFilter === 'All' || doc.specialization === specFilter;
        const matchLoc = !selectedLocation || showAllLocations || match.matched;
        const addr = formatDoctorAddress(doc).toLowerCase();
        const matchQuery =
          !q ||
          doc.fullName?.toLowerCase().includes(q) ||
          doc.specialization?.toLowerCase().includes(q) ||
          doc.hospitalName?.toLowerCase().includes(q) ||
          doc.clinicAddress?.toLowerCase().includes(q) ||
          addr.includes(q);
        return matchSpec && matchLoc && matchQuery;
      })
      .sort((a, b) => b.match.score - a.match.score);
  }, [doctors, search, specFilter, selectedLocation, showAllLocations]);

  const morningSlots = slots.filter((s) => parseInt(s.time.split(':')[0], 10) < 12);
  const afternoonSlots = slots.filter((s) => parseInt(s.time.split(':')[0], 10) >= 12);

  const handleConfirm = async () => {
    if (!selectedDoctor || !date || !selectedTime || !reason.trim()) {
      toast.error('Please fill in reason, date, and an open time slot.');
      return;
    }
    setSubmitting(true);
    try {
      await api.post('/api/appointments/book', {
        doctorId: selectedDoctor.id,
        date,
        time: selectedTime,
        reason: reason.trim(),
      });
      await refreshUnread();
      setStep(4);
      toast.success('Appointment request sent.');
    } catch (err) {
      const msg = extractErrorMessage(err, 'Could not book appointment.');
      toast.error(msg);
      if (err?.response?.status === 409) {
        // Immediately refresh slots so the reserved slot is disabled
        await fetchSlots(selectedDoctor.id, date);
        setStep(2);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const todayMin = new Date().toISOString().split('T')[0];

  return (
    <div className="max-w-4xl space-y-6 animate-view">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Book a consultation</h1>
        <p className="text-sm text-[#475569] mt-1">
          Select a specialist and reserve an open slot. Reserved times are automatically locked to prevent double-booking.
        </p>
      </div>

      {/* Connected Progress Stepper */}
      {step < 4 && (
        <div className="card-surface px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-2 sm:gap-4 overflow-x-auto no-scrollbar">
          {[
            { num: 1, label: 'Choose specialist', shortLabel: 'Doctor' },
            { num: 2, label: 'Date & open slot', shortLabel: 'Time' },
            { num: 3, label: 'Confirm booking', shortLabel: 'Confirm' },
          ].map((s, idx) => (
            <React.Fragment key={s.num}>
              <div className="flex items-center gap-2 min-w-0 shrink-0">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-mono font-semibold shrink-0 transition-colors ${
                    step > s.num
                      ? 'bg-[#157347] text-white'
                      : step === s.num
                      ? 'bg-[#2563eb] text-white'
                      : 'bg-[#eef2f7] text-[#475569]'
                  }`}
                >
                  {step > s.num ? <Check size={14} /> : s.num}
                </span>
                <span
                  className={`text-xs sm:text-sm whitespace-nowrap ${
                    step === s.num ? 'font-semibold text-[#0f172a]' : 'text-[#475569]'
                  }`}
                >
                  <span className="sm:hidden">{s.shortLabel}</span>
                  <span className="hidden sm:inline">{s.label}</span>
                </span>
              </div>
              {idx < 2 && (
                <div
                  className={`flex-1 h-px min-w-[16px] ${
                    step > s.num ? 'bg-[#157347]' : 'bg-[#e2e8f0]'
                  }`}
                />
              )}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Step 1 */}
      {step === 1 && (
        <div className="space-y-5">
          {/* Zomato-style Location Bar */}
          <div className="card-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={openPicker}
              className="flex items-center gap-3 min-w-0 text-left group"
            >
              <span className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
                <MapPin size={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-medium text-[#64748b]">
                  Showing doctors for
                </span>
                <span className="block text-sm font-semibold text-[#0f172a] group-hover:text-[#2563eb] transition-colors truncate">
                  {selectedLocation ? selectedLocation.label : 'All locations — tap to pick your area'}
                </span>
              </span>
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              {selectedLocation && (
                <div className="inline-flex items-center p-1 bg-[#f1f5f9] rounded-xl">
                  <button
                    type="button"
                    onClick={() => setShowAllLocations(false)}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      !showAllLocations ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#475569]'
                    }`}
                  >
                    Nearby ({nearbyCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllLocations(true)}
                    className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                      showAllLocations ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#475569]'
                    }`}
                  >
                    All ({doctors.length})
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={openPicker}
                className="min-h-[40px] px-3.5 py-2 border border-[#e2e8f0] hover:border-[#2563eb] bg-white text-xs font-semibold text-[#2563eb] rounded-xl whitespace-nowrap"
              >
                {selectedLocation ? 'Change' : 'Set location'}
              </button>
              <Link
                to="/patient/hospitals"
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#eff6ff] hover:bg-[#dbeafe] text-xs font-semibold text-[#1d4ed8] rounded-xl whitespace-nowrap"
              >
                <Building2 size={14} />
                <span>Nearby hospitals</span>
              </Link>
            </div>
          </div>

          {hospitalFilter && (
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#eff6ff] border border-[#bfdbfe] rounded-xl text-xs text-[#1d4ed8]">
              <span className="font-medium truncate inline-flex items-center gap-1.5">
                <Building2 size={14} className="shrink-0" />
                Filtering doctors by hospital: <strong>{hospitalFilter}</strong>
              </span>
              <button
                type="button"
                onClick={clearHospitalFilter}
                className="inline-flex items-center gap-1 font-semibold hover:underline shrink-0"
              >
                <X size={13} />
                Clear
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
            <div className="relative flex-1 max-w-sm">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search doctor, specialty, clinic, or area"
                className="w-full min-h-[44px] pl-9 pr-3.5 py-2 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] focus:border-[#2563eb]"
              />
            </div>
            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1 p-1 bg-[#e2e8f0] rounded-xl w-full sm:w-fit overflow-x-auto no-scrollbar">
              {specializations.map((spec) => (
                <button
                  key={spec}
                  type="button"
                  onClick={() => setSpecFilter(spec)}
                  className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    specFilter === spec
                      ? 'bg-white text-[#0f172a] shadow-sm'
                      : 'text-[#475569] hover:text-[#0f172a]'
                  }`}
                >
                  {spec}
                </button>
              ))}
            </div>
          </div>

          {loadingDoctors ? (
            <SkeletonRows rows={3} />
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {filteredDoctors.length === 0 ? (
                <div className="card-surface px-6 py-12 text-center space-y-3">
                  <div className="w-11 h-11 rounded-full bg-[#eff6ff] text-[#2563eb] flex items-center justify-center mx-auto">
                    <MapPin size={20} />
                  </div>
                  <p className="text-sm font-semibold text-[#0f172a]">
                    {selectedLocation && !showAllLocations
                      ? `No doctors listed near ${selectedLocation.label} yet`
                      : doctors.length === 0
                      ? 'No doctors are listed yet'
                      : 'No specialists match your search.'}
                  </p>
                  <p className="text-xs text-[#475569] max-w-sm mx-auto">
                    {selectedLocation && !showAllLocations
                      ? 'Try choosing another nearby area or view doctors across all locations.'
                      : 'Once doctors register their clinic details, they will appear here for booking.'}
                  </p>
                  <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                    <button
                      type="button"
                      onClick={openPicker}
                      className="min-h-[44px] px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-xl"
                    >
                      {selectedLocation ? 'Change location' : 'Set location'}
                    </button>
                    {selectedLocation && !showAllLocations && doctors.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllLocations(true)}
                        className="min-h-[44px] px-4 py-2 border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-[#0f172a] text-xs font-medium rounded-xl"
                      >
                        Show all doctors
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                filteredDoctors.map(({ doc, match }, idx) => {
                  const formattedAddr = formatDoctorAddress(doc);
                  return (
                    <div
                      key={doc.id}
                      style={{ animationDelay: `${Math.min(idx * 55, 300)}ms` }}
                      className="stagger-in card-surface card-elevate group p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-4 min-w-0">
                        <Avatar name={doc.fullName} email={doc.email} size="lg" className="group-hover:scale-105 transition-transform" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-base font-semibold text-[#0f172a] group-hover:text-[#2563eb] transition-colors">Dr. {doc.fullName}</h3>
                            {doc.verified && (
                              <span className="inline-flex items-center gap-1 text-xs text-[#157347] font-medium">
                                <ShieldCheck size={13} />
                                Verified
                              </span>
                            )}
                            {selectedLocation && match.matched && match.reason && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1d4ed8] bg-[#eff6ff] px-2 py-0.5 rounded-md">
                                <MapPin size={11} />
                                {match.reason}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#475569] mt-0.5">
                            {doc.specialization || 'General Practice'} · {doc.hospitalName || 'Clinic'} · {doc.experienceYears || 0} yrs experience
                          </p>
                          {formattedAddr && (
                            <p className="text-xs text-[#64748b] mt-1 inline-flex items-center gap-1 max-w-full">
                              <MapPin size={12} className="shrink-0 text-[#64748b]" />
                              <span className="truncate">{formattedAddr}</span>
                            </p>
                          )}
                          <div className="flex items-center gap-3 mt-2 text-xs text-[#475569]">
                            <span className="font-mono tabular-nums font-semibold text-[#0f172a]">
                              {formatCurrency(doc.consultationFees)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Star size={12} className="text-[#a15206] fill-[#a15206]" />
                              <span className="font-mono tabular-nums">
                                {doc.averageRating ? `${doc.averageRating} (${doc.reviewCount})` : 'New'}
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDoctor(doc);
                          setStep(2);
                        }}
                        className="btn-3d min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl whitespace-nowrap shrink-0"
                      >
                        <span>Select doctor</span>
                        <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* Step 2: Grouped Morning / Afternoon Slots */}
      {step === 2 && selectedDoctor && (
        <div className="card-surface p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 pb-5 border-b border-[#f1f5f9]">
            <div className="flex items-center gap-3">
              <Avatar name={selectedDoctor.fullName} email={selectedDoctor.email} size="md" />
              <div>
                <p className="text-sm font-semibold text-[#0f172a]">Dr. {selectedDoctor.fullName}</p>
                <p className="text-xs text-[#475569]">
                  {selectedDoctor.specialization} · {formatCurrency(selectedDoctor.consultationFees)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setStep(1)}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#475569] hover:text-[#0f172a]"
            >
              <ArrowLeft size={14} />
              Change doctor
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-4 space-y-3">
              <label htmlFor="book-date" className="block text-sm font-medium text-[#0f172a]">
                Preferred date
              </label>
              <input
                id="book-date"
                type="date"
                min={todayMin}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white border border-[#e2e8f0] rounded-xl text-sm font-mono text-[#0f172a] focus:border-[#2563eb]"
              />
              <div className="pt-2 space-y-1.5 text-xs text-[#475569]">
                <p className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded border border-[#e2e8f0] bg-white inline-block" />
                  Available slot
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded bg-[#2563eb] inline-block" />
                  Selected slot
                </p>
                <p className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded bg-[#f1f5f9] border border-[#e2e8f0] inline-block" />
                  Already booked / unavailable ({bookedCount})
                </p>
              </div>
            </div>

            <div className="md:col-span-8 space-y-4">
              {loadingSlots ? (
                <p className="text-xs text-[#475569] py-6">Checking live availability...</p>
              ) : slots.length === 0 ? (
                <p className="text-xs text-[#a15206] py-6">
                  {slotsMessage || 'No open slots on this date.'}
                </p>
              ) : (
                <>
                  {morningSlots.length > 0 && (
                    <SlotGroup
                      label="Morning"
                      slots={morningSlots}
                      selectedTime={selectedTime}
                      onSelect={setSelectedTime}
                    />
                  )}
                  {afternoonSlots.length > 0 && (
                    <SlotGroup
                      label="Afternoon & evening"
                      slots={afternoonSlots}
                      selectedTime={selectedTime}
                      onSelect={setSelectedTime}
                    />
                  )}
                </>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="book-reason" className="block text-sm font-medium text-[#0f172a] mb-1.5">
              Reason for visit
            </label>
            <textarea
              id="book-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Briefly describe your symptoms or what you would like to discuss."
              className="w-full px-3.5 py-2.5 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] focus:border-[#2563eb] resize-none"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <button type="button" onClick={() => setStep(1)} className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f172a]">
              Back
            </button>
            <button
              type="button"
              disabled={!selectedTime || !reason.trim()}
              onClick={() => setStep(3)}
              className="btn-3d inline-flex items-center gap-2 px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl disabled:opacity-50"
            >
              <span>Review booking</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Step 3 */}
      {step === 3 && selectedDoctor && (
        <div className="card-surface p-6 space-y-6">
          <h2 className="text-lg font-semibold text-[#0f172a]">Confirm appointment details</h2>

          <dl className="divide-y divide-[#f1f5f9] text-sm">
            <SummaryRow label="Specialist" value={`Dr. ${selectedDoctor.fullName} · ${selectedDoctor.specialization}`} />
            <SummaryRow label="Clinic" value={selectedDoctor.hospitalName || 'MedVault Partner Clinic'} />
            {formatDoctorAddress(selectedDoctor) && (
              <SummaryRow label="Address" value={formatDoctorAddress(selectedDoctor)} />
            )}
            <SummaryRow label="Date & time" value={`${formatDate(date)} · ${formatTime(selectedTime)}`} mono />
            <SummaryRow label="Consultation fee" value={formatCurrency(selectedDoctor.consultationFees)} mono />
            <SummaryRow label="Reason" value={reason} />
          </dl>

          <p className="text-xs text-[#475569]">
            This slot is checked again atomically on confirmation to guarantee no overlapping booking occurs for Dr. {selectedDoctor.fullName}.
          </p>

          <div className="flex items-center justify-between pt-2">
            <button type="button" onClick={() => setStep(2)} className="px-4 py-2 text-sm font-medium text-[#475569] hover:text-[#0f172a]">
              Edit details
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={submitting}
              className="btn-3d px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl disabled:opacity-60"
            >
              {submitting ? 'Confirming slot...' : 'Confirm and send request'}
            </button>
          </div>
        </div>
      )}

      {/* Step 4 */}
      {step === 4 && (
        <div className="card-surface px-6 py-14 text-center space-y-4">
          <CheckCircle2 size={40} className="text-[#157347] mx-auto" />
          <h2 className="text-xl font-semibold text-[#0f172a]">Request submitted</h2>
          <p className="text-sm text-[#475569] max-w-md mx-auto">
            Your appointment with Dr. {selectedDoctor?.fullName} on {formatDate(date)} at {formatTime(selectedTime)} is reserved pending doctor approval.
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigate('/patient/bookings')}
              className="px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl"
            >
              View my bookings
            </button>
            <button
              type="button"
              onClick={() => {
                setStep(1);
                setSelectedDoctor(null);
                setSelectedTime('');
                setReason('');
              }}
              className="px-4 py-2.5 border border-[#e2e8f0] text-[#0f172a] text-sm font-medium rounded-xl hover:bg-[#f4f6fa]"
            >
              Book another
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SlotGroup({ label, slots, selectedTime, onSelect }) {
  return (
    <div>
      <p className="text-xs font-semibold text-[#475569] mb-2">{label}</p>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {slots.map((slot) => (
          <button
            key={slot.time}
            type="button"
            disabled={!slot.available}
            title={slot.available ? 'Available slot' : slot.reason === 'Booked' ? 'Already booked for another patient' : 'Slot has passed'}
            onClick={() => onSelect(slot.time)}
            className={`px-2.5 py-2 rounded-xl text-xs font-mono tabular-nums border transition-all duration-150 whitespace-nowrap ${
              selectedTime === slot.time
                ? 'bg-[#2563eb] text-white border-[#2563eb] shadow-md shadow-[#2563eb]/25 -translate-y-0.5'
                : slot.available
                ? 'bg-white text-[#0f172a] border-[#e2e8f0] hover:border-[#2563eb] hover:bg-[#eff6ff] hover:-translate-y-0.5 hover:shadow-sm'
                : 'bg-[#f1f5f9] text-[#64748b] border-[#e2e8f0] line-through cursor-not-allowed'
            }`}
          >
            {formatTime(slot.time)}
          </button>
        ))}
      </div>
    </div>
  );
}

function SummaryRow({ label, value, mono = false }) {
  return (
    <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
      <dt className="text-[#475569]">{label}</dt>
      <dd className={`font-medium text-[#0f172a] sm:text-right ${mono ? 'font-mono tabular-nums' : ''}`}>
        {value}
      </dd>
    </div>
  );
}