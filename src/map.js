// Live radar: OpenStreetMap-based tiles + animated RainViewer frames.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { fetchRadarFrames } from './api.js';

const FRAME_MS = 600;
let map, marker, layers = [], frames = [], index = 0, timer = null, loaded = false;
const $ = (id) => document.getElementById(id);

function showFrame(i) {
  layers.forEach((l, n) => l.setOpacity(n === i ? 0.7 : 0));
  index = i;
  $('radar-time').textContent = new Date(frames[i].time * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function setPlaying(on) {
  clearInterval(timer);
  timer = on ? setInterval(() => showFrame((index + 1) % frames.length), FRAME_MS) : null;
  $('radar-toggle').textContent = on ? 'Pause' : 'Play';
}

async function loadFrames() {
  try {
    frames = await fetchRadarFrames();
    layers = frames.map((f) => L.tileLayer(f.url, { opacity: 0, maxNativeZoom: 7, maxZoom: 12 }).addTo(map));
    loaded = true;
    showFrame(Math.max(0, frames.findIndex((f) => f.time * 1000 > Date.now()) - 1) || frames.length - 1);
    setPlaying(true);
  } catch {
    $('radar-time').textContent = 'Radar unavailable';
  }
}

export function showRadar(place) {
  const at = [place.lat, place.lon];
  if (!map) {
    map = L.map('map', { zoomControl: false }).setView(at, 6);
    const esri = 'https://server.arcgisonline.com/ArcGIS/rest/services';
    L.tileLayer(`${esri}/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`, {
      attribution: 'Tiles © Esri — Esri, HERE, Garmin, OpenStreetMap contributors', maxZoom: 12,
    }).addTo(map);
    map.createPane('labels').style.zIndex = 650;
    map.getPane('labels').style.pointerEvents = 'none';
    L.tileLayer(`${esri}/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`, { pane: 'labels', maxZoom: 12 }).addTo(map);
    marker = L.circleMarker(at, { radius: 7, color: '#fff', weight: 2, fillColor: '#1d5f7d', fillOpacity: 1 }).addTo(map);
    $('radar-toggle').addEventListener('click', () => loaded && setPlaying(!timer));
    loadFrames();
  } else {
    map.setView(at, map.getZoom());
    marker.setLatLng(at);
    map.invalidateSize();
  }
}

export const pauseRadar = () => loaded && setPlaying(false);
