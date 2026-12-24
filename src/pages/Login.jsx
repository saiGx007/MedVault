import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, ShieldCheck, Stethoscope, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { extractErrorMessage } from '../utils/format';
import MedVaultLogo from '../components/MedVaultLogo';
import VaultLock3D from '../components/three/VaultLock3D';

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

export default function Login() {
  const {
    authReady,
    isAuthenticated,
    user,
    firebaseUser,
    needsOnboarding,
    signInWithGoogle,
    signInWithEmail,
    completeRegistration,
    logout,
  } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [loadingMode, setLoadingMode] = useState(null); // 'email' | 'google' | 'onboarding' | null
  const [error, setError] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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

  const loading = Boolean(loadingMode);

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

  const handleEmailSignIn = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email address and password.');
      return;
    }
    setLoadingMode('email');
    try {
      const result = await signInWithEmail(email.trim(), password);
      if (!result.needsOnboarding && result.user) {
        toast.success(`Signed in as ${result.user.fullName || result.user.email}`);
        navigate(`/${String(result.user.role).toLowerCase()}/dashboard`);
      }
    } catch (err) {
      const code = String(err?.code || '');
      if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Invalid email or password.');
      } else if (code === 'auth/invalid-email') {
        setError('Please enter a valid email address.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please wait a moment and try again.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Email/Password sign-in is not enabled yet in Firebase Authentication.');
      } else {
        setError(extractErrorMessage(err, 'Could not sign in with email and password.'));
      }
    } finally {
      setLoadingMode(null);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setLoadingMode('google');
    try {
      const result = await signInWithGoogle();
      if (!result.needsOnboarding && result.user) {
        toast.success(`Signed in as ${result.user.fullName || result.user.email}`);
        navigate(`/${String(result.user.role).toLowerCase()}/dashboard`);
      }
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed before completing.');
      } else {
        setError(extractErrorMessage(err, 'Could not sign in with Google.'));
      }
    } finally {
      setLoadingMode(null);
    }
  };

  const handleOnboardingSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoadingMode('onboarding');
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
      toast.success(`Welcome to MedVault, ${nextUser.fullName}`);
      navigate(`/${String(nextUser.role).toLowerCase()}/dashboard`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not complete profile setup.'));
    } finally {
      setLoadingMode(null);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#f4f6fa]">
      {/* Interactive 3D MedVault Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-5 xl:col-span-6 relative overflow-hidden bg-gradient-to-br from-[#0f172a] via-[#172554] to-[#1d4ed8] flex-col justify-between p-12">
        <div
          className="absolute inset-0 opacity-35 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle at 30% 25%, rgba(96, 165, 250, 0.35), transparent 52%), radial-gradient(circle at 75% 75%, rgba(37, 99, 235, 0.38), transparent 55%)',
          }}
        />
        <VaultLock3D className="absolute inset-0 w-full h-full" />
        <div className="relative z-10 pointer-events-none">
          <MedVaultLogo size={34} theme="dark" wordmarkClass="text-xl" />
        </div>
        <div className="relative z-10 text-white pointer-events-none">
          <h2 className="text-3xl xl:text-4xl font-semibold leading-tight max-w-md tracking-tight">
            Quiet clarity for every consultation and record.
          </h2>
          <p className="mt-3 text-sm text-white/80 max-w-md leading-relaxed">
            Book verified specialists with conflict-free slot locks, manage temporary record consent, and download digital prescriptions in one secure workspace.
          </p>
        </div>
      </div>

      {/* Sign In / First-Time Onboarding Column */}
      <div className="lg:col-span-7 xl:col-span-6 flex items-center justify-center px-4 py-8 sm:px-6 sm:py-12 lg:px-14 pb-safe">
        <div className="w-full max-w-md card-surface p-6 sm:p-10 animate-view">
          <div className="mb-7">
            <MedVaultLogo size={32} theme="light" wordmarkClass="text-xl" />
            <h1 className="mt-6 text-3xl font-semibold tracking-tight text-[#0f172a]">
              {needsOnboarding ? 'Complete your profile' : 'Sign in to MedVault'}
            </h1>
            <p className="mt-2 text-sm text-[#475569]">
              {needsOnboarding
                ? `Signed in as ${firebaseUser?.email}. Choose your role to finish setting up your account.`
                : 'Sign in with your doctor login credentials or continue with Google.'}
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
              {/* Doctor / Email & Password Sign-In */}
              <form onSubmit={handleEmailSignIn} className="space-y-3.5">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-medium text-[#0f172a] mb-1">
                    Email address
                  </label>
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="doctor@clinic.com"
                    className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium text-[#0f172a] mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full min-h-[44px] pl-3.5 pr-11 py-2.5 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-[#64748b] hover:text-[#0f172a]"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || !authReady}
                  className="btn-3d w-full min-h-[48px] flex items-center justify-center gap-2 py-3 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl disabled:opacity-60 shadow-sm"
                >
                  <span>{loadingMode === 'email' ? 'Signing in...' : 'Sign in'}</span>
                  {loadingMode !== 'email' && <ArrowRight size={16} />}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-[#e2e8f0]" />
                <span className="px-3 text-xs font-medium text-[#64748b]">or</span>
                <div className="flex-grow border-t border-[#e2e8f0]" />
              </div>

              {/* Existing Google Sign-In */}
              <button
                type="button"
                disabled={loading || !authReady}
                onClick={handleGoogleSignIn}
                className="w-full min-h-[48px] flex items-center justify-center gap-3 py-3 px-4 bg-white hover:bg-[#f8fafc] border border-[#e2e8f0] text-[#0f172a] text-sm font-medium rounded-xl transition-colors disabled:opacity-60"
              >
                <GoogleMark />
                <span>{loadingMode === 'google' ? 'Connecting to Google...' : 'Continue with Google'}</span>
              </button>

              <div className="pt-4 border-t border-[#e2e8f0] space-y-2.5 text-xs text-[#475569]">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck size={15} className="text-[#2563eb] shrink-0 mt-0.5" />
                  <span>Private sign-in with full control over who sees your records.</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <Stethoscope size={15} className="text-[#2563eb] shrink-0 mt-0.5" />
                  <span>Book open consultation times without overlapping appointments.</span>
                </div>
              </div>

              <p className="pt-2 text-sm text-[#475569]">
                New to MedVault?{' '}
                <Link to="/register" className="text-[#2563eb] font-medium hover:underline">
                  Create an account
                </Link>
              </p>
            </div>
          ) : (
            <form onSubmit={handleOnboardingSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2.5">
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <InputField label="Full name" name="fullName" value={form.fullName} onChange={handleChange} required placeholder="Your full name" />
                <div>
                  <label htmlFor="onb-gender" className="block text-xs font-medium text-[#0f172a] mb-1">
                    Gender
                  </label>
                  <select
                    id="onb-gender"
                    name="gender"
                    value={form.gender}
                    onChange={handleChange}
                    className="w-full px-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm text-[#0f172a] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
                  >
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              {role === 'PATIENT' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <InputField label="Date of birth" name="dob" type="date" value={form.dob} onChange={handleChange} />
                  <InputField label="Blood group" name="bloodGroup" value={form.bloodGroup} onChange={handleChange} placeholder="e.g. O+" />
                  <InputField label="Phone" name="phone" value={form.phone} onChange={handleChange} placeholder="+91 ..." />
                  <InputField label="Occupation" name="occupation" value={form.occupation} onChange={handleChange} placeholder="Optional" />
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <InputField label="Specialization" name="specialization" value={form.specialization} onChange={handleChange} required placeholder="Cardiology" />
                    <InputField label="Hospital / Clinic" name="hospitalName" value={form.hospitalName} onChange={handleChange} required placeholder="Clinic name" />
                    <InputField label="License number" name="licenseNumber" value={form.licenseNumber} onChange={handleChange} required placeholder="MCI-12345" />
                    <InputField label="Consultation fee (₹)" name="consultationFees" type="number" value={form.consultationFees} onChange={handleChange} required placeholder="800" />
                    <InputField label="Experience (yrs)" name="experienceYears" type="number" value={form.experienceYears} onChange={handleChange} placeholder="5" />
                    <InputField label="Designation" name="designation" value={form.designation} onChange={handleChange} placeholder="Consultant" />
                  </div>
                  <div className="pt-3 border-t border-[#e2e8f0] space-y-3">
                    <p className="text-xs font-medium text-[#475569]">
                      Clinic address (helps nearby patients find you)
                    </p>
                    <InputField label="Street / Building address" name="clinicAddress" value={form.clinicAddress} onChange={handleChange} placeholder="Building name, street" />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <InputField label="Area / Locality" name="area" value={form.area} onChange={handleChange} placeholder="Area or locality" />
                      <InputField label="City" name="city" value={form.city} onChange={handleChange} placeholder="City" />
                      <InputField label="State" name="state" value={form.state} onChange={handleChange} placeholder="State" />
                      <InputField label="Pincode" name="pincode" value={form.pincode} onChange={handleChange} placeholder="Postal code" />
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="btn-3d w-full min-h-[48px] flex items-center justify-center gap-2 py-2.5 px-4 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl disabled:opacity-60"
              >
                <span>{loadingMode === 'onboarding' ? 'Saving profile...' : 'Enter MedVault'}</span>
                {loadingMode !== 'onboarding' && <ArrowRight size={16} />}
              </button>

              <button
                type="button"
                onClick={logout}
                className="w-full py-2 text-xs font-medium text-[#475569] hover:text-[#0f172a]"
              >
                Use a different account
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function InputField({ label, name, type = 'text', value, onChange, required = false, placeholder = '' }) {
  return (
    <div>
      <label htmlFor={`onb-${name}`} className="block text-xs font-medium text-[#0f172a] mb-1">
        {label}
      </label>
      <input
        id={`onb-${name}`}
        name={name}
        type={type}
        required={required}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full px-3 py-2 bg-white border border-[#e2e8f0] rounded-lg text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
      />
    </div>
  );
}