/* 360° viewer: equirectangular renders drawn with a small WebGL2 shader. */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// Positions are metres in the same coordinates as tools/render.py.
const ROOMS = {
  living: {
    name: 'Living room', note: 'Floor-to-ceiling glazing and room for a full-size sofa.', cam: [3.65, 2.55, 1.45], yaw: -110,
    links: [['kitchen', [7.4, 2.0, 0.9], 'Kitchen'], ['bedroom', [3.2, 4.45, 1.05], 'Bedroom'], ['study', [4.78, 4.45, 1.05], 'Study']],
    info: [[[2.7, 0.05, 1.5], '4.5 m of glazing, floor to ceiling.']],
  },
  kitchen: {
    name: 'Kitchen and dining', note: 'An island with three seats and a table by the window.', cam: [6.55, 2.85, 1.55], yaw: 128,
    links: [['living', [3.4, 2.4, 0.9], 'Living room'], ['study', [4.78, 4.45, 1.05], 'Study']],
    info: [[[7.9, 1.6, 1.0], 'Stone island, 1.7 m long.']],
  },
  bedroom: {
    name: 'Main bedroom', note: 'A double bed, two side tables and a north window.', cam: [3.15, 5.05, 1.5], yaw: -68,
    links: [['living', [3.2, 4.45, 1.0], 'Living room']],
    info: [[[2.0, 7.15, 1.6], 'North-facing window: soft light all day.']],
  },
  study: {
    name: 'Second bedroom', note: 'Set up here as a study.', cam: [5.45, 5.05, 1.5], yaw: 4,
    links: [['living', [4.78, 4.45, 1.0], 'Living room']],
    info: [[[4.2, 6.15, 1.7], 'Open shelving along the west wall.']],
  },
};
const PLAN = { left: -0.3, top: 7.51, width: 10.6, height: 7.82 }; // metres covered by plan.webp

const view = $('#view'), canvas = $('#pano');
const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: false });
const small = Math.min(screen.width, screen.height) < 700;
const state = { room: 'living', yaw: ROOMS.living.yaw, pitch: -6, fov: 82, night: 0, fade: 1, spin: true };
let target = { night: 0 }, textures = {}, dirty = true;

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rad = (d) => (d * Math.PI) / 180;

