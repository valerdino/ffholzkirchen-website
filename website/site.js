// Gemeinsame Funktionen für alle Seiten
document.documentElement.classList.add('js');

// Menü auf kleinen Bildschirmen
const menuBtn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
if (menuBtn && nav) {
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });
  const zu = () => { nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', false); };
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', zu));
  // Menü schließt beim Weiterscrollen und beim Tippen daneben
  let startY = 0;
  menuBtn.addEventListener('click', () => { startY = scrollY; });
  addEventListener('scroll', () => { if (nav.classList.contains('open') && Math.abs(scrollY - startY) > 24) zu(); }, { passive: true });
  document.addEventListener('pointerdown', e => { if (nav.classList.contains('open') && !nav.contains(e.target) && !menuBtn.contains(e.target)) zu(); });
}

// Jahreszahlen – aktualisieren sich jedes Jahr von selbst
const jahr = new Date().getFullYear();
document.querySelectorAll('#year').forEach(el => el.textContent = jahr);
document.querySelectorAll('.jahre').forEach(el => el.textContent = jahr - 1896);

// Leiste oben: Schatten, sobald gescrollt wird
const topbar = document.querySelector('.topbar');
const onScroll = () => topbar && topbar.classList.toggle('scrolled', scrollY > 8);
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Bildansicht für die Fotos
const box = document.querySelector('.lightbox');
if (box) {
  const boxImg = box.querySelector('img'), boxCap = box.querySelector('.lightbox-cap');
  document.querySelectorAll('[data-full]').forEach(b => b.addEventListener('click', () => {
    boxImg.src = b.dataset.full; boxImg.alt = b.querySelector('img').alt;
    if (boxCap) boxCap.textContent = b.dataset.caption || '';
    box.showModal();
  }));
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
}

// Effekte nach Apple-Prinzipien: Federn statt fester Animationen, unterbrechbar,
// Feedback schon beim Drücken, Einblenden beim Scrollen
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const maus = matchMedia('(hover: hover) and (pointer: fine)').matches;

// Feder (kritisch gedämpft = kein Nachschwingen). Startet immer vom aktuellen Wert
// und behält die Geschwindigkeit, wenn sich das Ziel mitten in der Bewegung ändert.
function feder(anwenden, { response = 0.35, damping = 1 } = {}) {
  const k = (2 * Math.PI / response) ** 2, c = 4 * Math.PI * damping / response;
  const wert = {}, tempo = {}, ziel = {};
  let raf = 0, zuletzt = 0;
  const schritt = t => {
    const dt = Math.min((t - zuletzt) / 1000, 1 / 30); zuletzt = t;
    let inBewegung = false;
    for (const key in ziel) {
      const a = -k * (wert[key] - ziel[key]) - c * tempo[key];
      tempo[key] += a * dt; wert[key] += tempo[key] * dt;
      if (Math.abs(tempo[key]) > 0.005 || Math.abs(wert[key] - ziel[key]) > 0.005) inBewegung = true;
      else { wert[key] = ziel[key]; tempo[key] = 0; }
    }
    anwenden(wert);
    raf = inBewegung ? requestAnimationFrame(schritt) : 0;
  };
  return neu => {
    for (const key in neu) { ziel[key] = neu[key]; wert[key] ??= 0; tempo[key] ??= 0; }
    if (!raf) { zuletzt = performance.now(); raf = requestAnimationFrame(schritt); }
  };
}

const reveal = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); reveal.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' })
  : null;

function ffEffects(root = document) {
  root.querySelectorAll('[data-reveal]').forEach(el => reveal ? reveal.observe(el) : el.classList.add('is-in'));
  if (ruhig || !maus) return;

  root.querySelectorAll('.magnetic').forEach(el => {
    const zu = feder(v => { el.style.transform = `translate(${v.x.toFixed(2)}px, ${v.y.toFixed(2)}px)`; }, { response: 0.3 });
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      zu({ x: (e.clientX - r.left - r.width / 2) * 0.22, y: (e.clientY - r.top - r.height / 2) * 0.32 });
    });
    el.addEventListener('pointerleave', () => zu({ x: 0, y: 0 }));
  });

  root.querySelectorAll('[data-tilt]').forEach(el => {
    const zu = feder(v => { el.style.transform = `perspective(900px) rotateX(${v.x.toFixed(3)}deg) rotateY(${v.y.toFixed(3)}deg)`; }, { response: 0.4 });
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      zu({ x: -((e.clientY - r.top) / r.height - 0.5) * 5, y: ((e.clientX - r.left) / r.width - 0.5) * 7 });
    });
    el.addEventListener('pointerleave', () => zu({ x: 0, y: 0 }));
  });
}
window.ffEffects = ffEffects;
ffEffects();
