// Photographic scene: real Earth imagery, real sky and Milky Way photos, lensing and water effects.
import '@fontsource/italiana';

const FRAG = `
precision highp float;
uniform vec2 uRes; uniform sampler2D tEarth, tLights, tClouds, tDay, tNight;
uniform float uTime, uCam, uLon, uLat, uNight, uPass, uHole, uGlow, uCover, uRain, uYaw, uPitch;
uniform vec3 uTouch, uRip[3];
const float PI = 3.14159265;

vec2 equi(vec3 d){ return vec2(atan(d.x, -d.z) / (2. * PI) + .5, asin(clamp(d.y, -1., 1.)) / PI + .5); }

vec3 globe(vec2 p){
  vec3 ro = vec3(0, 0, uCam), rd = normalize(vec3(p, -1.8));
  float b = dot(ro, rd), disc = b * b - dot(ro, ro) + 1., near = length(ro - rd * b);
  vec3 L = normalize(mix(vec3(.7, .35, .55), vec3(-.8, .2, -.45), uNight));
  vec3 space = texture2D(tNight, equi(rd)).rgb * .45;
  float halo = exp(-max(near - 1., 0.) * 22.) * smoothstep(-.5, .8, dot(normalize(ro - rd * b), L));
  space += vec3(.3, .6, 1.) * halo;
  if (disc < 0.) return space;
  vec3 n = ro + rd * (-b - sqrt(disc));
  float cl = cos(uLat), sl = sin(uLat), co = cos(uLon), so = sin(uLon);
  vec3 e = vec3(n.x, n.y * cl + n.z * sl, n.z * cl - n.y * sl);
  e = vec3(e.x * co + e.z * so, e.y, e.z * co - e.x * so);
  vec2 uv = vec2(atan(e.x, e.z) / (2. * PI) + .5, asin(clamp(e.y, -1., 1.)) / PI + .5);
  vec2 cuv = uv + vec2(uTime * .0012, 0.);
  float sun = dot(n, L), day = smoothstep(-.12, .3, sun);
  float cloud = texture2D(tClouds, cuv).r;
  vec3 land = texture2D(tEarth, uv).rgb;
  float sea = smoothstep(.02, .1, land.b - land.r);
  vec3 c = land * (.03 + 1.15 * max(sun, 0.)) * (1. - .35 * texture2D(tClouds, cuv + vec2(.0025, -.0015)).r);
  c += vec3(1., .85, .6) * pow(max(dot(reflect(-L, n), -rd), 0.), 60.) * sea * .8;
  c = mix(c, vec3(1., .98, .95) * (.02 + max(sun, 0.) * 1.05), cloud);
  c += texture2D(tLights, uv).rgb * (1. - day) * 1.6 * (1. - cloud * .8);
  float rim = pow(1. - max(dot(n, -rd), 0.), 3.);
  c = mix(c, vec3(1., .5, .25), rim * smoothstep(.25, 0., abs(sun)) * .5);
  return c + vec3(.3, .6, 1.) * rim * day * .9;
}

vec3 sky(vec2 p){
  vec2 d = p - uTouch.xy; float r = length(d);
  float ang = uTouch.z * exp(-r * r * 14.) * .45 * uNight;
  p = uTouch.xy + mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * d;
  float R = uHole * .16, l = length(p) + .001;
  if (uHole > 0.) {
    float a = R * R * 2. / (l * l) + uHole * uHole * .5 / (l + .15);
    p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p * (1. - min(R * R / (l * l), .98) + pow(uHole, 4.) * 6.);
  }
  float roll = uNight * .55;
  vec2 q = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * p;
  vec3 v = normalize(vec3(q, -1.05));
  float pit = mix(uPitch, .12, uNight), yaw = mix(uYaw, 0., uNight) + uTime * .004;
  v = vec3(v.x, v.y * cos(pit) - v.z * sin(pit), v.z * cos(pit) + v.y * sin(pit));
  v = vec3(v.x * cos(yaw) - v.z * sin(yaw), v.y, v.x * sin(yaw) + v.z * cos(yaw));
  vec2 uv = equi(v);
  vec3 col;
  if (uNight > .5) {
    vec3 raw = texture2D(tNight, uv).rgb;
    vec2 px = vec2(2.5 / 4096., 2.5 / 2048.);
    vec3 around = (texture2D(tNight, uv + vec2(px.x, 0.)).rgb + texture2D(tNight, uv - vec2(px.x, 0.)).rgb
                 + texture2D(tNight, uv + vec2(0., px.y)).rgb + texture2D(tNight, uv - vec2(0., px.y)).rgb) * .25;
    float star = smoothstep(.12, .4, dot(raw - around, vec3(.33)));
    float phase = uv.x * 1900. + sin(uv.y * 1300.) * 4.;
    col = pow(raw, vec3(1.2)) * 1.15;
    col += col * star * pow(max(sin(uTime * .9 + phase), 0.), 8.) * 1.3;
  } else {
    col = texture2D(tDay, uv).rgb;
    col = mix(col, vec3(dot(col, vec3(.3, .55, .15))) * .72, uCover);
    float x = (p.x + p.y * .18) * 110., s = fract(sin(floor(x)) * 437.5);
    col += uRain * step(.9, s) * smoothstep(.85, 1., fract(p.y * 2.5 + uTime * 3.5 + s * 9.)) * .22;
  }
  if (uHole > 0.) {
    col *= smoothstep(R, R * 1.15, l) * (1. - smoothstep(.75, 1., uHole));
    col += vec3(1., .66, .35) * exp(-abs(l - R * 1.2) * 60.) * min(uHole * 2., 1.) * (1. - uHole * .5);
  }
  return col;
}

void main(){
  vec2 p = (gl_FragCoord.xy - .5 * uRes) / uRes.y;
  float m = smoothstep(.35, .8, uPass);
  vec3 col = m < 1. ? globe(p * 1.15) : vec3(0);
  if (m > 0.) col = mix(col, sky(p * (1. + (1. - uPass) * .6)), m);
  float env = sin(PI * clamp(uPass, 0., 1.));
  if (env > .001) {
    for (int i = 0; i < 3; i++){
      float k = float(i), z = fract(uPass * 1.6 + k / 3.);
      float c = texture2D(tClouds, p * (1.15 - z) * .22 + vec2(.19 + k * .27, .55 + k * .11)).r;
      c = smoothstep(.12, .85, c) * smoothstep(0., .3, z) * (1. - smoothstep(.7, 1., z)) * env;
      col = mix(col, mix(vec3(.82, .87, .95), vec3(1., .93, .8), p.y + .5) * (1. - uNight * .85), c);
    }
    col += vec3(1., .7, .38) * exp(-length(p - vec2(.28, .4)) * 3.5) * env * .45 * (1. - uNight);
  }
  float g = exp(-length(p - vec2(.2, .45)) * 1.6);
  col += vec3(1., .82, .55) * uGlow * (g * 1.1 + .25);
  gl_FragColor = vec4(col * (1. - .22 * dot(p, p)), 1.);
}`;

