import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import api from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import StatusText from '../components/StatusText';
import SkeletonRows from '../components/SkeletonRows';
import { extractErrorMessage } from '../utils/format';

const EMPTY_DOCTOR_FORM = {
  email: '',
  password: '',
  fullName: '',
  gender: 'FEMALE',
  phone: '',
  specialization: '',
  designation: 'Consultant',
  hospitalName: '',
  licenseNumber: '',
  experienceYears: '',
  consultationFees: '800',
  clinicAddress: '',
  area: '',
  city: '',
  state: '',
  pincode: '',
  verified: true,
};

function generateTempPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$';
  const buf = new Uint32Array(12);
  window.crypto.getRandomValues(buf);
  return Array.from(buf, (n) => chars[n % chars.length]).join('');
}

export default function AdminUsers() {
  const { user: currentAdmin, refreshUnread } = useAuth();
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  const [addOpen, setAddOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [doctorForm, setDoctorForm] = useState(EMPTY_DOCTOR_FORM);
  const [formError, setFormError] = useState('');
  const [createdCreds, setCreatedCreds] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/admin/users');
      setUsers(res.data || []);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not load users.'));
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchText =
        !q ||
        u.fullName?.toLowerCase().includes(q) ||
        u.email?.toLowerCase().includes(q) ||
        u.specialization?.toLowerCase().includes(q) ||
        u.licenseNumber?.toLowerCase().includes(q);
      return matchRole && matchText;
    });
  }, [users, roleFilter, search]);

  const toggleActive = async (target) => {
    setBusyId(`u-${target.id}`);
    try {
      await api.put(`/api/admin/users/${target.id}/status`, { active: !target.active });
      toast.success(target.active ? `${target.fullName} deactivated.` : `${target.fullName} reactivated.`);
      load();
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update account status.'));
    } finally {
      setBusyId(null);
    }
  };

  const toggleVerify = async (target) => {
    if (!target.doctorId) return;
    setBusyId(`d-${target.doctorId}`);
    try {
      await api.put(`/api/admin/doctors/${target.doctorId}/verify`, { verified: !target.verified });
      toast.success(!target.verified ? `Dr. ${target.fullName} verified.` : 'Doctor verification revoked.');
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update verification.'));
    } finally {
      setBusyId(null);
    }
  };

  const openAddModal = () => {
    setDoctorForm({ ...EMPTY_DOCTOR_FORM, password: generateTempPassword() });
    setFormError('');
    setCreatedCreds(null);
    setShowPassword(true);
    setAddOpen(true);
  };

  const closeAddModal = useCallback(() => {
    setAddOpen(false);
    setCreatedCreds(null);
    setFormError('');
  }, []);

  useEffect(() => {
    if (!addOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeAddModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [addOpen, closeAddModal]);

  const handleDoctorChange = (e) => {
    const { name, value, type, checked } = e.target;
    setDoctorForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleCreateDoctor = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!doctorForm.email.trim() || !doctorForm.password || doctorForm.password.length < 6) {
      setFormError('Please provide a valid email and a password of at least 6 characters.');
      return;
    }
    if (!doctorForm.fullName.trim() || !doctorForm.specialization.trim()) {
      setFormError('Doctor name and specialization are required.');
      return;
    }
    setCreating(true);
    try {
      const payload = {
        ...doctorForm,
        email: doctorForm.email.trim().toLowerCase(),
        fullName: doctorForm.fullName.trim(),
        specialization: doctorForm.specialization.trim(),
        hospitalName: doctorForm.hospitalName.trim(),
        designation: doctorForm.designation.trim(),
        licenseNumber: doctorForm.licenseNumber.trim(),
        clinicAddress: doctorForm.clinicAddress.trim(),
        area: doctorForm.area.trim(),
        city: doctorForm.city.trim(),
        state: doctorForm.state.trim(),
        pincode: doctorForm.pincode.trim(),
        experienceYears: Number(doctorForm.experienceYears || 0),
        consultationFees: Number(doctorForm.consultationFees || 800),
      };
      await api.post('/api/admin/doctors', payload);
      setCreatedCreds({
        fullName: payload.fullName,
        email: payload.email,
        password: doctorForm.password,
      });
      toast.success(`Dr. ${payload.fullName} added and ready to sign in.`);
      await Promise.all([load(), refreshUnread()]);
    } catch (err) {
      setFormError(extractErrorMessage(err, 'Could not create doctor account.'));
    } finally {
      setCreating(false);
    }
  };

  const copyValue = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied.`);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}.`);
    }
  };

  return (
    <div className="space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">Users & licensing</h1>
          <p className="text-sm text-[#475569] mt-1">
            Create doctor login accounts, manage status, and verify medical licenses.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
          <div className="relative w-full sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#475569]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, license..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm"
            />
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="btn-3d inline-flex items-center justify-center gap-2 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
          >
            <UserPlus size={15} />
            <span>Add doctor</span>
          </button>
        </div>
      </div>

      <div className="inline-flex p-1 bg-[#eef2f6] rounded-lg">
        {['ALL', 'PATIENT', 'DOCTOR', 'ADMIN'].map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRoleFilter(r)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
              roleFilter === r ? 'bg-white text-[#0f172a] shadow-sm' : 'text-[#475569]'
            }`}
          >
            {r === 'ALL' ? 'All' : r.charAt(0) + r.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonRows rows={5} />
      ) : (
        <div className="bg-white border border-[#e2e8f0] rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#eef2f6] text-xs font-medium text-[#475569]">
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Credential / Info</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eef2f6]">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-[#f4f6fa]/60 transition-colors">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={u.fullName} email={u.email} size="sm" />
                      <div>
                        <p className="font-medium text-[#0f172a] whitespace-nowrap">
                          {u.role === 'DOCTOR' ? `Dr. ${u.fullName}` : u.fullName}
                        </p>
                        <p className="text-xs text-[#475569]">{u.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#475569]">
                    {u.role.charAt(0) + u.role.slice(1).toLowerCase()}
                  </td>
                  <td className="px-5 py-3.5 text-xs text-[#475569]">
                    {u.role === 'DOCTOR' ? (
                      <span>
                        {u.specialization} · <span className="font-mono">{u.licenseNumber}</span> ·{' '}
                        <StatusText status={u.verified ? 'VERIFIED' : 'UNVERIFIED'} />
                      </span>
                    ) : (
                      <span>{u.phone || '—'}</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5">
                    <StatusText status={u.active ? 'ACTIVE' : 'INACTIVE'} />
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                    {u.role === 'DOCTOR' && u.doctorId && (
                      <button
                        type="button"
                        disabled={busyId === `d-${u.doctorId}`}
                        onClick={() => toggleVerify(u)}
                        className="text-xs font-medium text-[#2563eb] hover:underline"
                      >
                        {u.verified ? 'Revoke license' : 'Verify license'}
                      </button>
                    )}
                    {u.id !== currentAdmin?.id && (
                      <button
                        type="button"
                        disabled={busyId === `u-${u.id}`}
                        onClick={() => toggleActive(u)}
                        className={`text-xs font-medium hover:underline ${
                          u.active ? 'text-[#b42318]' : 'text-[#157347]'
                        }`}
                      >
                        {u.active ? 'Deactivate' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Doctor Modal */}
      {addOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 sm:p-6 bg-[#0f172a]/50 backdrop-blur-[2px]"
            onClick={(e) => {
              if (e.target === e.currentTarget) closeAddModal();
            }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="add-doctor-modal-title"
              className="w-full max-w-2xl max-h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-3rem)] flex flex-col bg-white border border-[#e2e8f0] rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="shrink-0 flex items-start justify-between gap-4 px-6 py-4 border-b border-[#eef2f6] bg-white">
                <div>
                  <h2 id="add-doctor-modal-title" className="text-xl font-semibold text-[#0f172a]">
                    {createdCreds ? 'Doctor account created' : 'Add doctor account'}
                  </h2>
                  <p className="text-xs text-[#475569] mt-0.5">
                    {createdCreds
                      ? 'Share these sign-in credentials now — the password is not saved anywhere.'
                      : 'Creates an email/password login and lists the doctor in the booking directory.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeAddModal}
                  className="p-1.5 rounded-lg text-[#475569] hover:text-[#0f172a] hover:bg-[#f1f5f9] transition-colors shrink-0"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              {createdCreds ? (
                <>
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-5 space-y-5">
                    <div className="flex items-center gap-2.5 text-sm font-medium text-[#157347] bg-[#ecfdf3] border border-[#abefc6] rounded-lg px-4 py-3">
                      <CheckCircle2 size={18} className="shrink-0" />
                      <span>Dr. {createdCreds.fullName} can now sign in on the login page.</span>
                    </div>

                    <div className="space-y-3 bg-[#f4f6fa] border border-[#e2e8f0] rounded-xl p-4 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <span className="block text-xs text-[#64748b]">Login email</span>
                          <span className="font-mono text-[#0f172a] break-all">{createdCreds.email}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue(createdCreds.email, 'Email')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#e2e8f0] rounded-lg text-xs font-medium text-[#0f172a] hover:bg-[#f8fafc] shrink-0"
                        >
                          <Copy size={13} />
                          Copy
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#e2e8f0]">
                        <div className="min-w-0">
                          <span className="block text-xs text-[#64748b]">Password</span>
                          <span className="font-mono text-[#0f172a] break-all">{createdCreds.password}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyValue(createdCreds.password, 'Password')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#e2e8f0] rounded-lg text-xs font-medium text-[#0f172a] hover:bg-[#f8fafc] shrink-0"
                        >
                          <Copy size={13} />
                          Copy
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col sm:flex-row justify-end gap-2.5 px-6 py-4 border-t border-[#eef2f6] bg-[#f8fafc]">
                    <button
                      type="button"
                      onClick={openAddModal}
                      className="px-4 py-2 text-sm font-medium border border-[#e2e8f0] bg-white rounded-lg text-[#0f172a] hover:bg-[#f1f5f9]"
                    >
                      Add another doctor
                    </button>
                    <button
                      type="button"
                      onClick={closeAddModal}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg"
                    >
                      Done
                    </button>
                  </div>
                </>
              ) : (
                <form onSubmit={handleCreateDoctor} className="flex flex-col flex-1 min-h-0">
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-6 py-5 space-y-5">
                    {formError && (
                      <div
                        role="alert"
                        className="text-sm text-[#b42318] bg-[#fef3f2] border border-[#fecdca] rounded-lg px-4 py-3"
                      >
                        {formError}
                      </div>
                    )}

                    <div className="space-y-3">
                      <h3 className="text-xs font-semibold text-[#475569]">Sign-in credentials</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label htmlFor="doc-email" className="block text-xs font-medium text-[#0f172a] mb-1">
                            Email address *
                          </label>
                          <input
                            id="doc-email"
                            name="email"
                            type="email"
                            required
                            value={doctorForm.email}
                            onChange={handleDoctorChange}
                            placeholder="you+cardio@gmail.com"
                            className="w-full px-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm"
                          />
                        </div>
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label htmlFor="doc-password" className="text-xs font-medium text-[#0f172a]">
                              Password *
                            </label>
                            <button
                              type="button"
                              onClick={() =>
                                setDoctorForm((prev) => ({ ...prev, password: generateTempPassword() }))
                              }
                              className="text-xs font-medium text-[#2563eb] hover:underline"
                            >
                              Generate
                            </button>
                          </div>
                          <div className="relative">
                            <input
                              id="doc-password"
                              name="password"
                              type={showPassword ? 'text' : 'password'}
                              required
                              minLength={6}
                              value={doctorForm.password}
                              onChange={handleDoctorChange}
                              placeholder="Min 6 characters"
                              className="w-full pl-3 pr-10 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm font-mono"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((p) => !p)}
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#64748b] hover:text-[#0f172a]"
                            >
                              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-[#eef2f6]">
                      <h3 className="text-xs font-semibold text-[#475569]">Doctor profile</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <ModalField label="Full name *" name="fullName" value={doctorForm.fullName} onChange={handleDoctorChange} required placeholder="Priya Sharma" />
                        <ModalField label="Specialization *" name="specialization" value={doctorForm.specialization} onChange={handleDoctorChange} required placeholder="Cardiology" />
                        <ModalField label="Hospital / Clinic *" name="hospitalName" value={doctorForm.hospitalName} onChange={handleDoctorChange} required placeholder="City Heart Clinic" />
                        <ModalField label="License number" name="licenseNumber" value={doctorForm.licenseNumber} onChange={handleDoctorChange} placeholder="MCI-45291" />
                        <ModalField label="Consultation fee (₹)" name="consultationFees" type="number" value={doctorForm.consultationFees} onChange={handleDoctorChange} placeholder="800" />
                        <ModalField label="Experience (yrs)" name="experienceYears" type="number" value={doctorForm.experienceYears} onChange={handleDoctorChange} placeholder="10" />
                        <ModalField label="Designation" name="designation" value={doctorForm.designation} onChange={handleDoctorChange} placeholder="Senior Consultant" />
                        <div>
                          <label htmlFor="doc-gender" className="block text-xs font-medium text-[#0f172a] mb-1">
                            Gender
                          </label>
                          <select
                            id="doc-gender"
                            name="gender"
                            value={doctorForm.gender}
                            onChange={handleDoctorChange}
                            className="w-full px-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm"
                          >
                            <option value="FEMALE">Female</option>
                            <option value="MALE">Male</option>
                            <option value="OTHER">Other</option>
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-[#eef2f6]">
                      <h3 className="text-xs font-semibold text-[#475569]">
                        Clinic address (optional — helps nearby patients find this doctor)
                      </h3>
                      <ModalField label="Street / Building" name="clinicAddress" value={doctorForm.clinicAddress} onChange={handleDoctorChange} placeholder="Building name, street" />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <ModalField label="Area / Locality" name="area" value={doctorForm.area} onChange={handleDoctorChange} placeholder="Indiranagar" />
                        <ModalField label="City" name="city" value={doctorForm.city} onChange={handleDoctorChange} placeholder="Bengaluru" />
                        <ModalField label="State" name="state" value={doctorForm.state} onChange={handleDoctorChange} placeholder="Karnataka" />
                        <ModalField label="Pincode" name="pincode" value={doctorForm.pincode} onChange={handleDoctorChange} placeholder="560038" />
                      </div>
                    </div>

                    <label className="flex items-center gap-2.5 text-sm text-[#0f172a] pt-1 cursor-pointer">
                      <input
                        type="checkbox"
                        name="verified"
                        checked={doctorForm.verified}
                        onChange={handleDoctorChange}
                        className="h-4 w-4 rounded border-[#cbd5e1] text-[#2563eb] focus:ring-[#2563eb]"
                      />
                      <span>Mark license verified immediately</span>
                    </label>
                  </div>

                  <div className="shrink-0 flex justify-end gap-3 px-6 py-4 border-t border-[#eef2f6] bg-[#f8fafc]">
                    <button
                      type="button"
                      onClick={closeAddModal}
                      className="px-4 py-2 text-sm border border-[#e2e8f0] bg-white rounded-lg text-[#0f172a] hover:bg-[#f1f5f9]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={creating}
                      className="px-4 py-2 text-sm font-medium text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg disabled:opacity-60"
                    >
                      {creating ? 'Creating doctor...' : 'Create doctor account'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

function ModalField({ label, name, type = 'text', value, onChange, required = false, placeholder = '' }) {
  return (
    <div>
      <label htmlFor={`doc-${name}`} className="block text-xs font-medium text-[#0f172a] mb-1">
        {label}
      </label>
      <input
        id={`doc-${name}`}
        name={name}
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full px-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm"
      />
    </div>
  );
}
