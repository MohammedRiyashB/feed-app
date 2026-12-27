// Browser geolocation auto-detection, OpenStreetMap Nominatim geocoding, and map embed helpers.

export interface GeoCoords {
  lat: number;
  lon: number;
  displayName: string;
}

const GEO_CACHE_KEY = 'feed_geo_cache_v1';

export function getLocationSlug(name: string): string {
  return encodeURIComponent(name.trim());
}

export function decodeLocationSlug(slug: string): string {
  try {
    return decodeURIComponent(slug).trim();
  } catch {
    return slug.trim();
  }
}

export function extractStoryLocation(stickerText: string | undefined): {
  location: string;
  sticker: string;
} {
  if (!stickerText) return { location: '', sticker: '' };
  const trimmed = stickerText.trim();
  if (trimmed.startsWith('📍')) {
    return { location: trimmed.replace(/^📍\s*/, '').trim(), sticker: '' };
  }
  return { location: '', sticker: trimmed };
}

function readCache(): Record<string, GeoCoords> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(GEO_CACHE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, GeoCoords>) : {};
  } catch {
    return {};
  }
}

function writeCache(name: string, coords: GeoCoords): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readCache();
    map[name.toLowerCase()] = coords;
    const entries = Object.entries(map).slice(-40);
    window.localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore
  }
}

/**
 * Requests user location permission and reverse-geocodes to a concise place name.
 */
export async function detectCurrentLocationName(): Promise<GeoCoords> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    throw new Error('Location is not supported on this browser.');
  }

  const pos = await new Promise<GeolocationPosition>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 60000,
    });
  }).catch((err: GeolocationPositionError | Error) => {
    if ('code' in err && err.code === 1) {
      throw new Error('Location permission denied. Enable it in browser settings or type manually.');
    }
    throw new Error('Could not detect your location. Try again or type manually.');
  });

  const { latitude: lat, longitude: lon } = pos.coords;
  let displayName = `${lat.toFixed(3)}, ${lon.toFixed(3)}`;

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=13&addressdetails=1`
    );
    if (res.ok) {
      const data = (await res.json()) as {
        address?: {
          suburb?: string;
          neighbourhood?: string;
          city?: string;
          town?: string;
          village?: string;
          state?: string;
          country?: string;
        };
        display_name?: string;
      };
      const a = data.address;
      const local = a?.suburb || a?.neighbourhood || a?.city || a?.town || a?.village;
      const region = a?.state || a?.country;
      if (local && region && local !== region) displayName = `${local}, ${region}`;
      else if (local) displayName = local;
      else if (region) displayName = region;
      else if (data.display_name) displayName = data.display_name.split(',').slice(0, 2).join(', ');
    }
  } catch {
    // fallback to lat/lon string
  }

  const result: GeoCoords = { lat, lon, displayName: displayName.slice(0, 72) };
  writeCache(result.displayName, result);
  return result;
}

/**
 * Resolves a human place name to coordinates for the in-app OpenStreetMap embed.
 */
export async function geocodeLocationName(name: string): Promise<GeoCoords | null> {
  const clean = name.trim();
  if (!clean) return null;
  const cached = readCache()[clean.toLowerCase()];
  if (cached) return cached;

  const latLonMatch = clean.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (latLonMatch) {
    const result = {
      lat: Number(latLonMatch[1]),
      lon: Number(latLonMatch[2]),
      displayName: clean,
    };
    writeCache(clean, result);
    return result;
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(clean)}&limit=1`
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as { lat?: string; lon?: string; display_name?: string }[];
    if (!rows.length || !rows[0].lat || !rows[0].lon) return null;
    const result: GeoCoords = {
      lat: Number(rows[0].lat),
      lon: Number(rows[0].lon),
      displayName: rows[0].display_name || clean,
    };
    writeCache(clean, result);
    return result;
  } catch {
    return null;
  }
}

export function buildOsmEmbedUrl(lat: number, lon: number, span = 0.04): string {
  const bbox = `${lon - span},${lat - span},${lon + span},${lat + span}`;
  return `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lon}`)}`;
}

export function buildExternalMapUrl(lat: number, lon: number, label: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon} (${label})`)}`;
}
