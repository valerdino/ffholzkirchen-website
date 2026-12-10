// Gemeinsame Funktionen für alle Seiten
document.documentElement.classList.add('js');

// Menü auf kleinen Bildschirmen
const menuBtn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
if (menuBtn && nav) {
  menuBtn.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', open);
  });
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open'); menuBtn.setAttribute('aria-expanded', false);
  }));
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
  const boxImg = box.querySelector('img');
  document.querySelectorAll('[data-full]').forEach(b => b.addEventListener('click', () => {
    boxImg.src = b.dataset.full; boxImg.alt = b.querySelector('img').alt; box.showModal();
  }));
  box.addEventListener('click', e => { if (e.target === box) box.close(); });
}

// Effekte: Einblenden beim Scrollen, magnetische Buttons, kippende Karten
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const maus = matchMedia('(hover: hover) and (pointer: fine)').matches;

const reveal = 'IntersectionObserver' in window && !ruhig
  ? new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('is-in'); reveal.unobserve(e.target); }
    }), { rootMargin: '0px 0px -8% 0px' })
  : null;

function ffEffects(root = document) {
  root.querySelectorAll('[data-reveal]').forEach(el => reveal ? reveal.observe(el) : el.classList.add('is-in'));
  if (ruhig || !maus) return;

  root.querySelectorAll('.magnetic').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
      el.style.transform = `translate(${x * 0.22}px, ${y * 0.32}px)`;
    });
    el.addEventListener('pointerleave', () => el.style.transform = '');
  });

  root.querySelectorAll('[data-tilt]').forEach(el => {
    el.addEventListener('pointermove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      el.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
    });
    el.addEventListener('pointerleave', () => el.style.transform = '');
  });
}
window.ffEffects = ffEffects;
ffEffects();