const CSS = `
#sky, #fx { display: none; }
#gl { position: fixed; inset: 0; width: 100%; height: 100%; transition: opacity .8s; }
#app, #tabs, #theme { transition: opacity 1s, filter 1s, transform 1.1s cubic-bezier(.2,.8,.2,1); }
body.cine #app, body.cine #tabs, body.cine #theme { opacity: 0; filter: blur(14px); transform: translateY(24px); pointer-events: none; }
#theme { position: fixed; z-index: 700; right: 18px; top: calc(env(safe-area-inset-top, 0px) + 14px); width: 68px; height: 34px; border-radius: 20px; border: 1px solid rgba(255,255,255,.4); background: rgba(10,20,45,.35); }
#theme::after { content: "☀"; position: absolute; top: 3px; left: 3px; width: 26px; height: 26px; line-height: 26px; border-radius: 50%; background: #ffd45e; color: #5a3b00; transition: transform .5s cubic-bezier(.34,1.56,.64,1); }
#theme.night::after { content: "☾"; transform: translateX(34px); background: #e8ecff; color: #141e4a; }
body[data-tab="radar"] #theme { display: none; }
#view-forecast, #view-places { padding-top: calc(env(safe-area-inset-top, 0px) + 62px); text-shadow: 0 1px 16px rgba(0,8,24,.65); }
.temp, h1, .place, .wordmark, .facts dd { font-family: Italiana, Didot, serif !important; font-weight: 400 !important; }
#view-places.enter > * { animation: flip .9s cubic-bezier(.2,.8,.2,1) backwards; }
#view-places.enter > :nth-child(2n) { animation-delay: .12s; }
@keyframes flip { from { opacity: 0; transform: perspective(700px) rotateX(-85deg) translateY(50px); } }
.missing { position: fixed; z-index: 800; left: 16px; right: 16px; top: 70px; padding: 14px; border-radius: 14px; background: #7a1f1f; color: #fff; }
`;

