// Network layer: every remote call lives here. No API keys required.
const FORECAST = 'https://api.open-meteo.com/v1/forecast';
const GEOCODE = 'https://geocoding-api.open-meteo.com/v1/search';
const RADAR = 'https://api.rainviewer.com/public/weather-maps.json';

async function getJson(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Request failed (${res.status})`);
  return res.json();
}

export function fetchForecast({ lat, lon }, units) {
  const imperial = units === 'imperial';
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    timezone: 'auto',
    forecast_days: 7,
    temperature_unit: imperial ? 'fahrenheit' : 'celsius',
    wind_speed_unit: imperial ? 'mph' : 'kmh',
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,pressure_msl',
    hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max',
  });
  return getJson(`${FORECAST}?${params}`).then((d) => {
    if (!d?.current || !d?.daily || !d?.hourly) throw new Error('Unexpected response');
    return d;
  });
}

export async function searchPlaces(query) {
  const params = new URLSearchParams({ name: query.trim().slice(0, 60), count: 6, language: 'en' });
  const data = await getJson(`${GEOCODE}?${params}`);
  return (data.results || []).map((r) => ({
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

export async function fetchRadarFrames() {
  const data = await getJson(RADAR);
  const frames = data.radar?.past || []; // free tier: past 2 hours only
  return frames.map((f) => ({ time: f.time, url: `${data.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png` }));
}
