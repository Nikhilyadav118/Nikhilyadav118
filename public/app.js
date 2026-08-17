const promptEl = document.getElementById('prompt');
const countEl = document.getElementById('count');
const statusLine = document.getElementById('status-line');
const stylesEl = document.getElementById('styles');
const generateBtn = document.getElementById('generate');
const errorEl = document.getElementById('error');
const player = document.getElementById('player');
const empty = document.getElementById('empty');
const overlay = document.getElementById('overlay');
const overlayText = document.getElementById('overlay-text');
const jobMeta = document.getElementById('job-meta');
const libraryEl = document.getElementById('library');

const state = {
  style: 'cinematic',
  aspect: '16:9',
  duration: 5,
  poll: null,
};

function showError(message) {
  errorEl.hidden = !message;
  errorEl.textContent = message || '';
}

function setGenerating(isGenerating) {
  generateBtn.disabled = isGenerating;
  overlay.hidden = !isGenerating;
  if (isGenerating) {
    empty.hidden = true;
  }
}

function bindSegmented(root, attr, key) {
  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    root.querySelectorAll('button').forEach((node) => node.classList.remove('active'));
    button.classList.add('active');
    const raw = button.getAttribute(attr);
    state[key] = key === 'duration' ? Number(raw) : raw;
  });
}

bindSegmented(document.getElementById('aspects'), 'data-aspect', 'aspect');
bindSegmented(document.getElementById('durations'), 'data-duration', 'duration');

promptEl.addEventListener('input', () => {
  countEl.textContent = `${promptEl.value.length} / 280`;
});

async function loadStyles() {
  const response = await fetch('/api/styles');
  const styles = await response.json();
  stylesEl.innerHTML = '';
  for (const style of styles) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = style.label;
    button.dataset.style = style.id;
    if (style.id === state.style) button.classList.add('active');
    button.addEventListener('click', () => {
      state.style = style.id;
      stylesEl.querySelectorAll('button').forEach((node) => node.classList.remove('active'));
      button.classList.add('active');
    });
    stylesEl.append(button);
  }
}

function renderLibrary(videos) {
  if (!videos.length) {
    libraryEl.innerHTML = '<p class="empty-lib">No clips yet.</p>';
    return;
  }

  libraryEl.innerHTML = '';
  for (const video of videos) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    const media =
      video.status === 'ready'
        ? `<video src="${video.url}#t=0.1" muted></video>`
        : `<div class="empty" style="height:128px"> ${video.status} </div>`;
    card.innerHTML = `${media}<div class="body"><p>${escapeHtml(video.prompt)}</p><p class="tag">${video.style} · ${video.aspect} · ${video.duration}s · ${video.status}</p></div>`;
    card.addEventListener('click', () => {
      if (video.status === 'ready') showVideo(video);
    });
    libraryEl.append(card);
  }
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function showVideo(job) {
  empty.hidden = true;
  player.hidden = false;
  player.src = `${job.url}?t=${Date.now()}`;
  player.play().catch(() => {});
  jobMeta.hidden = false;
  jobMeta.textContent = `${job.prompt} — ${job.style} · ${job.aspect} · ${job.duration}s`;
  statusLine.textContent = 'Ready to generate';
}

async function refreshLibrary() {
  const response = await fetch('/api/videos');
  const videos = await response.json();
  renderLibrary(videos);
  return videos;
}

async function pollJob(id) {
  const response = await fetch(`/api/videos/${id}`);
  const job = await response.json();
  overlayText.textContent = job.status === 'queued' ? 'Waiting in queue…' : 'Rendering frames…';

  if (job.status === 'ready') {
    setGenerating(false);
    showVideo(job);
    await refreshLibrary();
    return;
  }

  if (job.status === 'failed') {
    setGenerating(false);
    empty.hidden = false;
    showError(job.error || 'Generation failed');
    statusLine.textContent = 'Generation failed';
    await refreshLibrary();
    return;
  }

  window.setTimeout(() => pollJob(id), 700);
}

generateBtn.addEventListener('click', async () => {
  showError('');
  const prompt = promptEl.value.trim();
  if (!prompt) {
    showError('Write a prompt first.');
    return;
  }

  setGenerating(true);
  statusLine.textContent = 'Starting render…';
  overlayText.textContent = 'Starting render…';

  try {
    const response = await fetch('/api/videos', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt,
        style: state.style,
        aspect: state.aspect,
        duration: state.duration,
      }),
    });
    const job = await response.json();
    if (!response.ok) {
      throw new Error(job.error || 'Could not start generation');
    }
    await pollJob(job.id);
  } catch (error) {
    setGenerating(false);
    empty.hidden = false;
    showError(error.message);
    statusLine.textContent = 'Ready to generate';
  }
});

loadStyles().then(refreshLibrary).catch((error) => showError(error.message));