const FILES = { tEarth: ['earth', 4096], tLights: ['lights', 2048], tClouds: ['clouds', 2048], tDay: ['day', 4096], tNight: ['night', 4096] };
const PIXEL_KEY = 'halcyon:pixel', THEME_KEY = 'halcyon:theme';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* ignore */ } };

const S = { cam: 4.6, lon: 0, lat: 0.3, night: 0, pass: 0, hole: 0, glow: 0, cover: 0, rain: 0 };
let gl, canvas, button, prog;
let pixel = read(PIXEL_KEY) === '1', paused = false, onMap = false, ready = false;
let seq = 0, speed = 1, time = 0, last = 0, ripples = [], view = { yaw: 0, pitch: 0.45 };
const touch = { x: 0, y: 0, on: false, s: 0 };
const loc = (n) => gl.getUniformLocation(prog, n);

function tween(id, ms, to) {
  const from = {};
  for (const k in to) from[k] = S[k];
  return new Promise((done, stop) => {
    let t = 0, prev = performance.now();
    const tick = (now) => {
      if (id !== seq) return stop(new Error('cancelled'));
      t = Math.min(1, t + (Math.max(0, now - prev) * speed) / (reduced ? 1 : ms));
      prev = now;
      const e = t * t * (3 - 2 * t);
      for (const k in to) S[k] = from[k] + (to[k] - from[k]) * e;
      if (t < 1) requestAnimationFrame(tick); else done();
    };
    requestAnimationFrame(tick);
  });
}

async function sequence(run, cinematic = true) {
  const id = ++seq;
  Object.assign(S, { hole: 0, glow: 0 });
  Object.assign(canvas.style, { opacity: 1, zIndex: '' });
  speed = 1;
  paused = false;
  document.body.classList.toggle('cine', cinematic);
  try {
    await run((ms, to) => tween(id, ms, to));
    document.body.classList.remove('cine');
  } catch (e) { if (e.message !== 'cancelled') throw e; }
}

function home() {
  try {
    const p = JSON.parse(read('halcyon:v1')).current;
    return { lon: (p.lon * Math.PI) / 180, lat: (p.lat * Math.PI) / 180 };
  } catch { return { lon: 1.57, lat: 0.4 }; }
}

const intro = () => sequence(async (go) => {
  const h = home();
  Object.assign(S, { pass: 0, cam: 4.6, lon: h.lon - 3.5, lat: 0.25 });
  await go(4200, { lon: h.lon, lat: h.lat, cam: 3 });
  await go(2000, { cam: 1.5 });
  await go(3400, { cam: 1.08, pass: 1 });
});

const toNight = () => sequence(async (go) => {
  const h = home();
  Object.assign(S, { lon: h.lon, lat: h.lat });
  await go(2600, { pass: 0, cam: 3.2 });
  await go(2800, { night: 1, lon: h.lon + Math.PI * 2 });
  await go(3200, { pass: 1, cam: 1.08 });
});

const toDay = () => sequence(async (go) => {
  S.pass = 1;
  await go(3200, { hole: 1 });
  await go(1100, { glow: 1 });
  Object.assign(S, { night: 0, hole: 0 });
  await go(2200, { glow: 0 });
});

