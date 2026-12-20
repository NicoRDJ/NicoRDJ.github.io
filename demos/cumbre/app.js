const $ = (id) => document.getElementById(id);
const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const TOPICS = {
  hours: ['When are you open?', 'sun'], prices: ['How much is a month?', 'coral'], beginners: ['I never climbed before', 'moss'], gear: ['Can I rent shoes?', 'sky'],
  kids: ['Can my kid come?', 'plum'], freeze: ['Can I pause my membership?', 'coral'], where: ['Where can I park?', 'sky'], groups: ['Do you do birthday parties?', 'sun'],
};

/* ---------- is the gym open right now? (same hours as the FAQ) ---------- */
const hoursFor = (day) => (day === 0 || day === 6 ? [8, 18] : [6, 22]);
function openNow(date = new Date()) {
  const [from, to] = hoursFor(date.getDay());
  const hour = date.getHours() + date.getMinutes() / 60;
  return { open: hour >= from && hour < to, from, to };
}
const status = openNow();
$('open-now').textContent = status.open ? `Open now · until ${status.to}:00` : `Closed now · opens at ${status.from}:00`;
$('open-now').className = status.open ? 'on' : '';

/* ---------- extra cards under some answers ---------- */
const CARDS = {
  prices() {
    const box = el('div', 'tiles');
    for (const [price, name] of [['$9', 'Day pass'], ['$42', 'Monthly'], ['$34', 'Students, monthly']]) {
      const tile = el('div');
      tile.append(el('b', '', price), el('small', '', name));
      box.append(tile);
    }
    return box;
  },
  hours() {
    const box = el('div', 'week');
    const today = new Date().getDay();
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((name, i) => {
      const day = (i + 1) % 7;
      const [from, to] = hoursFor(day);
      const row = el('div', day === today ? 'today' : '');
      row.append(el('span', '', name), el('span', '', `${from}:00 to ${to}:00`));
      box.append(row);
    });
    return box;
  },
  beginners: () => leadForm('Book the intro session', 'We will save you a 45 minute slot.'),
  groups: () => leadForm('Ask for dates', 'Tell us how many of you there are.'),
};

/* A contact form. In the demo it stays in the page: nothing is sent. */
function leadForm(action, hint) {
  const form = el('form', 'lead');
  form.innerHTML = '<input name="name" placeholder="Your name" required aria-label="Your name"><input name="contact" placeholder="Phone or email" required aria-label="Phone or email"><button></button>';
  form.querySelector('button').textContent = action;
  form.prepend(el('small', '', hint));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = form.elements.name.value.trim();
    form.replaceChildren(el('p', 'sent', `Thanks, ${name}. The front desk would get this now. (Demo: nothing was sent.)`));
    scroll();
  });
  return form;
}

const scroll = () => ($('log').scrollTop = $('log').scrollHeight);
function add(className, text) {
  const node = el('div', `msg ${className}`, text);
  $('log').append(node);
  scroll();
  return node;
}

function chips(ids) {
  $('chips').replaceChildren(...ids.map((id) => {
    const button = el('button', '', TOPICS[id][0]);
    button.type = 'button';
    button.onclick = () => ask(TOPICS[id][0]);
    return button;
  }));
}

/* Shows which FAQ entries matched and how strongly, so the answer can be checked. */
function working(matches) {
  const details = el('details', 'how');
  details.append(el('summary', '', 'How I found this'));
  const top = matches[0].score;
  for (const match of matches.slice(0, 3)) {
    const row = el('div');
    const bar = el('i');
    bar.style.width = `${(match.score / top) * 100}%`;
    row.append(el('span', '', match.doc.title), bar, el('small', '', match.score.toFixed(1)));
    details.append(row);
  }
  details.addEventListener('toggle', scroll);
  return details;
}

let search, docs, waiting;
function ask(question) {
  add('me', question);
  const typing = add('bot typing', '');
  typing.innerHTML = '<i></i><i></i><i></i>';
  clearTimeout(waiting);
  waiting = setTimeout(() => {
    document.querySelectorAll('.typing').forEach((t) => t.remove());
    const result = FaqSearch.answer(search, question);
    document.querySelectorAll('.topic').forEach((t) => t.classList.toggle('lit', t.dataset.id === result.doc?.id));
    if (result.type === 'handoff') {
      const bubble = add('bot', 'I do not have that in our FAQ, so I will not guess. Leave your details and a person will answer you.');
      bubble.append(leadForm('Send to the front desk', 'Your question goes with it.'));
      chips(['prices', 'hours', 'beginners']);
    } else {
      const bubble = add('bot', result.doc.answer);
      if (CARDS[result.doc.id]) bubble.append(CARDS[result.doc.id]());
      const source = el('div', 'source');
      source.innerHTML = '<span></span><span class="meter" title="Share of your words found"><i></i></span>';
      source.firstChild.textContent = `From “${result.doc.title}”`;
      source.querySelector('i').style.width = `${result.confidence}%`;
      bubble.append(source, working(search(question)));
      const next = [...result.related.map((d) => d.id), ...Object.keys(TOPICS)].filter((id) => id !== result.doc.id);
      chips([...new Set(next)].slice(0, 3));
    }
    scroll();
  }, 600);
}

function greet() {
  $('log').replaceChildren();
  add('bot', 'Hi! I can answer questions about Cumbre. Grab a hold or type your own question.');
  chips(['prices', 'beginners', 'hours']);
  document.querySelectorAll('.topic').forEach((t) => t.classList.remove('lit'));
}

(async () => {
  docs = await (await fetch('faq.json')).json();
  search = FaqSearch.createIndex(docs);
  $('topics').replaceChildren(...docs.map((doc, i) => {
    const button = el('button', 'topic');
    button.type = 'button';
    button.dataset.id = doc.id;
    button.style.setProperty('--i', i);
    const img = el('img');
    img.src = `img/hold-${TOPICS[doc.id][1]}.webp`;
    img.alt = '';
    button.append(img, el('span', '', doc.title));
    button.onclick = () => ask(TOPICS[doc.id][0]);
    return button;
  }));
  $('ask').addEventListener('submit', (event) => {
    event.preventDefault();
    const question = $('q').value.trim();
    if (question) ask(question);
    $('q').value = '';
  });
  $('reset').addEventListener('click', () => { clearTimeout(waiting); greet(); });
  greet();
})();
