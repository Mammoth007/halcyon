import '@fontsource-variable/outfit';
import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { fetchForecast, searchPlaces } from './api.js';
import { load, save, saveCache, loadCache, clearAll } from './store.js';
import { skyOf } from './icons.js';
import { forecastView, placesView, welcomeView, errorView, loadingView } from './ui.js';
import { showRadar, pauseRadar } from './map.js';
import { countUp, elasticPull } from './fx.js';
import { initSky, setSky, setPixel, pauseSky } from './sky.js';
const RADAR_FALLBACK = { name: 'London', region: 'United Kingdom', lat: 51.5072, lon: -0.1276 };
const STALE_MS = 10 * 60 * 1000;
const ORDER = ['forecast', 'radar', 'places'];
const state = load();
let results = [];
let note = '';
let fetchedAt = 0;
let confirmClear = false;
let currentTab = 'forecast';
const $ = (id) => document.getElementById(id);
const views = { forecast: $('view-forecast'), radar: $('view-radar'), places: $('view-places') };
const sameSpot = (a, b) => a.lat === b.lat && a.lon === b.lon;

// The sky (gradient, glow and particles) follows the current conditions.
function setTheme(code, isDay) {
  const kind = skyOf(code, isDay);
  document.body.dataset.sky = kind;
  document.body.dataset.day = isDay ? '1' : '0';
  setSky(kind, isDay);
}

function paint(place, data, meta) {
  setTheme(data.current.weather_code, data.current.is_day);
  views.forecast.innerHTML = forecastView(place, data, state.units, meta);
  countUp(views.forecast.querySelector('.temp-num'), Math.round(data.current.temperature_2m));
}

async function refresh() {
  const place = state.current;
  if (!place) { setSky('dusk'); views.forecast.innerHTML = welcomeView(); return; }
  views.forecast.innerHTML = loadingView();
  try {
    const data = await fetchForecast(place, state.units);
    saveCache(place, state.units, data);
    fetchedAt = Date.now();
    paint(place, data, { at: fetchedAt, offline: false });
  } catch {
    const cached = loadCache(place, state.units); // offline: fall back to the last saved forecast
    if (cached) paint(place, cached.data, { at: cached.at, offline: true });
    else views.forecast.innerHTML = errorView('Check your connection and try again.');
  }
}

function renderPlaces() {
  confirmClear = false;
  views.places.innerHTML = placesView(state, results, note);
}

function choose(p, remember) {
  state.current = p;
  if (remember && !state.places.some((s) => sameSpot(s, p))) state.places.push(p);
  save(state);
  results = [];
  note = '';
  renderPlaces();
  refresh();
  openTab('forecast');
}

const fromButton = (bautomatically) => {
  const key = ['pick', 'open', 'remove'].find((k) => b.dataset[k]);
  const [lat, lon] = b.dataset[key].split(',').map(Number);
  return { name: b.dataset.name, region: b.dataset.region, lat, lon };
};

async function runSearch() {
  const q = $('q').value.trim();
  if (!q) return;
  note = 'Searching…';
  renderPlaces();
  try {
    results = await searchPlaces(q);
    note = results.length ? '' : 'No matches. Try a different spelling.';
  } catch {
    results = [];
    note = 'Search failed. Check your connection.';
  }
  renderPlaces();
}

async function locate() {
  note = 'Finding your location…';
  renderPlaces();
  try {
    if (Capacitor.isNativePlatform()) {
      const { location } = await Geolocation.requestPermissions();
      if (location === 'denied') throw new Error('denied');
    }
    const { coords } = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000 });
    choose({ name: 'My location', region: '', lat: coords.latitude, lon: coords.longitude }, false);
  } catch (err) {
    note = /denied/i.test(err.message)
      ? 'Location permission is blocked. Enable it in Settings > Apps > Halcyon > Permissions, or search for a city.'
      : 'Could not get a location fix. Turn on your phone’s location, or search for a city.';
    renderPlaces();
    openTab('places');
  }
}

function clearData(button) {
  if (!confirmClear) {
    confirmClear = true;
    button.textContent = 'Tap again to confirm';
    return;
  }
  clearAll();
  Object.assign(state, { units: 'metric', places: [], current: null });
  results = [];
  note = 'Saved data cleared.';
  renderPlaces();
  refresh();
  openTab('forecast');
}

views.forecast.addEventListener('click', (e) => {
  const id = e.target.closest('button')?.id;
  if (id === 'retry' || id === 'refresh') refresh();
  else if (id === 'welcome-locate') locate();
  else if (id === 'welcome-search') openTab('places');
});

views.places.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'search-btn') runSearch();
  else if (b.id === 'locate') locate();
  else if (b.id === 'clear-data') clearData(b);
  else if (b.dataset.pick) choose(fromButton(b), true);
  else if (b.dataset.open) choose(fromButton(b), false);
  else if (b.dataset.remove) {
    const target = fromButton(b);
    state.places = state.places.filter((s) => !sameSpot(s, target));
    save(state);
    renderPlaces();
  } else if (b.dataset.units) {
    state.units = b.dataset.units;
    save(state);
    renderPlaces();
    refresh();
  } else if (b.dataset.look) {
    setPixel(b.dataset.look === 'pixel');
    renderPlaces();
  }
});
views.places.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'q') runSearch(); });

// Slide the incoming screen in from the side it sits on in the tab bar.
function animateIn(el, dir) {
  el.dataset.dir = dir;
  el.classList.remove('enter');
  void el.offsetWidth; // restart the animation
  el.classList.add('enter');
}

function openTab(name) {
  const dir = ORDER.indexOf(name) >= ORDER.indexOf(currentTab) ? 'next' : 'prev';
  Object.entries(views).forEach(([k, el]) => { el.hidden = k !== name; });
  if (name !== currentTab) animateIn(views[name], dir);
  currentTab = name;
  $('tabs').style.setProperty('--idx', ORDER.indexOf(name)); // moves the sliding pill
  document.querySelectorAll('#tabs button').forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle('active', on);
    b.setAttribute('aria-current', on ? 'page' : 'false');
  });
  if (name === 'radar') showRadar(state.current || RADAR_FALLBACK); else pauseRadar();
  pauseSky(name === 'radar');
}

$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) openTab(b.dataset.tab);
});

// Refresh automatically when the app comes back after a while.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.current && Date.now() - fetchedAt > STALE_MS) refresh();
});

initSky($('gl'));
if (import.meta.env.DEV) window.sky = setSky;
elasticPull(views.forecast, () => state.current && refresh());
renderPlaces();
refresh();