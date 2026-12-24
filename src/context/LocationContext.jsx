import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { IS_SPRING_BOOT_MODE } from '../api/axiosConfig';

const STORAGE_KEY = 'medvault_patient_location_v1';

const LocationContext = createContext(null);

function readStoredLocation() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.label) return null;
    return parsed;
  } catch {
    return null;
  }
}

function normalizeToken(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatDoctorAddress(doctor) {
  if (!doctor) return '';
  const parts = [
    doctor.area,
    doctor.city,
    doctor.state,
    doctor.pincode,
  ]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  if (parts.length > 0) {
    return parts.join(', ');
  }
  return String(doctor.clinicAddress || '').trim();
}

export function hasDoctorAddress(doctor) {
  return Boolean(
    doctor?.clinicAddress?.trim() ||
      doctor?.area?.trim() ||
      doctor?.city?.trim() ||
      doctor?.state?.trim() ||
      doctor?.pincode?.trim()
  );
}

/**
 * Matches a doctor's manually saved clinic address against the patient's selected location.
 * Returns { matched, score, reason }.
 */
export function getDoctorLocationMatch(doctor, selectedLocation) {
  if (!selectedLocation) {
    return { matched: true, score: 0, reason: '' };
  }

  const docPincode = normalizeToken(doctor?.pincode);
  const docArea = normalizeToken(doctor?.area);
  const docCity = normalizeToken(doctor?.city);
  const docState = normalizeToken(doctor?.state);
  const docCombined = normalizeToken(
    [doctor?.clinicAddress, doctor?.area, doctor?.city, doctor?.state, doctor?.pincode, doctor?.hospitalName]
      .filter(Boolean)
      .join(' ')
  );

  const selPincode = normalizeToken(selectedLocation.pincode);
  const selArea = normalizeToken(selectedLocation.area);
  const selCity = normalizeToken(selectedLocation.city);
  const selState = normalizeToken(selectedLocation.state);
  const selLabel = normalizeToken(selectedLocation.label);

  if (selPincode && docPincode && selPincode === docPincode) {
    return { matched: true, score: 100, reason: 'Same pincode' };
  }
  if (selPincode && docCombined.includes(selPincode)) {
    return { matched: true, score: 90, reason: 'Nearby pincode' };
  }
  if (selArea && docArea && (docArea.includes(selArea) || selArea.includes(docArea))) {
    return { matched: true, score: 85, reason: `In ${doctor.area || selectedLocation.area}` };
  }
  if (selArea && docCombined.includes(selArea)) {
    return { matched: true, score: 80, reason: `Near ${selectedLocation.area}` };
  }
  if (selCity && docCity && (docCity.includes(selCity) || selCity.includes(docCity))) {
    return { matched: true, score: 65, reason: `In ${doctor.city || selectedLocation.city}` };
  }
  if (selCity && docCombined.includes(selCity)) {
    return { matched: true, score: 60, reason: `In ${selectedLocation.city}` };
  }
  if (!selArea && !selCity && !selPincode && selLabel && docCombined.includes(selLabel)) {
    return { matched: true, score: 55, reason: 'Matches location' };
  }
  if (selState && !selCity && !selArea && !selPincode && docState && docState === selState) {
    return { matched: true, score: 40, reason: `In ${doctor.state || selectedLocation.state}` };
  }

  return { matched: false, score: 0, reason: '' };
}

export function LocationProvider({ children }) {
  const [selectedLocation, setSelectedLocation] = useState(() =>
    typeof window !== 'undefined' ? readStoredLocation() : null
  );
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detectError, setDetectError] = useState('');

  useEffect(() => {
    try {
      if (selectedLocation) {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedLocation));
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore storage write errors in restricted browsing modes
    }
  }, [selectedLocation]);

  const setLocation = useCallback((loc) => {
    if (!loc || !loc.label) {
      setSelectedLocation(null);
      return;
    }
    setSelectedLocation({
      label: String(loc.label).trim(),
      area: String(loc.area || '').trim(),
      city: String(loc.city || '').trim(),
      state: String(loc.state || '').trim(),
      pincode: String(loc.pincode || '').trim(),
      formattedAddress: String(loc.formattedAddress || loc.label).trim(),
      lat: typeof loc.lat === 'number' ? loc.lat : null,
      lng: typeof loc.lng === 'number' ? loc.lng : null,
      source: loc.source || 'manual',
    });
    setDetectError('');
  }, []);

  const clearLocation = useCallback(() => {
    setSelectedLocation(null);
    setDetectError('');
  }, []);

  const openPicker = useCallback(() => {
    setDetectError('');
    setIsPickerOpen(true);
  }, []);

  const closePicker = useCallback(() => {
    setIsPickerOpen(false);
  }, []);

  const detectCurrentLocation = useCallback(async () => {
    setDetectError('');
    if (!navigator.geolocation) {
      setDetectError('Location detection is not supported in this browser. Search or enter your area below.');
      return null;
    }

    setDetecting(true);
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
        });
      });

      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      let data = null;

      if (IS_SPRING_BOOT_MODE) {
        try {
          const res = await api.get(
            `/api/location/reverse-geocode?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
          );
          data = res.data;
        } catch (apiErr) {
          const status = apiErr?.response?.status;
          const body = apiErr?.response?.data;
          if (status === 429 || body?.message === 'RESOURCE_EXHAUSTED' || body?.status === 'RESOURCE_EXHAUSTED') {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
            setDetectError('Address lookup limit reached right now. Please enter your city or area manually.');
            return null;
          }
          setDetectError(
            body?.message || body?.error || 'Could not look up your street address. Please search or enter your area below.'
          );
          return null;
        }
      } else {
        const gMaps = typeof window !== 'undefined' ? window.google?.maps : null;
        let GeocoderCtor = gMaps?.Geocoder || null;
        if (!GeocoderCtor && typeof gMaps?.importLibrary === 'function') {
          const geocodingLib = await gMaps.importLibrary('geocoding');
          GeocoderCtor = geocodingLib?.Geocoder || null;
        }
        if (!GeocoderCtor) {
          setDetectError('Address lookup is still loading. Please open the location picker or enter your area manually.');
          return null;
        }
        const geocoder = new GeocoderCtor();
        const geoRes = await geocoder.geocode({ location: { lat, lng } });
        const first = geoRes?.results?.[0];
        if (!first) {
          setDetectError('No address found for these coordinates. Please enter your area manually.');
          return null;
        }
        const components = first.address_components || [];
        const pick = (...types) => {
          for (const t of types) {
            const match = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
            if (match?.long_name) return match.long_name;
          }
          return '';
        };
        const area = pick('sublocality_level_1', 'sublocality', 'neighborhood', 'route');
        const city = pick('locality', 'administrative_area_level_2');
        const state = pick('administrative_area_level_1');
        const pincode = pick('postal_code');
        const label =
          [area, city].filter(Boolean).join(', ') ||
          city ||
          state ||
          first.formatted_address ||
          'Selected location';
        data = {
          label,
          area,
          city,
          state,
          pincode,
          formattedAddress: first.formatted_address || label,
        };
      }

      if (!data?.label) {
        setDetectError('Could not look up your street address. Please search or enter your area below.');
        return null;
      }

      const resolved = {
        label: data.label,
        area: data.area || '',
        city: data.city || '',
        state: data.state || '',
        pincode: data.pincode || '',
        formattedAddress: data.formattedAddress || data.label,
        lat,
        lng,
        source: 'gps',
      };
      setLocation(resolved);
      return resolved;
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      if (msg.includes('over_query_limit') || msg.includes('resource_exhausted')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        setDetectError('Address lookup limit reached right now. Please enter your city or area manually.');
      } else if (err && typeof err.code === 'number') {
        if (err.code === 1) {
          if (msg.includes('permissions policy') || msg.includes('feature policy')) {
            setDetectError(
              'Location access is blocked inside this embedded preview. Open the app in a new tab or search/enter your area manually below.'
            );
          } else {
            setDetectError(
              'Location permission was denied by your browser. Allow location access in your browser site settings (or open in a new tab), or search/enter your area manually below.'
            );
          }
        } else if (err.code === 2) {
          setDetectError('Unable to determine your position. Try searching your area below.');
        } else {
          setDetectError('Location request timed out. Please search or type your area below.');
        }
      } else {
        setDetectError('Could not detect your location. Please enter your area manually.');
      }
      return null;
    } finally {
      setDetecting(false);
    }
  }, [setLocation]);

  return (
    <LocationContext.Provider
      value={{
        selectedLocation,
        setLocation,
        clearLocation,
        isPickerOpen,
        openPicker,
        closePicker,
        detectCurrentLocation,
        detecting,
        detectError,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationPreference() {
  const ctx = useContext(LocationContext);
  if (!ctx) {
    throw new Error('useLocationPreference must be used within LocationProvider');
  }
  return ctx;
}
