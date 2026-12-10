// Pure render functions: data in, HTML string out.
import { icon, describe } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const deg = (n) => `${Math.round(n)}°`;
const hour = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric' }).toLowerCase();
const clock = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const weekday = (iso, i) => (i === 0 ? 'Today' : new Date(iso + 'T12:00').toLocaleDateString([], { weekday: 'long' }));

export function forecastView(place, data, units) {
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
    return `<li><span>${i === 0 ? 'Now' : hour(t)}</span>${icon(data.hourly.weather_code[k], data.hourly.is_day[k])}<b>${deg(data.hourly.temperature_2m[k])}</b><small>${rain >= 20 ? rain + '%' : ''}</small></li>`;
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
    <header class="hero">
      <p class="place">${esc(place.name)}<span>${esc(place.region || '')}</span></p>
      <p class="temp">${Math.round(c.temperature_2m)}<sup>°</sup></p>
      <p class="cond">${icon(c.weather_code, c.is_day)}${describe(c.weather_code, c.is_day)}
        <span>H ${deg(d.temperature_2m_max[0])} · L ${deg(d.temperature_2m_min[0])}</span></p>
    </header>
    <ol class="hours" aria-label="Next 24 hours">${hours}</ol>
    <h2>Next 7 days</h2>
    <ul class="days">${days}</ul>
    <h2>Right now</h2>
    <dl class="facts">${facts}</dl>`;
}

export function placesView(state, results, message = '') {
  const row = (p, action) => `<li><button type="button" data-${action}="${p.lat},${p.lon}" data-name="${esc(p.name)}" data-region="${esc(p.region || '')}">
      <b>${esc(p.name)}</b><small>${esc(p.region || '')}</small></button>
      ${action === 'pick' ? '' : `<button type="button" class="ghost" data-remove="${p.lat},${p.lon}" aria-label="Remove ${esc(p.name)}">Remove</button>`}</li>`;
  return `
    <h1>Places</h1>
    <div class="search"><input id="q" type="search" placeholder="Search a city" autocomplete="off" /><button id="search-btn" type="button">Search</button></div>
    <button id="locate" class="wide" type="button">Use my location</button>
    ${message ? `<p class="note">${esc(message)}</p>` : ''}
    ${results.length ? `<ul class="list">${results.map((p) => row(p, 'pick')).join('')}</ul>` : ''}
    <h2>Saved</h2>
    ${state.places.length ? `<ul class="list">${state.places.map((p) => row(p, 'open')).join('')}</ul>` : '<p class="note">Search for a city and tap it to save it here.</p>'}
    <h2>Units</h2>
    <div class="seg" role="group" aria-label="Units">
      <button type="button" data-units="metric" class="${state.units === 'metric' ? 'on' : ''}">°C · km/h</button>
      <button type="button" data-units="imperial" class="${state.units === 'imperial' ? 'on' : ''}">°F · mph</button>
    </div>`;
}

export const errorView = (msg) => `<div class="empty"><h1>Can't load the forecast</h1><p>${esc(msg)}</p><button id="retry" class="wide" type="button">Try again</button></div>`;
export const loadingView = () => '<div class="empty"><p>Loading forecast</p></div>';
