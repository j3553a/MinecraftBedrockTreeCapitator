const form = document.querySelector('#video-form');
const input = document.querySelector('#video-url');
const message = document.querySelector('#form-message');
const playerShell = document.querySelector('#player-shell');
const videoLabel = document.querySelector('#video-label');
const clearButton = document.querySelector('#clear-button');

function getVideoId(value) {
  let url;
  try { url = new URL(value.trim()); } catch { return null; }
  const host = url.hostname.replace(/^www\./, '').toLowerCase();
  if (host === 'youtu.be') return url.pathname.slice(1).split('/')[0] || null;
  if (host !== 'youtube.com' && host !== 'm.youtube.com') return null;
  if (url.pathname === '/watch') return url.searchParams.get('v');
  if (url.pathname.startsWith('/shorts/')) return url.pathname.split('/')[2] || null;
  if (url.pathname.startsWith('/embed/')) return url.pathname.split('/')[2] || null;
  return null;
}

function showError(text) { message.textContent = text; input.setAttribute('aria-invalid', 'true'); }

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const videoId = getVideoId(input.value);
  message.textContent = '';
  input.removeAttribute('aria-invalid');
  if (!videoId || !/^[\w-]{11}$/.test(videoId)) { showError('That does not look like a valid YouTube video link.'); return; }
  playerShell.className = 'player-shell';
  playerShell.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0" title="YouTube video player" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;
  videoLabel.textContent = `VIDEO / ${videoId}`;
  clearButton.hidden = false;
  history.replaceState(null, '', `?v=${videoId}`);
});

clearButton.addEventListener('click', () => {
  playerShell.className = 'player-shell empty-state';
  playerShell.innerHTML = '<div class="empty-copy"><span class="empty-icon" aria-hidden="true">◌</span><p>Your video will appear here</p><small>Paste a link above to begin</small></div>';
  videoLabel.textContent = 'NO VIDEO LOADED'; clearButton.hidden = true; input.value = '';
  history.replaceState(null, '', window.location.pathname); input.focus();
});

const initialVideo = new URLSearchParams(window.location.search).get('v');
if (initialVideo) { input.value = `https://youtu.be/${initialVideo}`; form.requestSubmit(); }