/* ---------- WebGL ---------- */
let uniforms;
function setup() {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = gl.createProgram();
  gl.attachShader(program, make(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,0,1);}'));
  gl.attachShader(program, make(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec2 v; out vec4 color;
    uniform sampler2D day, night;
    uniform float yaw, pitch, tanHalf, aspect, mixNight, fade;
    void main() {
      vec3 f = vec3(sin(yaw) * cos(pitch), cos(yaw) * cos(pitch), sin(pitch));
      vec3 r = vec3(cos(yaw), -sin(yaw), 0.0);
      vec3 u = cross(r, f);
      vec3 d = normalize(f + r * v.x * tanHalf * aspect + u * v.y * tanHalf);
      vec2 uv = vec2(0.5 + atan(d.x, d.y) / 6.2831853, 0.5 - asin(d.z) / 3.14159265);
      vec3 c = mix(textureLod(day, uv, 0.0).rgb, textureLod(night, uv, 0.0).rgb, mixNight);
      color = vec4(c * fade, 1.0);
    }`));
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  uniforms = Object.fromEntries(['day', 'night', 'yaw', 'pitch', 'tanHalf', 'aspect', 'mixNight', 'fade'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.uniform1i(uniforms.day, 0);
  gl.uniform1i(uniforms.night, 1);
}

function load(room, time) {
  const key = `${room}-${time}`;
  textures[key] ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      resolve(t);
    };
    image.onerror = reject;
    image.src = `assets/pano/${key}${small ? '-sm' : ''}.webp`;
  });
  return textures[key];
}

async function bind(room) {
  const [a, b] = await Promise.all([load(room, 'day'), load(room, 'night')]);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b);
  dirty = true;
}

/* ---------- hotspots and map ---------- */
let spots = [];
function buildSpots() {
  const room = ROOMS[state.room], box = $('#spots');
  box.textContent = '';
  const make = (cls, pos, icon, label, click) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls;
    b.innerHTML = '<i></i><span></span>';
    b.querySelector('i').textContent = icon;
    b.querySelector('span').textContent = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', click);
    box.append(b);
    return { el: b, pos };
  };
  spots = [
    ...room.links.map(([to, pos, label]) => make('spot', pos, '↑', label, () => go(to))),
    ...room.info.map(([pos, text]) => make('spot info', pos, 'i', text, (e) => e.currentTarget.classList.toggle('open'))),
  ];
}

function placeSpots(aspect, tanHalf) {
  const yaw = rad(state.yaw), pitch = rad(state.pitch), cam = ROOMS[state.room].cam;
  const f = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
  const r = [Math.cos(yaw), -Math.sin(yaw), 0];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rows = { '-1': 0, 1: 0 };
  for (const { el, pos } of spots) {
    const d = pos.map((v, i) => v - cam[i]), depth = dot(d, f);
    const x = dot(d, r) / depth / (tanHalf * aspect), y = dot(d, u) / depth / tanHalf;
    const visible = depth > 0 && Math.abs(x) < 0.9 && Math.abs(y) < 0.95;
    const door = !el.classList.contains('info');
    el.style.display = visible || door ? '' : 'none';
    el.classList.toggle('edge', door && !visible);
    if (door) el.firstChild.textContent = visible ? '↑' : dot(d, r) < 0 ? '←' : '→';
    if (visible) {
      // Keep door markers on screen and above the toolbar, which grows to two rows on phones.
      const w = view.clientWidth, h = view.clientHeight, floor = h - $('.hud-bottom').offsetHeight - 60;
      el.style.left = `${Math.max(40, Math.min(w - 40, ((x + 1) / 2) * w))}px`;
      el.style.top = `${Math.min(door ? floor : h, ((1 - y) / 2) * h)}px`;
    } else if (door) {
      // Doors behind you stay on the nearest edge, so there is always a way out.
      const side = dot(d, r) < 0 ? -1 : 1;
      el.style.left = side < 0 ? '46px' : 'calc(100% - 46px)';
      el.style.top = `${44 + 13 * rows[side]++}%`;
    }
  }
}

function placeYou() {
  const [x, y] = ROOMS[state.room].cam, img = $('.map img'), you = $('#you');
  you.style.left = `${img.offsetLeft + ((x - PLAN.left) / PLAN.width) * img.clientWidth}px`;
  you.style.top = `${img.offsetTop + ((PLAN.top - y) / PLAN.height) * img.clientHeight}px`;
}

/* ---------- drawing ---------- */
let last = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (state.spin && !reduced) { state.yaw += dt * 2.4; dirty = true; }
  if (Math.abs(state.night - target.night) > 0.002) { state.night += (target.night - state.night) * Math.min(1, dt * 4); dirty = true; }
  const w = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio)), h = Math.round(canvas.clientHeight * Math.min(2, devicePixelRatio));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); placeYou(); dirty = true; }
  if (!dirty) return;
  dirty = false;
  const aspect = w / h;
  // Keep a comfortable horizontal angle on tall phone screens.
  const tanHalf = Math.tan(rad(state.fov) / 2) / Math.max(1, Math.min(aspect, 1.9)) ** 0.6;
  gl.uniform1f(uniforms.yaw, rad(state.yaw));
  gl.uniform1f(uniforms.pitch, rad(state.pitch));
  gl.uniform1f(uniforms.tanHalf, tanHalf);
  gl.uniform1f(uniforms.aspect, aspect);
  gl.uniform1f(uniforms.mixNight, state.night);
  gl.uniform1f(uniforms.fade, state.fade);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  placeSpots(aspect, tanHalf);
  $('#you').style.setProperty('--yaw', `${rad(state.yaw)}rad`);
}

const tween = (from, to, ms, set) => new Promise((done) => {
  const t0 = performance.now();
  (function step(now) {
    const k = Math.min(1, Math.max(0, (now - t0) / ms));
    set(from + (to - from) * k * k * (3 - 2 * k)); dirty = true;
    k < 1 ? requestAnimationFrame(step) : done();
  })(t0);
});

let moving = false;
async function go(room, instant) {
  if (moving || room === state.room) return;
  moving = true;
  const fov = state.fov;
  const ready = bind.bind(null, room);
  await load(room, 'day');
  if (!instant) await Promise.all([tween(1, 0, 320, (v) => (state.fade = v)), tween(fov, fov - 16, 320, (v) => (state.fov = v))]);
  $('#spots').textContent = '';
  await ready();
  Object.assign(state, { room, yaw: ROOMS[room].yaw, pitch: -6 });
  label();
  if (!instant) await Promise.all([tween(0, 1, 420, (v) => (state.fade = v)), tween(fov + 12, fov, 420, (v) => (state.fov = v))]);
  state.fade = 1; state.fov = fov; dirty = true; moving = false;
}

function label() {
  const room = ROOMS[state.room];
  $('#room-name').textContent = room.name;
  $('#room-note').textContent = room.note;
  $$('#rooms button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.room === state.room)));
  buildSpots();
  placeYou();
}

/* ---------- controls ---------- */
const touch = () => { state.spin = false; };
let drag = null;
view.addEventListener('pointerdown', (e) => {
  if (e.target.closest('button')) return;
  touch(); drag = { x: e.clientX, y: e.clientY }; view.classList.add('drag'); view.setPointerCapture(e.pointerId);
});
view.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const k = state.fov / view.clientHeight;
  state.yaw -= (e.clientX - drag.x) * k;
  state.pitch = Math.max(-60, Math.min(55, state.pitch + (e.clientY - drag.y) * k));
  drag = { x: e.clientX, y: e.clientY }; dirty = true;
});
for (const type of ['pointerup', 'pointercancel']) view.addEventListener(type, () => { drag = null; view.classList.remove('drag'); });
const zoom = (by) => { touch(); state.fov = Math.max(48, Math.min(100, state.fov + by)); dirty = true; };
view.addEventListener('wheel', (e) => { if (e.ctrlKey || document.fullscreenElement) { e.preventDefault(); zoom(e.deltaY * 0.08); } }, { passive: false });
view.addEventListener('keydown', (e) => {
  const moves = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] };
  if (!moves[e.key] || e.target !== view) return;
  e.preventDefault(); touch();
  state.yaw += moves[e.key][0]; state.pitch = Math.max(-60, Math.min(55, state.pitch + moves[e.key][1])); dirty = true;
});
$('#zoom-in').addEventListener('click', () => zoom(-10));
$('#zoom-out').addEventListener('click', () => zoom(10));
$('#full').addEventListener('click', () => (document.fullscreenElement ? document.exitFullscreen() : $('#tour').requestFullscreen?.()));
$$('[data-time]').forEach((b) => b.addEventListener('click', () => {
  target.night = b.dataset.time === 'night' ? 1 : 0;
  $$('[data-time]').forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
}));
for (const [key, room] of Object.entries(ROOMS)) {
  const b = document.createElement('button');
  b.type = 'button'; b.dataset.room = key; b.textContent = room.name.replace(' and dining', '').replace('Main bedroom', 'Bedroom').replace('Second bedroom', 'Study');
  b.addEventListener('click', () => { touch(); go(key); });
  $('#rooms').append(b);
}
$$('[data-go]').forEach((b) => b.addEventListener('click', () => {
  $('#tour').scrollIntoView();
  go(b.dataset.go, true);
}));

/* ---------- booking form (demo: nothing is sent) ---------- */
const day = $('input[name=day]');
day.min = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
$('#book').addEventListener('submit', (e) => {
  e.preventDefault();
  const data = new FormData(e.currentTarget);
  const when = new Date(`${data.get('day')}T12:00`).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  $('#booked').textContent = `${data.get('name')}, your visit is set for ${when} at ${data.get('time')}. (Demo: nothing was sent.)`;
});

/* ---------- start ---------- */
if (!gl) {
  $('#loading').textContent = 'This tour needs WebGL2, which this browser has turned off.';
} else {
  setup();
  bind(state.room).then(() => {
    $('#loading').classList.add('off');
    label();
    requestAnimationFrame(frame);
    // Fetch the other rooms once the page is idle so moving around is instant.
    setTimeout(() => Object.keys(ROOMS).forEach((r) => { load(r, 'day'); load(r, 'night'); }), 1500);
  });
}
