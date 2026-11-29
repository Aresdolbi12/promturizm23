const tracks = [...document.querySelectorAll('.playlist li')];
const sleeve = document.querySelector('.sleeve');
const record = document.querySelector('.record img');
const message = document.querySelector('.status');
let selected = null;

for (const track of tracks) {
  const button = track.querySelector('.play');
  const audio = track.querySelector('audio');
  const title = track.querySelector('.audio-title').textContent;
  const nativeLabel = track.querySelector('.native');
  button.hidden = false;
  nativeLabel.hidden = true;
  audio.hidden = true;

  button.addEventListener('click', async () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    if (selected !== track) {
      if (selected) {
        const previous = selected.querySelector('audio');
        previous.pause();
        previous.currentTime = 0;
        selected.querySelector('.play').removeAttribute('data-selected');
      }
      selected = track;
      button.setAttribute('data-selected', '');
      record.src = button.dataset.image;
    }
    message.textContent = '';
    try {
      await audio.play();
    } catch (error) {
      if (error.name === 'AbortError' || selected !== track) return;
      message.textContent = 'Не удалось воспроизвести запись. Попробуйте ещё раз или используйте плеер ниже.';
      audio.hidden = false;
    }
  });
  function update() {
    const playing = !audio.paused && !audio.ended;
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', (playing ? 'Приостановить: ' : 'Слушать: ') + title);
    if (selected === track) sleeve.classList.toggle('on-air', playing);
  }
  audio.addEventListener('play', update);
  audio.addEventListener('pause', update);
  audio.addEventListener('ended', update);
}
