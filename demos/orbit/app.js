const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const PEOPLE = { Ana: '#ff7a59', Leo: '#4fb8ff', Sam: '#8a5cff', Mia: '#2fbf8f' };
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const COLUMNS = { todo: 'To do', doing: 'Doing', done: 'Done' };
let nextId = 7;
const tasks = [
  { id: 1, title: 'Landing page copy', who: 'Ana', col: 'todo', start: 2, days: 2 },
  { id: 2, title: 'Invoice flow', who: 'Leo', col: 'todo', start: 3, days: 2 },
  { id: 3, title: 'Checkout redesign', who: 'Sam', col: 'doing', start: 0, days: 4 },
  { id: 4, title: 'Email sequence', who: 'Mia', col: 'doing', start: 1, days: 2, blocked: true },
  { id: 5, title: 'Kickoff notes', who: 'Ana', col: 'done', start: 0, days: 1 },
  { id: 6, title: 'Price list update', who: 'Leo', col: 'done', start: 0, days: 2 },
];

/* ---------- board ---------- */
let dragged = null;
function card(task) {
  const node = el('article', `card${task.blocked ? ' blocked' : ''}${task.col === 'done' ? ' done' : ''}`);
  node.draggable = true;
  node.dataset.id = task.id;
  const who = el('span', 'who', task.who[0]);
  who.style.background = PEOPLE[task.who];
  who.title = task.who;
  const flag = el('button', 'flag', '⚑');
  flag.type = 'button';
  flag.setAttribute('aria-pressed', String(Boolean(task.blocked)));
  flag.setAttribute('aria-label', `Blocker on ${task.title}`);
  flag.onclick = () => { task.blocked = !task.blocked; draw(); };
  const move = el('button', 'move', task.col === 'done' ? '↺' : '→');
  move.type = 'button';
  move.setAttribute('aria-label', `Move ${task.title}`);
  move.onclick = () => shift(task, task.col === 'todo' ? 'doing' : task.col === 'doing' ? 'done' : 'todo');
  const meta = el('small', '', task.blocked ? 'Blocked' : `${task.who} · ${DAYS[Math.min(4, task.start + task.days - 1)]}`);
  node.append(el('strong', '', task.title), meta, who, flag, move);
  node.addEventListener('dragstart', (e) => { dragged = task; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(task.id)); node.classList.add('dragging'); });
  node.addEventListener('dragend', () => { dragged = null; node.classList.remove('dragging'); });
  return node;
}

