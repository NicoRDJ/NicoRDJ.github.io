const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const src = n => `assets/renders/${n}.webp`;

const OPTIONS = {
  case: { steel: ['Steel', '#c9ced8', 0], gold: ['Yellow gold', '#d8b47a', 180] },
  dial: { blue: ['Harbour blue', '#22406c', 0], silver: ['Silver', '#dedcd6', 0], green: ['Field green', '#24503f', 0] },
  strap: { brown: ['Tan calf', '#6a3f24', 0], black: ['Black calf', '#17171c', 0], navy: ['Navy calf', '#1d2c4a', 0] },
};
const config = { case: 'steel', dial: 'blue', strap: 'brown' };
for (const [k, v] of new URLSearchParams(location.search)) if (OPTIONS[k]?.[v]) config[k] = v;

/* ---------- the live watch: stacked render layers, hands turned by the clock ---------- */
const layerSources = () => ({
  strap: `l-strap-${config.strap}`, case: `l-case-${config.case}`, dial: `l-dial-${config.dial}-${config.case}`,
  hour: `l-hour-${config.case}`, minute: `l-minute-${config.case}`, second: `l-second-${config.case}`,
});
const watches = $$('[data-watch]').map(el => {
  const imgs = {};
  for (const [k, name] of Object.entries(layerSources())) {
    const img = new Image();
    img.alt = ''; img.src = src(name);
    if (['hour', 'minute', 'second'].includes(k)) img.dataset.hand = k;
    el.append(imgs[k] = img);
  }
  return imgs;
});

function tickTock() {
  const d = new Date();
  const s = d.getSeconds() + (calm ? 0 : Math.floor(d.getMilliseconds() / 125) / 8); // 8 beats a second
  const m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
  for (const w of watches) {
    w.hour.style.transform = `rotate(${h * 30}deg)`;
    w.minute.style.transform = `rotate(${m * 6}deg)`;
    w.second.style.transform = `rotate(${s * 6}deg)`;
  }
  $('#clock').value = d.toLocaleTimeString('en-GB');
  requestAnimationFrame(tickTock);
}
tickTock();

/* ---------- configurator ---------- */
const price = () => 690 + Object.entries(config).reduce((sum, [k, v]) => sum + OPTIONS[k][v][2], 0);
for (const set of $$('fieldset[data-opt]')) {
  const key = set.dataset.opt;
  for (const [value, [name, colour]] of Object.entries(OPTIONS[key])) {
    set.insertAdjacentHTML('beforeend', `<label style="--c:${colour}" title="${name}"><input type="radio" name="${key}" value="${value}" aria-label="${name}"></label>`);
  }
  set.addEventListener('change', e => { config[key] = e.target.value; apply(); });
}
function apply() {
  for (const [key, value] of Object.entries(config)) {
    const set = $(`fieldset[data-opt="${key}"]`);
    $(`input[value="${value}"]`, set).checked = true;
    $('legend b', set).textContent = OPTIONS[key][value][0];
  }
  const names = layerSources();
  for (const w of watches) for (const [k, img] of Object.entries(w)) if (!img.src.endsWith(src(names[k]))) img.src = src(names[k]);
  $('#price').value = `$${price()}`;
}
apply();

$$('[data-look]').forEach(b => b.addEventListener('click', () => {
  [config.case, config.dial, config.strap] = b.dataset.look.split(',');
  apply();
  $('#build').scrollIntoView();
}));
$('#engraving').addEventListener('input', e => ($('#engraved').textContent = e.target.value.toUpperCase() || 'YOUR WORDS HERE'));

let toastTimer;
function toast(text) {
  const t = $('#toast');
  t.textContent = text; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 2400);
}
$('#share').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?${new URLSearchParams(config)}`;
  try { await navigator.clipboard.writeText(url); toast('Link copied'); }
  catch { history.replaceState(null, '', url); toast('Link is in the address bar'); }
});

/* ---------- reservation ---------- */
const dialog = $('#reserve'), rForm = $('#r-form');
$('#form').addEventListener('submit', e => {
  e.preventDefault();
  rForm.hidden = false; $('#r-done').hidden = true;
  $('#summary').textContent = `${OPTIONS.case[config.case][0]} case, ${OPTIONS.dial[config.dial][0].toLowerCase()} dial, ${OPTIONS.strap[config.strap][0].toLowerCase()} strap. $${price()}.`;
  dialog.showModal();
});
rForm.addEventListener('submit', e => {
  e.preventDefault();
  const name = new FormData(rForm).get('name').trim().split(/\s+/)[0];
  const words = $('#engraving').value.trim();
  $('#r-number').textContent = `No. ${String(12 + Math.floor(Math.random() * 480)).padStart(3, '0')} / 500`;
  $('#r-text').textContent = `${name || 'Your'}, this number is yours in the demo.${words ? ` We would engrave “${words}”.` : ''} Nothing was charged.`;
  rForm.reset(); rForm.hidden = true; $('#r-done').hidden = false;
});
dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); });

/* ---------- ticking sound ---------- */
let audio, timer, beat = 0;
$('#tick').addEventListener('click', e => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  e.currentTarget.textContent = on ? 'Stop ticking' : 'Hear it tick';
  clearInterval(timer);
  if (!on) return;
  audio ||= new AudioContext();
  audio.resume();
  timer = setInterval(() => {
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = 'square'; o.frequency.value = beat++ % 2 ? 2300 : 3100;
    g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0001, t + .018);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + .02);
  }, 125);
});

/* ---------- exploded view follows the scroll ---------- */
const canvas = $('#explode'), ctx = canvas.getContext('2d'), frames = [], COUNT = 36;
let shown = 0, target = 0, raf = 0, loaded = false;
function draw() {
  const img = frames[Math.round(Math.min(1, shown / .85) * (COUNT - 1))];
  if (!img?.naturalWidth) return;
  const dpr = Math.min(devicePixelRatio, 2), w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const k = Math.min(w / img.naturalWidth, h / img.naturalHeight) * 1.42;
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, (w - img.naturalWidth * k) / 2, (h - img.naturalHeight * k) / 2, img.naturalWidth * k, img.naturalHeight * k);
}
function step() {
  shown += (target - shown) * (calm ? 1 : .18);
  if (Math.abs(target - shown) < .001) shown = target;
  draw();
  $$('#layers li').forEach((li, i, all) => li.classList.toggle('on', i === Math.min(all.length - 1, Math.floor(shown * all.length))));
  raf = shown === target ? 0 : requestAnimationFrame(step);
}
function load() {
  if (loaded) return;
  loaded = true;
  for (let i = 0; i < COUNT; i++) {
    const img = new Image();
    img.onload = draw;
    img.src = src(`explode-${String(i).padStart(2, '0')}`);
    frames[i] = img;
  }
}
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { load(); o.disconnect(); } }, { rootMargin: '1200px' }).observe(canvas);

const nav = $('.nav'), darks = $$('.hero, .inside, .foot');
function onScroll() {
  const r = $('.inside').getBoundingClientRect();
  target = Math.max(0, Math.min(1, -r.top / (r.height - innerHeight)));
  raf ||= requestAnimationFrame(step);
  nav.classList.toggle('light', !darks.some(s => { const b = s.getBoundingClientRect(); return b.top <= 40 && b.bottom >= 40; }));
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', draw);
onScroll();

const reveal = new IntersectionObserver(es => es.forEach(e => {
  if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
}), { threshold: .12 });
$$('.reveal').forEach(el => reveal.observe(el));
