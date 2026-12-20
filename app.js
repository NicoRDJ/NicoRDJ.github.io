const $ = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

$('#lang').addEventListener('click', () => {
  const next = document.documentElement.lang === 'es' ? 'en' : 'es';
  document.documentElement.lang = next;
  const url = new URL(location);
  url.searchParams.set('lang', next);
  history.replaceState(null, '', url);
});

all('[data-filter]').forEach((button) => button.addEventListener('click', () => {
  all('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  const wanted = button.dataset.filter;
  all('.card').forEach((card) => (card.hidden = wanted !== 'all' && card.dataset.group !== wanted));
}));

/* A hero object may point to a card that a filter has hidden. */
all('.obj').forEach((a) => a.addEventListener('click', () => $('[data-filter="all"]').click()));

/* Preview on hover, only with a mouse: nothing downloads until you ask for it. */
if (matchMedia('(hover: hover)').matches && !still) {
  all('.card .shot').forEach((shot) => {
    const video = shot.querySelector('video');
    shot.addEventListener('pointerenter', () => {
      if (!video.src) video.src = shot.dataset.video;
      video.play().then(() => shot.classList.add('playing')).catch(() => {});
    });
    shot.addEventListener('pointerleave', () => { video.pause(); shot.classList.remove('playing'); });
  });
}

const player = $('#player'), movie = player.querySelector('video');
all('[data-video]').forEach((button) => button.addEventListener('click', () => {
  $('#player-title').textContent = button.dataset.title;
  movie.src = button.dataset.video;
  player.showModal();
  movie.play().catch(() => {});
}));
$('#close').addEventListener('click', () => player.close());
player.addEventListener('click', (event) => event.target === player && player.close());
player.addEventListener('close', () => { movie.pause(); movie.removeAttribute('src'); movie.load(); });

/* The objects lean toward the pointer, the near ones more than the far ones. */
const table = $('.table');
if (!still && matchMedia('(pointer: fine)').matches) {
  $('.hero').addEventListener('pointermove', (event) => {
    table.style.setProperty('--mx', (event.clientX / innerWidth - 0.5).toFixed(3));
    table.style.setProperty('--my', (event.clientY / innerHeight - 0.5).toFixed(3));
  });
}