function shift(task, col) {
  if (!task || task.col === col) return;
  const before = new Map([...document.querySelectorAll('.card')].map((n) => [n.dataset.id, n.getBoundingClientRect()]));
  task.col = col;
  if (col === 'done') task.blocked = false;
  draw();
  // Cards glide to their new place.
  document.querySelectorAll('.card').forEach((n) => {
    const a = before.get(n.dataset.id), b = n.getBoundingClientRect();
    if (a && (a.x !== b.x || a.y !== b.y)) n.animate([{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
  });
}

function drawBoard() {
  $('board').replaceChildren(...Object.entries(COLUMNS).map(([key, name]) => {
    const column = el('div', 'col');
    const list = tasks.filter((t) => t.col === key);
    const head = el('h3', '', name);
    head.append(el('span', '', String(list.length)));
    column.append(head, ...list.map(card));
    column.addEventListener('dragover', (e) => { e.preventDefault(); column.classList.add('over'); });
    column.addEventListener('dragleave', (e) => { if (!column.contains(e.relatedTarget)) column.classList.remove('over'); });
    column.addEventListener('drop', (e) => { e.preventDefault(); column.classList.remove('over'); shift(dragged, key); });
    return column;
  }));
}

function drawTimeline() {
  const head = el('div', 'row head');
  head.append(el('span'), ...DAYS.map((d) => el('span', '', d)));
  $('timeline').replaceChildren(head, ...tasks.map((t, i) => {
    const row = el('div', 'row');
    const bar = el('i', t.blocked ? 'blocked' : t.col);
    bar.style.gridColumn = `${t.start + 2} / span ${Math.min(t.days, 5 - t.start)}`;
    bar.style.animationDelay = `${i * 60}ms`;
    bar.style.setProperty('--c', PEOPLE[t.who]);
    bar.textContent = t.who;
    row.append(el('span', '', t.title), bar);
    return row;
  }));
}

/* The Friday update is written from whatever is on the board. */
function reportSections() {
  const list = (filter) => tasks.filter(filter).map((t) => `${t.title} (${t.who})`);
  return [
    ['Done this week', list((t) => t.col === 'done')],
    ['Still moving', list((t) => t.col === 'doing' && !t.blocked)],
    ['Blocked, needs help', list((t) => t.blocked)],
    ['Next up', list((t) => t.col === 'todo' && !t.blocked)],
  ].filter(([, items]) => items.length);
}
function drawReport() {
  const mail = el('div', 'letter');
  mail.append(el('p', 'subject', 'Subject: Friday update'), ...reportSections().flatMap(([title, items]) => {
    const list = el('ul');
    list.append(...items.map((item) => el('li', '', item)));
    return [el('h4', title.startsWith('Blocked') ? 'warn' : '', title), list];
  }));
  const copy = el('button', 'btn small', 'Copy update');
  copy.type = 'button';
  copy.onclick = async () => {
    const text = reportSections().map(([title, items]) => `${title}\n${items.map((i) => `- ${i}`).join('\n')}`).join('\n\n');
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select the text to copy it'; }
  };
  $('report').replaceChildren(mail, copy);
}

function draw() {
  drawBoard();
  drawTimeline();
  drawReport();
  const done = Math.round((tasks.filter((t) => t.col === 'done').length / tasks.length) * 100);
  $('pct').textContent = `${done}%`;
  $('ring').style.strokeDasharray = `${done} 100`;
  const blocked = tasks.filter((t) => t.blocked).length;
  $('badge').textContent = blocked || '';
}

const TITLES = { board: 'This week', timeline: 'Timeline', report: 'Friday update' };
document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => {
  const view = button.dataset.view;
  document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== view));
  $('view-title').textContent = TITLES[view];
  draw();
}));
$('add').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = event.target.querySelector('input');
  const title = input.value.trim();
  if (!title) return;
  const names = Object.keys(PEOPLE);
  tasks.push({ id: nextId, title, who: names[nextId % names.length], col: 'todo', start: 2, days: 2 });
  nextId += 1;
  input.value = '';
  draw();
});

/* ---------- pricing ---------- */
let yearly = false;
function price() {
  const people = Number($('size').value);
  $('size-out').textContent = people;
  document.querySelectorAll('.plans article').forEach((plan) => {
    const per = Number(plan.dataset.per), max = Number(plan.dataset.max || Infinity);
    const total = per * people * (yearly ? 10 : 1);
    plan.classList.toggle('over', people > max);
    plan.querySelector('.price').textContent = `$${total.toLocaleString('en-US')}`;
    plan.querySelector('.note').textContent = people > max ? `Holds up to ${max} people` : per ? `${yearly ? 'a year' : 'a month'} for ${people} ${people === 1 ? 'person' : 'people'}` : 'free, always';
    plan.querySelector('.choose').disabled = people > max;
  });
}
$('size').addEventListener('input', price);
document.querySelectorAll('[data-y]').forEach((b) => b.addEventListener('click', () => {
  yearly = b.dataset.y === '1';
  document.querySelectorAll('[data-y]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  price();
}));
document.querySelectorAll('.choose').forEach((b) => b.addEventListener('click', () => {
  document.querySelectorAll('.choose').forEach((x) => (x.textContent = `Choose ${x.closest('article').querySelector('h3').textContent}`));
  b.textContent = 'Selected ✓';
}));
$('trial').addEventListener('submit', (event) => {
  event.preventDefault();
  $('trial-note').textContent = 'You are on the list. (Demo: nothing was sent.)';
  event.target.reset();
});

const seen = new IntersectionObserver((entries) => entries.forEach((e) => {
  if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
}), { threshold: 0.2 });
document.querySelectorAll('.reveal, .app').forEach((node) => seen.observe(node));
const planet = document.querySelector('.planet');
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  addEventListener('scroll', () => (planet.style.rotate = `${scrollY / 40}deg`), { passive: true });
}
draw();
price();
