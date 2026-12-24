import React, { useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import { useToast } from '../context/ToastContext';
import { DAY_LABELS, extractErrorMessage } from '../utils/format';

export default function DoctorSchedule() {
  const toast = useToast();
  const [form, setForm] = useState({
    workingDays: [1, 2, 3, 4, 5],
    startTime: '09:00',
    endTime: '17:00',
    slotMinutes: 30,
    acceptingBookings: true,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/api/doctor/availability')
      .then((res) => setForm(res.data))
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load availability.')))
      .finally(() => setLoading(false));
  }, [toast]);

  const toggleDay = (dayIdx) => {
    setForm((prev) => ({
      ...prev,
      workingDays: prev.workingDays.includes(dayIdx)
        ? prev.workingDays.filter((d) => d !== dayIdx)
        : [...prev.workingDays, dayIdx].sort((a, b) => a - b),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put('/api/doctor/availability', form);
      setForm(res.data);
      toast.success('Availability schedule updated.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update schedule.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-[#475569]">Loading schedule...</p>;

  return (
    <div className="max-w-2xl space-y-6 animate-view">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Availability</h1>
        <p className="text-sm text-[#475569] mt-1">
          Configure working days and consultation slots shown to patients during booking.
        </p>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#e2e8f0] rounded-xl p-6 space-y-6">
        <div className="flex items-center justify-between pb-5 border-b border-[#eef2f6]">
          <div>
            <p className="text-sm font-semibold text-[#0f172a]">Accepting new bookings</p>
            <p className="text-xs text-[#475569] mt-0.5">Pause temporarily when you are on leave.</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={form.acceptingBookings}
            onClick={() => setForm({ ...form, acceptingBookings: !form.acceptingBookings })}
            className={`w-11 h-6 rounded-full transition-colors p-0.5 ${
              form.acceptingBookings ? 'bg-[#2563eb]' : 'bg-[#cbd5e1]'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white shadow transition-transform ${
                form.acceptingBookings ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div>
          <p className="text-sm font-medium text-[#0f172a] mb-2.5">Working days</p>
          <div className="flex flex-wrap gap-2">
            {DAY_LABELS.map((label, idx) => {
              const active = form.workingDays.includes(idx);
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => toggleDay(idx)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    active
                      ? 'bg-[#2563eb] text-white border-[#2563eb]'
                      : 'bg-white text-[#475569] border-[#e2e8f0] hover:border-[#2563eb]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">Start time</label>
            <input
              type="time"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
              className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">End time</label>
            <input
              type="time"
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
              className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">Slot duration</label>
            <select
              value={form.slotMinutes}
              onChange={(e) => setForm({ ...form, slotMinutes: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#e2e8f0] rounded-lg text-sm bg-white"
            >
              <option value={15}>15 minutes</option>
              <option value={30}>30 minutes</option>
              <option value={45}>45 minutes</option>
              <option value={60}>60 minutes</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save schedule'}
          </button>
        </div>
      </form>
    </div>
  );
}