const toMap = () => sequence(async (go) => {
  const h = home();
  canvas.style.zIndex = 550;
  Object.assign(S, { lon: h.lon - 0.8, lat: h.lat * 0.6 });
  await go(1200, { pass: 0, cam: 3 });
  await go(1400, { cam: 1.35, lon: h.lon, lat: h.lat });
  canvas.style.opacity = 0;
  await go(850, {});
  paused = true;
}, false);

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.033));
  last = now;
  if (!ready || paused || document.hidden) return;
  time += dt;
  if (S.pass < 0.3) S.lon += dt * 0.03;
  touch.s += ((touch.on ? 1 : 0) - touch.s) * Math.min(1, dt * 6);
  ripples = ripples.filter((r) => (r.age += dt) < 1.6);
  const set = (n, v) => gl.uniform1f(loc(`u${n}`), v);
  set('Time', time % 1500); set('Yaw', view.yaw); set('Pitch', view.pitch);
  for (const k in S) set(k[0].toUpperCase() + k.slice(1), S[k]);
  gl.uniform2f(loc('uRes'), canvas.width, canvas.height);
  gl.uniform3f(loc('uTouch'), touch.x, touch.y, touch.s);
  for (let i = 0; i < 3; i++) {
    const r = ripples[i];
    gl.uniform3f(loc(`uRip[${i}]`), r ? r.x : 0, r ? r.y : 0, r ? r.age : 9);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function resize() {
  const scale = pixel ? 0.2 : Math.min(devicePixelRatio || 1, 2) * 0.7;
  canvas.width = Math.round(innerWidth * scale);
  canvas.height = Math.round(innerHeight * scale);
  canvas.style.imageRendering = pixel ? 'pixelated' : 'auto';
  gl.viewport(0, 0, canvas.width, canvas.height);
}

function bindInput() {
  const at = (x, y) => Object.assign(touch, { x: (x - innerWidth / 2) / innerHeight, y: (innerHeight / 2 - y) / innerHeight });
  const down = (e) => {
    if (document.body.classList.contains('cine')) speed = 3;
    at(e.clientX, e.clientY);
    touch.on = true;
    ripples = [...ripples.slice(-2), { x: touch.x, y: touch.y, age: 0 }];
  };
  addEventListener('pointerdown', down);
  addEventListener('pointermove', (e) => touch.on && at(e.clientX, e.clientY));
  addEventListener('touchmove', (e) => { touch.on = true; at(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
  for (const type of ['pointerup', 'touchend']) addEventListener(type, () => { touch.on = false; });
  addEventListener('resize', resize);
}

// Point the camera near the sun in the sky photo, wherever it is.
function findSun(img) {
  const g = Object.assign(document.createElement('canvas'), { width: 256, height: 128 }).getContext('2d');
  g.drawImage(img, 0, 0, 256, 128);
  const d = g.getImageData(0, 0, 256, 64).data;
  let best = 0, at = 0;
  for (let i = 0; i < d.length; i += 4) {
    const v = d[i] + d[i + 1] + d[i + 2];
    if (v > best) { best = v; at = i / 4; }
  }
  view = { yaw: ((at % 256) / 256 - 0.5) * 6.283 - 0.25, pitch: Math.min(0.9, Math.max(0.2, (0.5 - Math.floor(at / 256) / 128) * 3.14159 - 0.3)) };
}

function load(uniform, unit) {
  const [name, width] = FILES[uniform];
  return new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const w = Math.min(width, gl.getParameter(gl.MAX_TEXTURE_SIZE));
      const c = Object.assign(document.createElement('canvas'), { width: w, height: w / 2 });
      c.getContext('2d').drawImage(img, 0, 0, w, w / 2);
      if (name === 'day') findSun(img);
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c);
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(loc(uniform), unit);
      done();
    };
    img.onerror = () => fail(new Error(`Missing image: public/sky/${name}.jpg`));
    img.src = `sky/${name}.jpg`;
  });
}

export function initSky(el) {
  canvas = el;
  gl = el.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return;
  prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }'], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  S.night = read(THEME_KEY) === 'night' ? 1 : 0;
  button = Object.assign(document.createElement('button'), { id: 'theme', type: 'button', className: S.night ? 'night' : '' });
  button.setAttribute('aria-label', 'Switch day and night');
  button.addEventListener('click', () => {
    if (!ready) return;
    const night = !button.classList.contains('night');
    button.classList.toggle('night', night);
    write(THEME_KEY, night ? 'night' : 'day');
    if (night) toNight(); else toDay();
  });
  document.body.appendChild(button);
  resize();
  bindInput();
  document.body.classList.add('cine');
  requestAnimationFrame(frame);
  Promise.all(Object.keys(FILES).map(load))
    .then(() => { ready = true; intro(); })
    .catch((e) => {
      document.body.classList.remove('cine');
      document.body.appendChild(Object.assign(document.createElement('p'), { className: 'missing', textContent: e.message }));
    });
}

export function setSky(name) {
  S.cover = { cloud: 0.35, rain: 0.65, storm: 0.85, snow: 0.45, fog: 0.6 }[name] ?? 0;
  S.rain = name === 'rain' || name === 'storm' ? 1 : 0;
}

export const isPixel = () => pixel;

export function setPixel(on) {
  pixel = on;
  write(PIXEL_KEY, on ? '1' : '0');
  if (gl) resize();
}

export function pauseSky(map) {
  document.body.dataset.tab = map ? 'radar' : '';
  if (!ready || map === onMap) return;
  onMap = map;
  if (map) toMap();
  else sequence(async () => { S.pass = 1; S.cam = 1.08; }, false);
}