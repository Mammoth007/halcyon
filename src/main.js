import { Geolocation } from '@capacitor/geolocation';
import { fetchForecast, searchPlaces } from './api.js';
import { load, save } from './store.js';
import { forecastView, placesView, errorView, loadingView } from './ui.js';
import { showRadar, pauseRadar } from './map.js';

const DEFAULT_PLACE = { name: 'London', region: 'United Kingdom', lat: 51.5072, lon: -0.1276 };
const state = load();
let forecast = null;
let results = [];
let note = '';
const $ = (id) => document.getElementById(id);
const views = { forecast: $('view-forecast'), radar: $('view-radar'), places: $('view-places') };
const place = () => state.current || DEFAULT_PLACE;
const sameSpot = (a, b) => a.lat === b.lat && a.lon === b.lon;

function setTheme(isDay) {
  document.body.dataset.theme = isDay ? 'day' : 'night';
  document.querySelector('meta[name="theme-color"]').content = isDay ? '#dfe9ef' : '#101d27';
}

async function refresh() {
  views.forecast.innerHTML = loadingView();
  try {
    forecast = await fetchForecast(place(), state.units);
    setTheme(forecast.current.is_day);
    views.forecast.innerHTML = forecastView(place(), forecast, state.units);
  } catch (err) {
    views.forecast.innerHTML = errorView(`${err.message}. Check your connection.`);
    $('retry').addEventListener('click', refresh);
  }
}

function renderPlaces() {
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

const fromButton = (b) => {
  const [lat, lon] = b.dataset[Object.keys(b.dataset).find((k) => ['pick', 'open', 'remove'].includes(k))].split(',').map(Number);
  return { name: b.dataset.name, region: b.dataset.region, lat, lon };
};

async function runSearch() {
  const q = $('q').value.trim();
  if (!q) return;
  try {
    results = await searchPlaces(q);
    note = results.length ? '' : 'No matches. Try a different spelling.';
  } catch {
    note = 'Search failed. Check your connection.';
  }
  renderPlaces();
}

async function locate() {
  note = 'Finding your location…';
  renderPlaces();
  try {
    const { coords } = await Geolocation.getCurrentPosition({ timeout: 10000 });
    choose({ name: 'My location', region: '', lat: coords.latitude, lon: coords.longitude }, false);
  } catch {
    note = 'Location is off. Allow location access, or search for a city.';
    renderPlaces();
  }
}

views.places.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'search-btn') runSearch();
  else if (b.id === 'locate') locate();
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
  }
});
views.places.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'q') runSearch(); });

function openTab(name) {
  Object.entries(views).forEach(([k, el]) => { el.hidden = k !== name; });
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
  document.body.dataset.tab = name;
  if (name === 'radar') showRadar(place()); else pauseRadar();
}

$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) openTab(b.dataset.tab);
});

renderPlaces();
refresh();
