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
const downloadEl = document.getElementById('download');
const libraryEl = document.getElementById('library');

const state = {
  style: 'cinematic',
  aspect: '16:9',
  duration: 1200,
  poll: null,
};

function formatDuration(seconds) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds % 60 === 0) return `${seconds / 60} min`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}

function generateLabel() {
  return `Generate ${formatDuration(state.duration)} video`;
}

function showError(message) {
  errorEl.hidden = !message;
  errorEl.textContent = message || '';
}

function setGenerating(isGenerating) {
  generateBtn.disabled = isGenerating;
  overlay.hidden = !isGenerating;
  if (isGenerating) {
    empty.hidden = true;
    downloadEl.hidden = true;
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
    if (key === 'duration') {
      generateBtn.textContent = generateLabel();
    }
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
    const label = video.durationLabel || formatDuration(video.duration);
    const media =
      video.status === 'ready'
        ? `<video src="${video.url}#t=0.1" muted preload="metadata"></video>`
        : `<div class="empty" style="height:128px"> ${video.status} </div>`;
    card.innerHTML = `${media}<div class="body"><p>${escapeHtml(video.prompt)}</p><p class="tag">${video.style} · ${video.aspect} · ${label} · ${video.status}</p></div>`;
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
  player.preload = 'metadata';
  player.src = `${job.url}?t=${Date.now()}`;
  player.play().catch(() => {});
  jobMeta.hidden = false;
  const label = job.durationLabel || formatDuration(job.duration);
  jobMeta.textContent = `${job.prompt} — ${job.style} · ${job.aspect} · ${label}`;
  downloadEl.hidden = false;
  downloadEl.href = job.url;
  downloadEl.setAttribute('download', job.downloadName || 'lumen.mp4');
  statusLine.textContent = 'Ready to generate';
}

function stageMessage(job) {
  if (job.status === 'queued') return 'Waiting in queue…';
  if (job.stage === 'assembling') return `Assembling ${job.durationLabel || formatDuration(job.duration)} film…`;
  if (job.duration >= 60) return `Rendering motion bed for the ${job.durationLabel || formatDuration(job.duration)} film…`;
  return 'Rendering frames…';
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
  overlayText.textContent = stageMessage(job);
  statusLine.textContent = overlayText.textContent;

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

  window.setTimeout(() => pollJob(id), 900);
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

generateBtn.textContent = generateLabel();
loadStyles().then(refreshLibrary).catch((error) => showError(error.message));
