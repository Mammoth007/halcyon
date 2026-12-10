// Tiny persistence layer; falls back silently if storage is unavailable.
const KEY = 'halcyon:v1';
const defaults = { units: 'metric', places: [], current: null };

export function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...defaults };
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ units: state.units, places: state.places, current: state.current }));
  } catch { /* storage unavailable */ }
}
