// Persistence. Everything read back is validated, since storage is untrusted input.
const KEY = 'halcyon:v1';
const CACHE = 'halcyon:cache';

const clean = (p) => {
  if (!p || !Number.isFinite(p.lat) || !Number.isFinite(p.lon) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) return null;
  return { name: String(p.name || 'Place').slice(0, 80), region: String(p.region || '').slice(0, 120), lat: p.lat, lon: p.lon };
};

export function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const places = (Array.isArray(raw.places) ? raw.places : []).map(clean).filter(Boolean).slice(0, 30);
    return { units: raw.units === 'imperial' ? 'imperial' : 'metric', places, current: clean(raw.current) };
  } catch {
    return { units: 'metric', places: [], current: null };
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ units: state.units, places: state.places, current: state.current }));
  } catch { /* storage unavailable */ }
}

const cacheKey = (p, units) => `${p.lat},${p.lon},${units}`;

export function saveCache(place, units, data) {
  try { localStorage.setItem(CACHE, JSON.stringify({ key: cacheKey(place, units), at: Date.now(), data })); } catch { /* ignore */ }
}

export function loadCache(place, units) {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE) || 'null');
    return c && c.key === cacheKey(place, units) && c.data?.current ? c : null;
  } catch { return null; }
}

export function clearAll() {
  try { localStorage.removeItem(KEY); localStorage.removeItem(CACHE); } catch { /* ignore */ }
}
