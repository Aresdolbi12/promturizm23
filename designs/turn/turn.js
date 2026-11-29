const cover = document.querySelector('.cover');
const views = document.querySelector('.model-views');
const sprite = views.querySelector('.rotation');
const choices = cover.querySelectorAll('input[name="angle"]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let loaded = false;
let requested = false;
let scheduled = false;
let manual = false;

function updateAngle() {
  scheduled = false;
  if (manual || reduced.matches) {
    views.classList.remove('turning');
    return;
  }
  const box = cover.getBoundingClientRect();
  const progress = Math.min(1, Math.max(0, -box.top / (box.height * 0.68)));
  if (progress === 0 || box.bottom <= 0) {
    views.classList.remove('turning');
    return;
  }
  if (!requested) {
    requested = true;
    const sequence = new Image();
    sequence.onload = () => {
      sprite.style.backgroundImage = 'url("' + sequence.src + '")';
      loaded = true;
      updateAngle();
    };
    sequence.src = views.dataset.sequence;
  }
  if (!loaded) return;
  const frame = Math.round(progress * 23);
  sprite.style.backgroundPosition = (frame % 6) * 20 + '% ' + Math.floor(frame / 6) * (100 / 3) + '%';
  views.classList.add('turning');
}

function scheduleAngle() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(updateAngle);
}

for (const choice of choices) {
  // Clicking the currently selected static view also takes control from scroll.
  choice.addEventListener('click', () => { manual = true; updateAngle(); });
  choice.addEventListener('change', () => { manual = true; updateAngle(); });
}
window.addEventListener('scroll', scheduleAngle, { passive: true });
window.addEventListener('resize', scheduleAngle);
reduced.addEventListener('change', scheduleAngle);
updateAngle();
