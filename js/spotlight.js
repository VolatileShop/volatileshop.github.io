const intros = new Map([
  ['FC 27', 'İlk düdükten son dakikaya kadar sahanın ritmini sen belirle.'],
  ['Rayman Legends Retold', 'Rayman’la renkli dünyalarda ritmi yakala, engelleri tek hamlede aş.'],
  ['UFC 6', 'Oktagona adım at, rakibinin açığını yakala ve maçı kendi stilinle bitir.'],
  ['Phantom Blade Zero Deluxe Edition', 'Karanlık bir kung fu dünyasında kılıcınla ölümcül bir komplonun izini sür.'],
  ['Call of Duty Modern Warfare 4', 'Takımınla cepheye dön ve her saniyenin önemli olduğu operasyonlara katıl.']
]);
export function introFor(game) {
  return typeof game.intro === 'string' && game.intro.trim() || intros.get(game.name) || '';
}

const root = document.querySelector('#spotlight');
const slides = root.querySelector('#features');
const steps = root.querySelector('#featureSteps');
const controls = root.querySelector('#featureControls');
const auto = root.querySelector('#autoGame');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let paused = motion.matches;
let current = 0, timer, start;
const count = () => slides.childElementCount;

function schedule() {
  clearTimeout(timer);
  auto.setAttribute('aria-label', paused ? 'Otomatik geçişi başlat' : 'Otomatik geçişi duraklat');
  auto.querySelector('path').setAttribute('d', paused ? 'M7 4v16l12-8Z' : 'M8 5v14M16 5v14');
  if (!paused && !document.hidden && count() > 1) timer = setTimeout(() => select(current + 1), 6500);
}

function select(index) {
  if (!count()) return;
  root.style.setProperty('--direction', index < current ? -1 : 1);
  current = (index + count()) % count();
  [...slides.children].forEach((item, i) => {
    item.setAttribute('aria-hidden', i !== current);
    steps.children[i].setAttribute('aria-current', i === current);
  });
  schedule();
}

root.querySelector('#backGame').onclick = () => select(current - 1);
root.querySelector('#nextGame').onclick = () => select(current + 1);
auto.onclick = () => { paused = !paused; schedule(); };
root.onkeydown = e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault();
    select(current + (e.key === 'ArrowLeft' ? -1 : 1));
  }
};
root.onpointerdown = e => {
  if (!e.isPrimary || e.target.closest('button')) return;
  root.setPointerCapture(e.pointerId);
  start = e;
};
root.onpointercancel = () => { start = null; };
root.onpointerup = e => {
  if (start?.pointerId !== e.pointerId) return;
  const dx = e.clientX - start.clientX;
  if (Math.abs(dx) > Math.max(35, Math.abs(e.clientY - start.clientY))) select(current + (dx < 0 ? 1 : -1));
  start = null;
};
document.addEventListener('visibilitychange', schedule);
motion.addEventListener('change', () => { paused = motion.matches; schedule(); });

export function showLatest(games, safeUrl) {
  slides.replaceChildren();
  steps.replaceChildren();
  root.hidden = !games.length;
  controls.hidden = games.length < 2;
  games.forEach((game, i) => {
    const item = document.createElement('article');
    item.innerHTML = `
      <div class="feature-art"><img alt="" draggable="false"><img alt="" draggable="false"></div>
      <div class="feature-copy">
        <div class="feature-label">SON EKLENENLER <span></span></div>
        <h2><strong></strong> <span>şimdi mağazamızda</span></h2>
        <p></p>
      </div>`;
    item.querySelector('.feature-label span').textContent = game.variants.map(v => v.category).join(' · ');
    item.querySelector('strong').textContent = game.name;
    item.querySelector('p').textContent = introFor(game) || game.name + ' için oyun kartından teslimat talebi oluşturabilirsin.';
    for (const img of item.querySelectorAll('img')) {
      img.onerror = () => { img.onerror = null; img.src = './assets/hero-bg.jpg'; };
      img.fetchPriority = i ? 'low' : 'high';
      img.src = safeUrl(game.imageUrl) || './assets/hero-bg.jpg';
    }
    slides.append(item);
    const step = document.createElement('button');
    step.type = 'button';
    step.setAttribute('aria-label', game.name + ' oyununu göster');
    step.onclick = () => select(i);
    steps.append(step);
  });
  select(0);
}
