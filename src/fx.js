// Ambient weather particles with simple physics: gravity, air drag,
// and a "gravity well" that pulls particles toward your finger.

const KINDS = {
  rain:  { n: 110, g: 1500, drag: 1.4, wind: -150, size: [1, 1.6], alpha: 0.55, color: '200,225,255', shape: 'streak' },
  storm: { n: 150, g: 2000, drag: 1.4, wind: -300, size: [1, 1.8], alpha: 0.6,  color: '200,215,255', shape: 'streak' },
  snow:  { n: 85,  g: 60,   drag: 1.2, wind: 10,   size: [1.5, 4], alpha: 0.85, color: '255,255,255', shape: 'dot', sway: 14 },
  sun:   { n: 26,  g: -4,   drag: 1.5, wind: 0,    size: [1.5, 3.5], alpha: 0.6, color: '255,236,170', shape: 'glow', sway: 10 },
  moon:  { n: 34,  g: 0,    drag: 1.5, wind: 0,    size: [1, 2.2], alpha: 0.9, color: '255,255,255', shape: 'dot', twinkle: true },
  cloud: { n: 22,  g: -3,   drag: 1.5, wind: 6,    size: [2, 4], alpha: 0.35, color: '255,255,255', shape: 'glow', sway: 8 },
  fog:   { n: 22,  g: -3,   drag: 1.5, wind: 6,    size: [2, 4], alpha: 0.25, color: '255,255,255', shape: 'glow', sway: 8 },
};
const RADIUS = 230; // reach of the gravity well, in px
const PULL = 2600;  // strength of the well

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pull = { x: 0, y: 0, on: false, s: 0 };
const rand = (a, b) => a + Math.random() * (b - a);
let canvas, ctx, w = 0, h = 0, cfg = KINDS.sun, parts = [];
let last = 0, time = 0, running = false, paused = false;

function spawn(initial) {
  return {
    x: rand(0, w),
    y: initial ? rand(0, h) : cfg.g >= 0 ? -20 : h + 20,
    vx: cfg.wind / cfg.drag,
    vy: (cfg.g / cfg.drag) * rand(0.8, 1.1),
    r: rand(...cfg.size),
    ph: rand(0, 6.28),
  };
}

function step(p, dt) {
  const sway = cfg.sway ? Math.sin(time * 1.3 + p.ph) * cfg.sway : 0;
  p.vx += (cfg.wind + sway - p.vx * cfg.drag) * dt;
  p.vy += (cfg.g - p.vy * cfg.drag) * dt; // terminal speed = g / drag

  if (pull.s > 0.02) {
    const dx = pull.x - p.x, dy = pull.y - p.y, d = Math.hypot(dx, dy);
    if (d < RADIUS && d > 1) {
      const k = (1 - d / RADIUS) * pull.s, a = PULL * k;
      p.vx += ((dx / d) * a - (dy / d) * a * 0.5) * dt; // pull inward + a little swirl
      p.vy += ((dy / d) * a + (dx / d) * a * 0.5) * dt;
      const damp = 1 - Math.min(1, 2.5 * k * dt);
      p.vx *= damp;
      p.vy *= damp;
    }
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (p.y > h + 30) { p.y = -30; p.x = rand(0, w); }
  else if (p.y < -30) { p.y = h + 30; p.x = rand(0, w); }
  if (p.x < -30) p.x = w + 30;
  else if (p.x > w + 30) p.x = -30;
}

function draw(p) {
  const a = cfg.alpha * (cfg.twinkle ? 0.5 + 0.5 * Math.sin(time * 2 + p.ph) : 1);
  ctx.fillStyle = ctx.strokeStyle = `rgba(${cfg.color},${a})`;
  if (cfg.shape === 'streak') {
    ctx.lineWidth = p.r;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.022, p.y - p.vy * 0.022);
    ctx.stroke();
    return;
  }
  if (cfg.shape === 'glow') {
    ctx.fillStyle = `rgba(${cfg.color},${a * 0.25})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * 3, 0, 6.283);
    ctx.fill();
    ctx.fillStyle = `rgba(${cfg.color},${a})`;
  }
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.r, 0, 6.283);
  ctx.fill();
}

function well() {
  const g = ctx.createRadialGradient(pull.x, pull.y, 0, pull.x, pull.y, RADIUS * 0.7);
  g.addColorStop(0, `rgba(255,255,255,${0.16 * pull.s})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(pull.x - RADIUS, pull.y - RADIUS, RADIUS * 2, RADIUS * 2);
}

function frame(now) {
  if (!running) return;
  requestAnimationFrame(frame);
  if (paused || document.hidden) { last = now; return; }
  const dt = Math.min((now - last) / 1000, 0.033);
  last = now;
  time += dt;
  pull.s += ((pull.on ? 1 : 0) - pull.s) * Math.min(1, 8 * dt); // ease the well in and out
  ctx.clearRect(0, 0, w, h);
  if (pull.s > 0.02) well();
  for (const p of parts) { step(p, dt); draw(p); }
}

function resize() {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  w = innerWidth;
  h = innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function bind() {
  const at = (x, y, on) => Object.assign(pull, { x, y, on });
  const touch = (e) => { const f = e.touches[0]; if (f) at(f.clientX, f.clientY, true); };
  const release = () => { pull.on = false; };
  addEventListener('touchstart', touch, { passive: true });
  addEventListener('touchmove', touch, { passive: true });
  addEventListener('touchend', release, { passive: true });
  addEventListener('touchcancel', release, { passive: true });
  addEventListener('mousedown', (e) => at(e.clientX, e.clientY, true));
  addEventListener('mousemove', (e) => pull.on && at(e.clientX, e.clientY, true));
  addEventListener('mouseup', release);
  addEventListener('resize', resize);
}

export function initFx(el) {
  if (reduced || !el) return;
  canvas = el;
  ctx = el.getContext('2d');
  resize();
  bind();
  running = true;
  requestAnimationFrame(frame);
}

export function setWeatherFx(kind) {
  if (!ctx) return;
  cfg = KINDS[kind] || KINDS.sun;
  parts = Array.from({ length: cfg.n }, () => spawn(true));
}

export function pauseFx(on) {
  paused = on;
  if (on && ctx) ctx.clearRect(0, 0, w, h);
}

// Number rolls up to its value with a strong ease-out.
export function countUp(el, to, ms = 900) {
  if (!el) return;
  if (reduced) { el.textContent = to; return; }
  const start = performance.now();
  const tick = (now) => {
    const p = Math.min(1, (now - start) / ms);
    el.textContent = Math.round(to * (1 - (1 - p) ** 4));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Rubber-band pull-down: resistance grows with distance, springs back on release.
export function elasticPull(el, onRelease, threshold = 55) {
  let y0 = null, dy = 0;
  el.addEventListener('touchstart', (e) => {
    y0 = el.scrollTop <= 0 ? e.touches[0].clientY : null;
    dy = 0;
    el.style.transition = 'none';
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (y0 === null) return;
    const raw = e.touches[0].clientY - y0;
    if (raw <= 0) { dy = 0; el.style.transform = ''; return; }
    dy = raw ** 0.8;
    el.style.transform = `translateY(${dy}px) scale(${1 + dy / 1200})`;
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  const end = () => {
    if (y0 === null) return;
    el.style.transition = 'transform .7s cubic-bezier(.34,1.56,.64,1)';
    el.style.transform = '';
    if (dy > threshold) onRelease();
    y0 = null;
  };
  el.addEventListener('touchend', end, { passive: true });
  el.addEventListener('touchcancel', end, { passive: true });
}