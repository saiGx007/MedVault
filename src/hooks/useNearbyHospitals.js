import { useCallback, useEffect, useRef, useState } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import api, { IS_SPRING_BOOT_MODE } from '../api/axiosConfig';

function isQuotaError(err) {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  );
}

function haversineKm(aLat, aLng, bLat, bLng) {
  if (
    typeof aLat !== 'number' ||
    typeof aLng !== 'number' ||
    typeof bLat !== 'number' ||
    typeof bLng !== 'number'
  ) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * sinDLng * sinDLng;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function getLatLng(loc) {
  if (!loc) return { lat: null, lng: null };
  const lat = typeof loc.lat === 'function' ? loc.lat() : loc.lat;
  const lng = typeof loc.lng === 'function' ? loc.lng() : loc.lng;
  return {
    lat: typeof lat === 'number' ? lat : null,
    lng: typeof lng === 'number' ? lng : null,
  };
}

/**
 * Fetches real nearby or searched hospitals via Places API (New)
 * Place.searchNearby / Place.searchByText. Results stay strictly in memory.
 */
export function useNearbyHospitals({
  location,
  searchQuery = '',
  radiusMeters = 10000,
}) {
  const placesLib = useMapsLibrary('places');
  const geocodingLib = useMapsLibrary('geocoding');
  const lastKeyRef = useRef(null);
  const geocodeCacheRef = useRef(new Map());

  const [hospitals, setHospitals] = useState([]);
  const [resolvedCenter, setResolvedCenter] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const locationLabel = location?.label || '';
  const locationAddress = [location?.area, location?.city, location?.state, location?.pincode]
    .filter(Boolean)
    .join(', ') || locationLabel;
  const rawLat = typeof location?.lat === 'number' ? location.lat : null;
  const rawLng = typeof location?.lng === 'number' ? location.lng : null;
  const trimmedQuery = String(searchQuery || '').trim();
  const safeRadius = Math.min(Math.max(Number(radiusMeters) || 10000, 1000), 50000);

  useEffect(() => {
    if (!placesLib) return;
    if (!locationAddress && trimmedQuery.length < 2) {
      lastKeyRef.current = null;
      setHospitals([]);
      setResolvedCenter(null);
      setError('');
      setIsLoading(false);
      return;
    }

    const requestKey = `${locationAddress}|${rawLat ?? ''}|${rawLng ?? ''}|${trimmedQuery}|${safeRadius}|${retryCount}`;
    if (lastKeyRef.current === requestKey) return;

    let cancelled = false;
    const delay = trimmedQuery ? 400 : 120;

    const timerId = window.setTimeout(async () => {
      if (cancelled) return;
      lastKeyRef.current = requestKey;
      setIsLoading(true);
      setError('');

      try {
        let center =
          rawLat !== null && rawLng !== null ? { lat: rawLat, lng: rawLng } : null;

        if (!center && locationAddress) {
          if (geocodeCacheRef.current.has(locationAddress)) {
            center = geocodeCacheRef.current.get(locationAddress);
          } else if (IS_SPRING_BOOT_MODE) {
            try {
              const res = await api.get(
                `/api/location/geocode?address=${encodeURIComponent(locationAddress)}`
              );
              const data = res.data;
              if (typeof data?.lat === 'number' && typeof data?.lng === 'number') {
                center = { lat: data.lat, lng: data.lng };
                geocodeCacheRef.current.set(locationAddress, center);
              }
            } catch (apiErr) {
              const status = apiErr?.response?.status;
              const body = apiErr?.response?.data;
              if (status === 429 || body?.message === 'RESOURCE_EXHAUSTED' || body?.status === 'RESOURCE_EXHAUSTED') {
                window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
                throw new Error('RESOURCE_EXHAUSTED');
              }
            }
          } else {
            const GeocoderCtor = geocodingLib?.Geocoder || window.google?.maps?.Geocoder;
            if (GeocoderCtor) {
              const geocoder = new GeocoderCtor();
              const geoRes = await geocoder.geocode({ address: locationAddress });
              const loc = geoRes?.results?.[0]?.geometry?.location;
              const { lat, lng } = getLatLng(loc);
              if (lat !== null && lng !== null) {
                center = { lat, lng };
                geocodeCacheRef.current.set(locationAddress, center);
              }
            }
          }
        }

        if (cancelled) return;
        setResolvedCenter(center);

        const { Place, SearchNearbyRankPreference } = placesLib;
        const fields = [
          'displayName',
          'location',
          'formattedAddress',
          'googleMapsURI',
          'rating',
          'userRatingCount',
          'businessStatus',
        ];

        let places = [];
        if (trimmedQuery.length >= 2) {
          const textQuery = /hospital|clinic|medical|care|health/i.test(trimmedQuery)
            ? trimmedQuery
            : `${trimmedQuery} hospital`;
          const request = {
            textQuery,
            fields,
            includedType: 'hospital',
            maxResultCount: 15,
            ...(center
              ? {
                  locationBias: {
                    center,
                    radius: safeRadius,
                  },
                }
              : {}),
          };
          const res = await Place.searchByText(request);
          places = res?.places || [];
        } else if (center) {
          const res = await Place.searchNearby({
            fields,
            locationRestriction: {
              center,
              radius: safeRadius,
            },
            includedPrimaryTypes: ['hospital'],
            maxResultCount: 15,
            rankPreference: SearchNearbyRankPreference.DISTANCE,
          });
          places = res?.places || [];
        } else {
          setError('Could not determine coordinates for your selected area. Try searching a hospital name or using GPS.');
          setHospitals([]);
          setIsLoading(false);
          return;
        }

        if (cancelled) return;

        const mapped = places
          .map((p) => {
            const { lat, lng } = getLatLng(p.location);
            const distanceKm = center ? haversineKm(center.lat, center.lng, lat, lng) : null;
            return {
              id: p.id || `${p.displayName || 'h'}_${lat ?? 0}_${lng ?? 0}`,
              name: p.displayName || 'Hospital',
              address: p.formattedAddress || '',
              mapsUri:
                p.googleMapsURI ||
                (p.displayName
                  ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [p.displayName, p.formattedAddress].filter(Boolean).join(', ')
                    )}`
                  : ''),
              rating: typeof p.rating === 'number' ? p.rating : null,
              userRatingCount:
                typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
              businessStatus: p.businessStatus || '',
              distanceKm,
            };
          })
          .sort((a, b) => {
            if (a.distanceKm !== null && b.distanceKm !== null) {
              return a.distanceKm - b.distanceKm;
            }
            return 0;
          });

        setHospitals(mapped);
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        // Keep lastKeyRef latched so we never loop-retry quota/network failures
        setHospitals([]);
        setIsLoading(false);
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          setError('Hospital search limit reached right now. Please try again later.');
        } else {
          setError('Could not load nearby hospitals right now. Please check your connection or try again.');
        }
      }
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [placesLib, geocodingLib, locationAddress, rawLat, rawLng, trimmedQuery, safeRadius, retryCount]);

  const retry = useCallback(() => {
    lastKeyRef.current = null;
    setError('');
    setRetryCount((c) => c + 1);
  }, []);

  return {
    hospitals,
    resolvedCenter,
    isLoading,
    error,
    retry,
  };
}
