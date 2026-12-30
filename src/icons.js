// WMO weather codes -> label + inline SVG icon.
const cloud = '<path d="M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z" transform="translate(0 -3)"/>';
const parts = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  cloud,
  rain: cloud + '<path d="M8 17.5l-1 3M12 17.5l-1 3M16 17.5l-1 3"/>',
  snow: cloud + '<path d="M8 18.5h.01M12 20h.01M16 18.5h.01M10 21h.01M14 21h.01"/>',
  storm: cloud + '<path d="M12.5 15.5l-2 3h3l-2 3"/>',
  fog: '<path d="M4 8h16M3 12h18M5 16h14M8 20h8"/>',
};

function kind(code, isDay) {
  if (code === 0 || code === 1) return isDay ? ['sun', 'Clear'] : ['moon', 'Clear'];
  if (code === 2) return ['cloud', 'Partly cloudy'];
  if (code === 3) return ['cloud', 'Overcast'];
  if (code === 45 || code === 48) return ['fog', 'Fog'];
  if (code >= 51 && code <= 57) return ['rain', 'Drizzle'];
  if (code >= 61 && code <= 67) return ['rain', 'Rain'];
  if (code >= 71 && code <= 77) return ['snow', 'Snow'];
  if (code >= 80 && code <= 82) return ['rain', 'Showers'];
  if (code === 85 || code === 86) return ['snow', 'Snow showers'];
  if (code >= 95) return ['storm', 'Thunderstorm'];
  return ['cloud', 'Cloudy'];
}

export const skyOf = (code, isDay = 1) => kind(code, isDay)[0];
export const describe = (code, isDay = 1) => kind(code, isDay)[1];

export function icon(code, isDay = 1) {
  const [name] = kind(code, isDay);
  return `<svg class="icon icon--${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${parts[name]}</svg>`;
}
