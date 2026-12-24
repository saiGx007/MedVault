import React, { useEffect, useState } from 'react';
import api from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Avatar from '../components/Avatar';
import StatusText from '../components/StatusText';
import { extractErrorMessage } from '../utils/format';

export default function Profile() {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const [profile, setProfile] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/api/users/me')
      .then((res) => {
        setProfile(res.data);
        setForm(res.data);
      })
      .catch((err) => toast.error(extractErrorMessage(err, 'Could not load profile.')))
      .finally(() => setLoading(false));
  }, [toast]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/api/users/update-profile', form);
      const updated = await refreshUser();
      if (updated) {
        setProfile(updated);
        setForm(updated);
      }
      setEditing(false);
      toast.success('Profile saved.');
    } catch (err) {
      toast.error(extractErrorMessage(err, 'Could not update profile.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-[#475569]">Loading profile...</p>;

  return (
    <div className="max-w-3xl space-y-6 animate-view">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={profile?.fullName} email={profile?.email} size="xl" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-[#0f172a]">
              {profile?.role === 'DOCTOR' ? `Dr. ${profile?.fullName}` : profile?.fullName}
            </h1>
            <p className="text-xs text-[#475569] mt-0.5">
              {profile?.role} · {profile?.email}
              {profile?.role === 'DOCTOR' && (
                <>
                  {' '}· <StatusText status={profile?.verified ? 'VERIFIED' : 'UNVERIFIED'} />
                </>
              )}
            </p>
          </div>
        </div>

        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="px-4 py-2 bg-white border border-[#e2e8f0] hover:border-[#2563eb] text-sm font-medium text-[#0f172a] rounded-lg whitespace-nowrap shrink-0"
          >
            Edit profile
          </button>
        )}
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#e2e8f0] rounded-xl p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <ProfileField label="Full name" name="fullName" value={form.fullName} editing={editing} onChange={handleChange} />
          <ProfileField label="Email address" name="email" value={profile?.email} editing={false} />
          <ProfileField label="Date of birth" name="dob" type="date" value={form.dob} editing={editing} onChange={handleChange} />
          <div>
            <label className="block text-xs font-medium text-[#475569] mb-1.5">Gender</label>
            {editing ? (
              <select
                name="gender"
                value={form.gender || 'OTHER'}
                onChange={handleChange}
                className="w-full px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm bg-white"
              >
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
                <option value="OTHER">Other</option>
              </select>
            ) : (
              <p className="text-sm font-medium text-[#0f172a]">{profile?.gender || 'Not provided'}</p>
            )}
          </div>
          <ProfileField label="Blood group" name="bloodGroup" value={form.bloodGroup} editing={editing} onChange={handleChange} />
          <ProfileField label="Occupation" name="occupation" value={form.occupation} editing={editing} onChange={handleChange} />
        </div>

        {profile?.role === 'PATIENT' && (
          <div className="pt-5 border-t border-[#eef2f6] grid grid-cols-1 sm:grid-cols-2 gap-5">
            <ProfileField label="Phone" name="phone" value={form.phone} editing={editing} onChange={handleChange} />
            <ProfileField label="Address" name="address" value={form.address} editing={editing} onChange={handleChange} />
          </div>
        )}

        {profile?.role === 'DOCTOR' && (
          <>
            <div className="pt-5 border-t border-[#eef2f6] grid grid-cols-1 sm:grid-cols-2 gap-5">
              <ProfileField label="Specialization" name="specialization" value={form.specialization} editing={editing} onChange={handleChange} />
              <ProfileField label="Designation" name="designation" value={form.designation} editing={editing} onChange={handleChange} />
              <ProfileField label="Hospital / Clinic" name="hospitalName" value={form.hospitalName} editing={editing} onChange={handleChange} />
              <ProfileField label="Medical license no." name="licenseNumber" value={form.licenseNumber} editing={editing} onChange={handleChange} />
              <ProfileField label="Experience (years)" name="experienceYears" type="number" value={form.experienceYears} editing={editing} onChange={handleChange} />
              <ProfileField label="Consultation fee (₹)" name="consultationFees" type="number" value={form.consultationFees} editing={editing} onChange={handleChange} />
            </div>

            <div className="pt-5 border-t border-[#eef2f6] space-y-4">
              <div>
                <h2 className="text-sm font-semibold text-[#0f172a]">Clinic address</h2>
                <p className="text-xs text-[#475569] mt-0.5">
                  Patients searching for nearby doctors will match your clinic using these details.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="sm:col-span-2">
                  <ProfileField
                    label="Street / Building address"
                    name="clinicAddress"
                    value={form.clinicAddress}
                    editing={editing}
                    onChange={handleChange}
                    placeholder="Floor, building name, street"
                  />
                </div>
                <ProfileField label="Area / Locality" name="area" value={form.area} editing={editing} onChange={handleChange} placeholder="e.g. Indiranagar" />
                <ProfileField label="City" name="city" value={form.city} editing={editing} onChange={handleChange} placeholder="e.g. Bengaluru" />
                <ProfileField label="State" name="state" value={form.state} editing={editing} onChange={handleChange} placeholder="e.g. Karnataka" />
                <ProfileField label="Pincode / Postal code" name="pincode" value={form.pincode} editing={editing} onChange={handleChange} placeholder="e.g. 560038" />
              </div>
            </div>
          </>
        )}

        {editing && (
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setForm(profile);
                setEditing(false);
              }}
              className="px-4 py-2 text-sm border border-[#e2e8f0] rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#2563eb] hover:bg-[#1d4ed8] rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save changes'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

function ProfileField({ label, name, value, editing, onChange, type = 'text', placeholder = '' }) {
  return (
    <div>
      <label className="block text-xs font-medium text-[#475569] mb-1.5">{label}</label>
      {editing ? (
        <input
          type={type}
          name={name}
          value={value ?? ''}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full px-3.5 py-2 border border-[#e2e8f0] rounded-lg text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb]"
        />
      ) : (
        <p className="text-sm font-medium text-[#0f172a]">{value || 'Not provided'}</p>
      )}
    </div>
  );
}