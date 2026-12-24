import React, { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { useLocationPreference } from '../context/LocationContext';
import { usePlacesAutocomplete } from '../hooks/usePlacesAutocomplete';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

function extractAddressParts(place) {
  const components = place?.addressComponents || [];
  const pick = (...types) => {
    for (const t of types) {
      const found = components.find((c) => Array.isArray(c.types) && c.types.includes(t));
      if (found?.longText) return found.longText;
    }
    return '';
  };

  const area = pick('sublocality_level_1', 'sublocality', 'neighborhood', 'route');
  const city = pick('locality', 'administrative_area_level_2');
  const state = pick('administrative_area_level_1');
  const pincode = pick('postal_code');
  const displayName = place?.displayName || '';
  const formattedAddress = place?.formattedAddress || '';
  const label =
    [area, city].filter(Boolean).join(', ') ||
    displayName ||
    city ||
    state ||
    formattedAddress ||
    'Selected location';

  const loc = place?.location;
  const lat = loc ? (typeof loc.lat === 'function' ? loc.lat() : loc.lat) : null;
  const lng = loc ? (typeof loc.lng === 'function' ? loc.lng() : loc.lng) : null;

  return {
    label,
    area: area || (city && displayName && displayName !== city ? displayName : ''),
    city,
    state,
    pincode,
    formattedAddress: formattedAddress || label,
    lat: typeof lat === 'number' ? lat : null,
    lng: typeof lng === 'number' ? lng : null,
    source: 'search',
  };
}

function PlacesSearchBox({ onSelectLocation }) {
  const [query, setQuery] = useState('');
  const [selectingId, setSelectingId] = useState('');
  const { placesLib, suggestions, isLoading, error, retry, resetSession } =
    usePlacesAutocomplete(query);

  const handleSelectSuggestion = async (suggestion) => {
    const pred = suggestion?.placePrediction;
    if (!placesLib || !pred) return;

    const id = pred.placeId || pred.text?.text || 'sel';
    setSelectingId(id);
    try {
      const place = pred.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'addressComponents', 'location'],
      });
      const parsed = extractAddressParts(place);
      resetSession();
      setQuery('');
      onSelectLocation(parsed);
    } catch (err) {
      const msg = String(err?.message || err || '');
      if (
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('OVER_QUERY_LIMIT') ||
        msg.includes('429')
      ) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    } finally {
      setSelectingId('');
    }
  };

  return (
    <div className="space-y-2.5">
      <label htmlFor="patient-location-search" className="block text-xs font-medium text-[#475569]">
        Search area, street, or city
      </label>
      <div className="relative">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" />
        <input
          id="patient-location-search"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search for your area or locality"
          autoComplete="off"
          className="w-full min-h-[44px] pl-10 pr-9 py-2.5 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb] focus:ring-2 focus:ring-[#2563eb]/15"
        />
        {(isLoading || selectingId) && (
          <Loader2
            size={16}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#2563eb] animate-spin"
          />
        )}
      </div>

      {error && (
        <div className="flex items-center justify-between gap-2 text-xs text-[#a15206] bg-[#fef3e2] border border-[#fde68a] rounded-xl px-3 py-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={retry}
            className="font-semibold underline shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {suggestions.length > 0 && (
        <ul className="border border-[#e2e8f0] rounded-xl divide-y divide-[#f1f5f9] bg-white max-h-56 overflow-y-auto shadow-sm">
          {suggestions.map((suggestion) => {
            const pred = suggestion?.placePrediction;
            if (!pred) return null;
            const id = pred.placeId || pred.text?.text;
            const mainText = pred.mainText?.text || pred.text?.text || 'Location';
            const secondaryText = pred.secondaryText?.text || '';
            return (
              <li key={id}>
                <button
                  type="button"
                  disabled={Boolean(selectingId)}
                  onClick={() => handleSelectSuggestion(suggestion)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 flex items-start gap-3 text-left hover:bg-[#f8fafc] active:bg-[#eff6ff] transition-colors disabled:opacity-60"
                >
                  <MapPin size={16} className="text-[#2563eb] shrink-0 mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-[#0f172a] truncate">
                      {mainText}
                    </span>
                    {secondaryText && (
                      <span className="block text-xs text-[#475569] truncate">
                        {secondaryText}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function LocationPickerModal() {
  const {
    selectedLocation,
    setLocation,
    clearLocation,
    isPickerOpen,
    closePicker,
    detectCurrentLocation,
    detecting,
    detectError,
  } = useLocationPreference();

  const [manualArea, setManualArea] = useState('');
  const [manualCity, setManualCity] = useState('');
  const [manualPincode, setManualPincode] = useState('');

  useEffect(() => {
    if (!isPickerOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e) => {
      if (e.key === 'Escape') closePicker();
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [isPickerOpen, closePicker]);

  if (!isPickerOpen) return null;

  const handleUseCurrentLocation = async () => {
    const resolved = await detectCurrentLocation();
    if (resolved) closePicker();
  };

  const handleSelectPlace = (placeLoc) => {
    setLocation(placeLoc);
    closePicker();
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    const area = manualArea.trim();
    const city = manualCity.trim();
    const pincode = manualPincode.trim();
    if (!area && !city && !pincode) return;
    const label = [area, city].filter(Boolean).join(', ') || pincode;
    setLocation({
      label,
      area,
      city,
      state: '',
      pincode,
      formattedAddress: [area, city, pincode].filter(Boolean).join(', '),
      lat: null,
      lng: null,
      source: 'manual',
    });
    setManualArea('');
    setManualCity('');
    setManualPincode('');
    closePicker();
  };

  const handleClear = () => {
    clearLocation();
    closePicker();
  };

  return (
    <div
      className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#0f172a]/50 backdrop-blur-[2px]"
      onClick={closePicker}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-picker-title"
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-[#e2e8f0] max-h-[90dvh] overflow-y-auto pb-safe animate-view"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-[#f1f5f9] px-5 py-4 flex items-center justify-between rounded-t-3xl sm:rounded-t-2xl z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#eff6ff] text-[#2563eb] flex items-center justify-center shrink-0">
              <MapPin size={18} />
            </span>
            <div className="min-w-0">
              <h2 id="location-picker-title" className="text-base font-semibold text-[#0f172a]">
                Choose your location
              </h2>
              <p className="text-xs text-[#475569] truncate">
                See doctors listed near your area
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closePicker}
            aria-label="Close location picker"
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#475569] hover:text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* GPS Current Location */}
          <div className="space-y-2">
            <button
              type="button"
              disabled={detecting}
              onClick={handleUseCurrentLocation}
              className="w-full min-h-[48px] px-4 py-3 flex items-center gap-3 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] hover:bg-[#dbeafe] text-[#1d4ed8] transition-colors disabled:opacity-70 text-left"
            >
              {detecting ? (
                <Loader2 size={18} className="shrink-0 animate-spin" />
              ) : (
                <Crosshair size={18} className="shrink-0" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {detecting ? 'Detecting your location...' : 'Use current location'}
                </span>
                <span className="block text-xs text-[#1d4ed8]/80">
                  Uses your device GPS only when you tap this button
                </span>
              </span>
            </button>
            {detectError && (
              <p role="alert" className="text-xs text-[#b42318] bg-[#fef3f2] border border-[#fecdca] rounded-xl px-3.5 py-2.5">
                {detectError}
              </p>
            )}
          </div>

          {/* Google Places (New) Search */}
          {MAPS_API_KEY && (
            <APIProvider apiKey={MAPS_API_KEY} libraries={['places', 'geocoding']}>
              <PlacesSearchBox onSelectLocation={handleSelectPlace} />
            </APIProvider>
          )}

          {/* Manual City / Area / Pincode Form */}
          <form onSubmit={handleManualSubmit} className="pt-4 border-t border-[#f1f5f9] space-y-3">
            <p className="text-xs font-medium text-[#475569]">
              Or enter your area details manually
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={manualArea}
                onChange={(e) => setManualArea(e.target.value)}
                placeholder="Area / Locality"
                className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb]"
              />
              <input
                type="text"
                value={manualCity}
                onChange={(e) => setManualCity(e.target.value)}
                placeholder="City"
                className="w-full min-h-[44px] px-3.5 py-2 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb]"
              />
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={manualPincode}
                onChange={(e) => setManualPincode(e.target.value)}
                placeholder="Pincode / Postal code"
                className="flex-1 min-h-[44px] px-3.5 py-2 bg-white border border-[#e2e8f0] rounded-xl text-sm text-[#0f172a] placeholder:text-[#64748b] focus:border-[#2563eb]"
              />
              <button
                type="submit"
                disabled={!manualArea.trim() && !manualCity.trim() && !manualPincode.trim()}
                className="min-h-[44px] px-5 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-medium rounded-xl disabled:opacity-50 whitespace-nowrap"
              >
                Apply location
              </button>
            </div>
          </form>

          {/* Current Saved Selection + Clear */}
          {selectedLocation && (
            <div className="pt-4 border-t border-[#f1f5f9] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-[#64748b]">Saved location</p>
                <p className="text-sm font-semibold text-[#0f172a] truncate">
                  {selectedLocation.label}
                </p>
              </div>
              <button
                type="button"
                onClick={handleClear}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-[#b42318] border border-[#fecdca] bg-[#fef3f2] hover:bg-[#fee4e2] rounded-xl whitespace-nowrap"
              >
                Clear location
              </button>
            </div>
          )}

          <p className="text-[11px] text-[#64748b]">
            Saved only on your device to help match nearby doctors. You can change or clear it anytime.
          </p>
        </div>
      </div>
    </div>
  );
}
