// Live radar: dark basemap (keyless, Esri) + RainViewer radar frames (past hour).
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchRadarFrames } from './api.js';

const ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas';
const HOME_ZOOM = 7; // radar tiles stop at zoom 7 on the free tier
const FRAME_MS = 700;
const MAX_FRAMES = 7; // last hour at 10-minute steps; keeps requests under the API rate limit
const label = (name) => Object.assign(document.createElement('span'), { textContent: name }); // textContent: place names come from an API
const $ = (id) => document.getElementById(id);

let map, marker, home, frames = [], layers = [], index = 0, timer = null;

// Frame layers are created on demand so only the frames in use cost network requests.
function frameLayer(i) {
  if (!layers[i]) {
    layers[i] = L.tileLayer(frames[i].url, { opacity: 0, maxNativeZoom: 7, maxZoom: 9, updateWhenIdle: true, keepBuffer: 1 }).addTo(map);
  }
  return layers[i];
}

function showFrame(i) {
  layers.forEach((l) => l && l.setOpacity(0));
  frameLayer(i).setOpacity(0.85);
  index = i;
  $('radar-slider').value = i;
  const time = new Date(frames[i].time * 1000);
  const mins = Math.max(0, Math.round((Date.now() - time) / 60000));
  $('radar-time').textContent = `${time.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${mins < 6 ? 'now' : mins + ' min ago'}`;
}

function setPlaying(on) {
  clearInterval(timer);
  timer = null;
  $('radar-toggle').textContent = on ? 'Pause' : 'Play';
  if (!on) return;
  frames.forEach((_, i) => frameLayer(i)); // preload once so playback doesn't flicker
  timer = setInterval(() => showFrame((index + 1) % frames.length), FRAME_MS);
}

async function loadFrames() {
  try {
    frames = (await fetchRadarFrames()).slice(-MAX_FRAMES);
    if (!frames.length) throw new Error('no frames');
    const slider = $('radar-slider');
    slider.max = frames.length - 1;
    slider.disabled = false;
    $('radar-toggle').disabled = false;
    showFrame(frames.length - 1); // start on the latest frame, not animating
  } catch {
    $('radar-time').textContent = 'Unavailable';
  }
}

function build(place) {
  map = L.map('map', { zoomControl: false, attributionControl: false, minZoom: 3, maxZoom: 9, zoomSnap: 0.5 });
  L.tileLayer(`${ESRI}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 9 }).addTo(map);
  map.createPane('labels').style.zIndex = 650;
  map.getPane('labels').style.pointerEvents = 'none';
  L.tileLayer(`${ESRI}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, { pane: 'labels', maxZoom: 9 }).addTo(map);
  marker = L.circleMarker([place.lat, place.lon], { radius: 7, color: '#fff', weight: 2, fillColor: '#1d5f7d', fillOpacity: 1 })
    .bindTooltip(label(place.name), { permanent: true, direction: 'top', offset: [0, -8], className: 'pin-label' })
    .addTo(map);

  $('radar-toggle').addEventListener('click', () => setPlaying(!timer));
  $('radar-slider').addEventListener('input', (e) => { setPlaying(false); showFrame(Number(e.target.value)); });
  $('radar-locate').addEventListener('click', () => map.setView(home, HOME_ZOOM));
  loadFrames();
}

export function showRadar(place) {
  const moved = !home || home[0] !== place.lat || home[1] !== place.lon;
  home = [place.lat, place.lon];
  if (!map) build(place);
  if (moved) {
    marker.setLatLng(home).setTooltipContent(label(place.name));
    map.setView(home, HOME_ZOOM);
  }
  map.invalidateSize();
}

export const pauseRadar = () => frames.length && setPlaying(false);
