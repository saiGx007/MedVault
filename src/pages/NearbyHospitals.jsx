import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  Building2,
  ExternalLink,
  MapPin,
  Search,
  Star,
  Stethoscope,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import api from '../api/axiosConfig';
import { useLocationPreference } from '../context/LocationContext';
import { useNearbyHospitals } from '../hooks/useNearbyHospitals';
import SkeletonRows from '../components/SkeletonRows';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const RADIUS_OPTIONS = [
  { value: 3000, label: '3 km' },
  { value: 5000, label: '5 km' },
  { value: 10000, label: '10 km' },
  { value: 25000, label: '25 km' },
];

function normalizeHospitalName(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function countMatchingDoctors(hospitalName, doctors) {
  const target = normalizeHospitalName(hospitalName);
  if (!target || doctors.length === 0) return 0;
  const firstTokens = target.split(' ').slice(0, 2).join(' ');
  return doctors.filter((d) => {
    const docHosp = normalizeHospitalName(d.hospitalName);
    if (!docHosp) return false;
    return (
      docHosp.includes(target) ||
      target.includes(docHosp) ||
      (firstTokens.length >= 4 && docHosp.includes(firstTokens))
    );
  }).length;
}

function NearbyHospitalsInner({ doctors }) {
  const navigate = useNavigate();
  const { selectedLocation, openPicker } = useLocationPreference();
  const [searchQuery, setSearchQuery] = useState('');
  const [radiusMeters, setRadiusMeters] = useState(10000);

  const { hospitals, isLoading, error, retry } = useNearbyHospitals({
    location: selectedLocation,
    searchQuery,
    radiusMeters,
  });

  // Also show registered MedVault hospital groups matching the user's query
  const registeredHospitals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map = new Map();
    for (const d of doctors) {
      const name = String(d.hospitalName || '').trim();
      if (!name) continue;
      if (q && !name.toLowerCase().includes(q) && !String(d.city || '').toLowerCase().includes(q)) {
        continue;
      }
      const key = normalizeHospitalName(name);
      if (!map.has(key)) {
        map.set(key, {
          name,
          area: d.area || '',
          city: d.city || '',
          count: 0,
        });
      }
      map.get(key).count += 1;
    }
    return Array.from(map.values());
  }, [doctors, searchQuery]);

  const handleFindDoctors = (hospitalName) => {
    navigate(`/patient/book?hospital=${encodeURIComponent(hospitalName)}`);
  };

  return (
    <div className="max-w-4xl space-y-6 animate-view">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-[#0f172a]">
          Nearby hospitals
        </h1>
        <p className="text-sm text-[#475569] mt-1">
          Discover hospitals near your selected location, search by hospital name, and check available doctors.
        </p>
      </div>

      {/* Location + Search Bar */}
      <div className="card-surface p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#f1f5f9]">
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
                Searching hospitals near
              </span>
              <span className="block text-sm font-semibold text-[#0f172a] group-hover:text-[#2563eb] transition-colors truncate">
                {selectedLocation ? selectedLocation.label : 'No location selected yet'}
              </span>
            </span>
          </button>

          <button
            type="button"
            onClick={openPicker}
            className="min-h-[44px] px-4 py-2 border border-[#e2e8f0] hover:border-[#2563eb] bg-white text-xs font-semibold text-[#2563eb] rounded-xl whitespace-nowrap shrink-0"
          >
            {selectedLocation ? 'Change location' : 'Set location'}
          </button>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#475569]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search hospital name (e.g. Apollo, City Hospital)"
              className="w-full min-h-[44px] pl-10 pr-3.5 py-2 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#f1f5f9] rounded-xl overflow-x-auto no-scrollbar shrink-0">
            {RADIUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setRadiusMeters(opt.value)}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  radiusMeters === opt.value
                    ? 'bg-white text-[#0f172a] shadow-sm'
                    : 'text-[#475569] hover:text-[#0f172a]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Registered MedVault Hospitals (if any doctors have added their clinic) */}
      {registeredHospitals.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[#0f172a]">
            Hospitals with doctors on MedVault
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {registeredHospitals.map((h) => (
              <button
                key={h.name}
                type="button"
                onClick={() => handleFindDoctors(h.name)}
                className="card-surface p-4 text-left hover:border-[#2563eb] transition-colors flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0f172a] truncate">{h.name}</p>
                  <p className="text-xs text-[#475569] mt-0.5 truncate">
                    {[h.area, h.city].filter(Boolean).join(', ') || 'Registered clinic'} ·{' '}
                    {h.count} {h.count === 1 ? 'doctor' : 'doctors'}
                  </p>
                </div>
                <ArrowRight size={15} className="text-[#2563eb] shrink-0" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Real Nearby Hospitals from Google Places (New) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#0f172a]">
            {searchQuery.trim().length >= 2
              ? `Results for "${searchQuery.trim()}"`
              : 'Hospitals near you'}
          </h2>
          {hospitals.length > 0 && (
            <span className="text-xs text-[#64748b] font-mono tabular-nums">
              {hospitals.length} found
            </span>
          )}
        </div>

        {!selectedLocation && searchQuery.trim().length < 2 ? (
          <div className="card-surface px-6 py-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-[#eff6ff] text-[#2563eb] flex items-center justify-center mx-auto">
              <Building2 size={20} />
            </div>
            <p className="text-sm font-semibold text-[#0f172a]">
              Set your location to discover nearby hospitals
            </p>
            <p className="text-xs text-[#475569] max-w-sm mx-auto">
              Choose your current area or search a hospital name above to see hospitals around you.
            </p>
            <button
              type="button"
              onClick={openPicker}
              className="min-h-[44px] px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-xl"
            >
              Set location
            </button>
          </div>
        ) : error ? (
          <div className="card-surface px-6 py-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#b42318]">{error}</p>
            <button
              type="button"
              onClick={retry}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 border border-[#e2e8f0] bg-white hover:border-[#2563eb] text-xs font-semibold text-[#0f172a] rounded-xl"
            >
              <RefreshCw size={14} />
              <span>Try again</span>
            </button>
          </div>
        ) : isLoading ? (
          <SkeletonRows rows={4} />
        ) : hospitals.length === 0 ? (
          <div className="card-surface px-6 py-12 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-[#eff6ff] text-[#2563eb] flex items-center justify-center mx-auto">
              <Building2 size={20} />
            </div>
            <p className="text-sm font-semibold text-[#0f172a]">
              No hospitals found for this search
            </p>
            <p className="text-xs text-[#475569] max-w-sm mx-auto">
              Try expanding your search radius or changing your selected location.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {hospitals.map((hospital) => {
              const docCount = countMatchingDoctors(hospital.name, doctors);
              return (
                <article
                  key={hospital.id}
                  className="card-surface p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#bfdbfe] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
                      <Building2 size={18} />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-base font-semibold text-[#0f172a] leading-snug">
                        {hospital.name}
                      </h3>
                      {hospital.address && (
                        <p className="text-xs text-[#475569] leading-relaxed">
                          {hospital.address}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#475569] pt-0.5">
                        {hospital.distanceKm !== null && (
                          <span className="font-mono tabular-nums font-medium text-[#1d4ed8]">
                            {hospital.distanceKm < 1
                              ? `${Math.round(hospital.distanceKm * 1000)} m away`
                              : `${hospital.distanceKm.toFixed(1)} km away`}
                          </span>
                        )}
                        {hospital.rating !== null && (
                          <span className="inline-flex items-center gap-1">
                            <Star size={12} className="text-[#a15206] fill-[#a15206]" />
                            <span className="font-mono tabular-nums">
                              {hospital.rating.toFixed(1)}
                              {hospital.userRatingCount ? ` (${hospital.userRatingCount})` : ''}
                            </span>
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 font-medium ${
                            docCount > 0 ? 'text-[#157347]' : 'text-[#64748b]'
                          }`}
                        >
                          <Stethoscope size={12} />
                          {docCount > 0
                            ? `${docCount} ${docCount === 1 ? 'doctor' : 'doctors'} on MedVault`
                            : 'No doctors listed yet'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
                    {hospital.mapsUri && (
                      <a
                        href={hospital.mapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 border border-[#e2e8f0] hover:border-[#2563eb] bg-white text-xs font-medium text-[#0f172a] rounded-xl whitespace-nowrap"
                      >
                        <ExternalLink size={13} />
                        <span>Directions</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleFindDoctors(hospital.name)}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-xs font-semibold rounded-xl whitespace-nowrap"
                    >
                      <span>Find doctors</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export default function NearbyHospitals() {
  const [doctors, setDoctors] = useState([]);

  useEffect(() => {
    api
      .get('/api/users/doctors')
      .then((res) => setDoctors(res.data || []))
      .catch(() => setDoctors([]));
  }, []);

  if (!MAPS_API_KEY) {
    return (
      <div className="max-w-4xl card-surface p-8 text-center space-y-2">
        <Building2 size={28} className="text-[#2563eb] mx-auto" />
        <h1 className="text-lg font-semibold text-[#0f172a]">Nearby hospitals unavailable</h1>
        <p className="text-sm text-[#475569]">
          Hospital discovery requires Google Maps Platform to be configured.
        </p>
      </div>
    );
  }

  return (
    <APIProvider apiKey={MAPS_API_KEY} libraries={['places', 'geocoding']}>
      <NearbyHospitalsInner doctors={doctors} />
    </APIProvider>
  );
}
