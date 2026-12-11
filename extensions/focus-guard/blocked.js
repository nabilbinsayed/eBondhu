const params = new URLSearchParams(location.search);
const host = params.get('host') || 'This site';
const endsAt = Number(params.get('endsAt')) || 0;
const label = params.get('label') || '';

const heading = document.getElementById('heading');
const countdown = document.getElementById('countdown');
const detail = document.getElementById('detail');
const meta = document.getElementById('meta');

if (label) heading.textContent = label;
detail.textContent = `${host} is paused while Focus Lock is active.`;

function render() {
  const left = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
  const m = Math.floor(left / 60);
  const s = String(left % 60).padStart(2, '0');
  countdown.textContent = `${m}:${s}`;
  if (left === 0) {
    meta.textContent = 'Focus session finished. You can go back now.';
  } else {
    meta.textContent = 'Manage rules inside the eBondhu desktop app.';
  }
}

render();
setInterval(render, 1000);
