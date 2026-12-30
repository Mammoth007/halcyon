// Pure render functions: data in, HTML string out.
import { icon, describe } from './icons.js';
import { version } from '../package.json';
import { isPixel } from './sky.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (v) => Number(v) || 0;
const deg = (n) => `${Math.round(n)}°`;
const hour = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric' }).toLowerCase();
const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const weekday = (iso, i) => (i === 0 ? 'Today' : new Date(iso + 'T12:00').toLocaleDateString([], { weekday: 'long' }));

export function forecastView(place, data, units, meta = {}) {
  const c = data.current;
  const speed = units === 'imperial' ? 'mph' : 'km/h';
  const press = units === 'imperial' ? `${(c.pressure_msl * 0.02953).toFixed(2)} inHg` : `${Math.round(c.pressure_msl)} hPa`;
  const d = data.daily;
  const lo = Math.min(...d.temperature_2m_min);
  const span = Math.max(...d.temperature_2m_max) - lo || 1;

  const start = Math.max(0, data.hourly.time.findIndex((t) => t >= data.current.time.slice(0, 13)));
  const hours = data.hourly.time.slice(start, start + 24).map((t, i) => {
    const k = start + i;
    const rain = data.hourly.precipitation_probability[k];
    return `<li${i === 0 ? ' class="now"' : ''}><span>${i === 0 ? 'Now' : hour(t)}</span>${icon(data.hourly.weather_code[k], data.hourly.is_day[k])}<b>${deg(data.hourly.temperature_2m[k])}</b><small>${rain >= 20 ? rain + '%' : ''}</small></li>`;
  }).join('');

  const days = d.time.map((t, i) => {
    const left = ((d.temperature_2m_min[i] - lo) / span) * 100;
    const width = ((d.temperature_2m_max[i] - d.temperature_2m_min[i]) / span) * 100;
    return `<li><span class="day">${weekday(t, i)}</span>${icon(d.weather_code[i])}
      <span class="lo">${deg(d.temperature_2m_min[i])}</span>
      <span class="range"><i style="left:${left}%;width:${Math.max(width, 6)}%"></i></span>
      <span class="hi">${deg(d.temperature_2m_max[i])}</span></li>`;
  }).join('');

  const facts = [
    ['Feels like', deg(c.apparent_temperature)],
    ['Humidity', `${c.relative_humidity_2m}%`],
    ['Wind', `${Math.round(c.wind_speed_10m)} ${speed}`],
    ['Pressure', press],
    ['UV index', Math.round(d.uv_index_max[0])],
    ['Rain chance', `${d.precipitation_probability_max[0] ?? 0}%`],
    ['Sunrise', clock(d.sunrise[0])],
    ['Sunset', clock(d.sunset[0])],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');

  return `
${bannerHtml(meta)}
    <header class="hero rise">
      <p class="place">${esc(place.name)}<span>${esc(place.region || '')}</span></p>
      <p class="temp">${Math.round(c.temperature_2m)}<sup>°</sup></p>
      <p class="temp"><span class="temp-num">${Math.round(c.temperature_2m)}</span><sup>°</sup></p>
      <div class="hero-icon">${icon(c.weather_code, c.is_day)}</div>
      <p class="cond">${describe(c.weather_code, c.is_day)}
        <span>H ${deg(d.temperature_2m_max[0])} · L ${deg(d.temperature_2m_min[0])} · Feels ${deg(c.apparent_temperature)}</span></p>
    </header>
    <ol class="hours rise" style="--i:1" aria-label="Next 24 hours">${hours}</ol>
    <h2>Next 7 days</h2>
    <ul class="days rise" style="--i:2">${days}</ul>
    <h2>Right now</h2>
    <dl class="facts rise" style="--i:3">${facts}</dl>
    ${footHtml(meta)}`;
}

export function placesView(state, results, message = '') {
  const row = (p, action) => `<li><button type="button" data-${action}="${num(p.lat)},${num(p.lon)}" data-name="${esc(p.name)}" data-region="${esc(p.region || '')}">
      <b>${esc(p.name)}</b><small>${esc(p.region || '')}</small></button>
      ${action === 'pick' ? '' : `<button type="button" class="ghost" data-remove="${num(p.lat)},${num(p.lon)}" aria-label="Remove ${esc(p.name)}">Remove</button>`}</li>`;
  return `
    <h1>Places</h1>
    <div class="search"><input id="q" type="search" placeholder="Search a city" autocomplete="off" maxlength="60" enterkeyhint="search" aria-label="Search a city" /><button id="search-btn" type="button">Search</button></div>
    <button id="locate" class="wide" type="button">Use my location</button>
    ${message ? `<p class="note">${esc(message)}</p>` : ''}
    ${results.length ? `<ul class="list">${results.map((p) => row(p, 'pick')).join('')}</ul>` : ''}
    <h2>Saved</h2>
    ${state.places.length ? `<ul class="list">${state.places.map((p) => row(p, 'open')).join('')}</ul>` : '<p class="note">Search for a city and tap it to save it here.</p>'}
    <h2>Units</h2>
    <div class="seg" role="group" aria-label="Units">
      <button type="button" data-units="metric" class="${state.units === 'metric' ? 'on' : ''}">°C · km/h</button>
      <button type="button" data-units="imperial" class="${state.units === 'imperial' ? 'on' : ''}">°F · mph</button>
    </div>
    <h2>Look</h2>
    <div class="seg" role="group" aria-label="Look">
      <button type="button" data-look="real" class="${isPixel() ? '' : 'on'}">Realistic</button>
      <button type="button" data-look="pixel" class="${isPixel() ? 'on' : ''}">Pixel</button>
    </div>
    <h2>About</h2>
    <div class="about">
      <p>Halcyon ${version} · MIT License</p>
      <p>Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (CC BY 4.0). Radar by <a href="https://www.rainviewer.com" target="_blank" rel="noopener noreferrer">RainViewer</a>. Maps © Esri, OpenStreetMap contributors.</p>
      <p>Saved places stay on this phone. Your location is sent only to the weather service to get a forecast.</p>
      <button id="clear-data" class="ghost-btn" type="button">Clear saved data</button>
    </div>`;
}

export const errorView = (msg) => `<div class="empty"><h1>Can't load the forecast</h1><p>${esc(msg)}</p><button id="retry" class="wide" type="button">Try again</button></div>`;
export const loadingView = () => '<div class="empty"><p>Loading forecast</p></div>';

const stamp = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const bannerHtml = (m) => (m.offline ? `<p class="banner" role="status">You're offline. Showing the forecast saved at ${stamp(m.at)}.</p>` : '');
const footHtml = (m) => `<div class="foot rise" style="--i:4"><span>${m.offline ? 'Saved' : 'Updated'} ${stamp(m.at || Date.now())}</span><button id="refresh" type="button">Refresh</button></div>`;

export const welcomeView = () => `
  <div class="welcome">
    <p class="kicker rise" style="--i:0">Live sky · Rain radar</p>
    <h1 class="wordmark" aria-label="Halcyon">${[...'HALCYON'].map((c, i) => `<span style="--n:${i}">${c}</span>`).join('')}</h1>
    <p class="lede rise" style="--i:6">Touch the sky. It pulls back.</p>
    <button id="welcome-locate" class="wide glow rise" style="--i:8" type="button">Use my location</button>
    <button id="welcome-search" class="ghost-btn rise" style="--i:9" type="button">Choose a city instead</button>
    <p class="note rise" style="--i:10">Your location is sent only to the weather service to get your forecast.</p>
  </div>`;
