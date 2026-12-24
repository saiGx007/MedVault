import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Stethoscope, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../utils/format';
import MedVaultLogo from '../components/MedVaultLogo';

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

export default function Register() {
  const {
    authReady,
    isAuthenticated,
    user,
    firebaseUser,
    needsOnboarding,
    signInWithGoogle,
    completeRegistration,
    logout,
  } = useAuth();
  const [role, setRole] = useState('PATIENT');
  const [form, setForm] = useState({
    fullName: '',
    gender: 'FEMALE',
    dob: '',
    bloodGroup: '',
    phone: '',
    occupation: '',
    specialization: '',
    designation: '',
    hospitalName: '',
    clinicAddress: '',
    area: '',
    city: '',
    state: '',
    pincode: '',
    licenseNumber: '',
    experienceYears: '',
    consultationFees: '800',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();
  const toast = useToast();

  useEffect(() => {
    if (authReady && isAuthenticated && user) {
      navigate(`/${String(user.role).toLowerCase()}/dashboard`, { replace: true });
    }
  }, [authReady, isAuthenticated, user, navigate]);

  useEffect(() => {
    if (firebaseUser?.displayName && !form.fullName) {
      setForm((prev) => ({ ...prev, fullName: firebaseUser.displayName }));
    }
  }, [firebaseUser, form.fullName]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleGoogleConnect = async () => {
    setError('');
    setLoading(true);
    try {
      const result = await signInWithGoogle();
      if (!result.needsOnboarding && result.user) {
        toast.success(`Signed in as ${result.user.fullName}`);
        navigate(`/${String(result.user.role).toLowerCase()}/dashboard`);
      }
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not connect Google account.'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        role,
        fullName: form.fullName.trim() || firebaseUser?.displayName || 'User',
        gender: form.gender,
        phone: form.phone.trim(),
      };
      if (role === 'PATIENT') {
        if (form.dob) payload.dob = form.dob;
        if (form.bloodGroup) payload.bloodGroup = form.bloodGroup.trim();
        if (form.occupation) payload.occupation = form.occupation.trim();
      } else {
        payload.specialization = form.specialization.trim();
        payload.designation = form.designation.trim();
        payload.hospitalName = form.hospitalName.trim();
        payload.clinicAddress = form.clinicAddress.trim();
        payload.area = form.area.trim();
        payload.city = form.city.trim();
        payload.state = form.state.trim();
        payload.pincode = form.pincode.trim();
        payload.licenseNumber = form.licenseNumber.trim();
        payload.experienceYears = Number(form.experienceYears || 0);
        payload.consultationFees = Number(form.consultationFees || 800);
      }

      const nextUser = await completeRegistration(payload);
      toast.success('Account created successfully.');
      navigate(`/${String(nextUser.role).toLowerCase()}/dashboard`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not create account.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f4f6fa]">
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#1d4ed8] flex-col justify-between p-12">
        <div
          className="absolute inset-0 opacity-35 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 28% 25%, rgba(96, 165, 250, 0.35), transparent 52%), radial-gradient(circle at 75% 78%, rgba(37, 99, 235, 0.38), transparent 55%)',
          }}
        />
        <div className="relative z-10 pointer-events-none">
          <MedVaultLogo size={34} theme="dark" wordmarkClass="text-xl" />
        </div>
        <div className="relative z-10 text-white pointer-events-none">
          <h2 className="text-3xl font-semibold leading-tight max-w-sm">
            Built for patients and verified clinicians.
          </h2>
          <p className="mt-3 text-sm text-white/80 max-w-sm leading-relaxed">
            New doctor profiles are reviewed before displaying a verified badge in specialist search.
          </p>
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center px-4 py-8 sm:px-6 sm:py-10 lg:px-14 pb-safe">
        <div className="w-full max-w-lg card-surface p-6 sm:p-10 animate-view">
          <div className="mb-7">
            <MedVaultLogo size={30} theme="light" wordmarkClass="text-xl" />
            <h1 className="mt-5 text-3xl font-semibold tracking-tight text-[#0f172a]">
              Create your account
            </h1>
            <p className="mt-2 text-sm text-[#475569]">
              {needsOnboarding
                ? `Connected as ${firebaseUser?.email}. Choose your role and complete your profile.`
                : 'Step 1: Verify your identity with Google. Step 2: Select Patient or Doctor.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 text-sm text-[#b42318] bg-[#fef3f2] border border-[#fecdca] rounded-lg px-4 py-3"
            >
              {error}
            </div>
          )}

          {!needsOnboarding ? (
            <div className="space-y-5">
              <button
                type="button"
                disabled={loading || !authReady}
                onClick={handleGoogleConnect}
                className="btn-3d w-full min-h-[48px] flex items-center justify-center gap-3 py-3 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl disabled:opacity-60"
              >
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-white">
                  <GoogleMark />
                </span>
                <span>{loading ? 'Connecting Google account...' : 'Sign up with Google'}</span>
                {!loading && <ArrowRight size={16} />}
              </button>
              <p className="text-sm text-[#475569]">
                Already have an account?{' '}
                <Link to="/login" className="text-[#2563eb] font-medium hover:underline">
                  Sign in
                </Link>
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5 mb-2">
                {[
                  { id: 'PATIENT', label: 'Patient', icon: User },
                  { id: 'DOCTOR', label: 'Doctor', icon: Stethoscope },
                ].map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRole(id)}
                    className={`min-h-[44px] flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-medium transition-colors ${
                      role === id
                        ? 'bg-[#eff6ff] border-[#2563eb] text-[#1d4ed8]'
                        : 'bg-white border-[#e2e8f0] text-[#475569] hover:text-[#0f172a]'
                    }`}
                  >
                    <Icon size={15} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full name" name="fullName" value={form.fullName} onChange={handleChange} required placeholder="Dr. or Patient name" />
                <div>
                  <label htmlFor="reg-gender" className="block text-sm font-medium text-[#0f172a] mb-1.5">
                    Gender
                  </label>
                  <select
                    id="reg-gender"
                    name="gender"
                    value={form.gender}
                    onChange={handleChange}
                    className="w-full px-3.5 py-2.5 bg-white border border-[#e2e8f0] rounded-lg text-sm text-[#0f172a] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                  >
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              {role === 'PATIENT' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label="Date of birth" name="dob" type="date" value={form.dob} onChange={handleChange} />
                  <Field label="Blood group" name="bloodGroup" value={form.bloodGroup} onChange={handleChange} placeholder="e.g. O+, A-" />
                  <Field label="Phone number" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 ..." />
                  <Field label="Occupation" name="occupation" value={form.occupation} onChange={handleChange} placeholder="Optional" />
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Specialization" name="specialization" value={form.specialization} onChange={handleChange} required placeholder="e.g. Cardiology" />
                    <Field label="Designation" name="designation" value={form.designation} onChange={handleChange} placeholder="e.g. Senior Consultant" />
                    <Field label="Hospital / Clinic" name="hospitalName" value={form.hospitalName} onChange={handleChange} required placeholder="Clinic name" />
                    <Field label="Medical license no." name="licenseNumber" value={form.licenseNumber} onChange={handleChange} required placeholder="e.g. MCI-12345" />
                    <Field label="Experience (years)" name="experienceYears" type="number" value={form.experienceYears} onChange={handleChange} placeholder="0" />
                    <Field label="Consultation fee (₹)" name="consultationFees" type="number" value={form.consultationFees} onChange={handleChange} required placeholder="800" />
                  </div>
                  <div className="pt-3 border-t border-[#e2e8f0] space-y-3.5">
                    <p className="text-xs font-medium text-[#475569]">
                      Clinic address (helps nearby patients find you)
                    </p>
                    <Field label="Street / Building address" name="clinicAddress" value={form.clinicAddress} onChange={handleChange} placeholder="Building name, street" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="Area / Locality" name="area" value={form.area} onChange={handleChange} placeholder="Area or locality" />
                      <Field label="City" name="city" value={form.city} onChange={handleChange} placeholder="City" />
                      <Field label="State" name="state" value={form.state} onChange={handleChange} placeholder="State" />
                      <Field label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} placeholder="Postal code" />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-3d w-full min-h-[48px] mt-2 flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-lg disabled:opacity-60"
              >
                <span>{loading ? 'Creating account...' : 'Create account'}</span>
                {!loading && <ArrowRight size={16} />}
              </button>

              <button
                type="button"
                onClick={logout}
                className="w-full py-1.5 text-xs font-medium text-[#475569] hover:text-[#0f172a]"
              >
                Use a different Google account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, name, type = 'text', value, onChange, required = false, placeholder = '' }) {
  const id = `reg-${name}`;
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-[#0f172a] mb-1.5">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full px-3.5 py-2.5 bg-white border border-[#e2e8f0] rounded-lg text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15 transition-colors"
      />
    </div>
  );
}