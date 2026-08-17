const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { generateVideo, STYLES, ASPECTS, DURATIONS, formatDuration } = require('./videoGenerator');

const MAX_PROMPT = 280;
const ALLOWED_DURATIONS = DURATIONS.map((item) => item.seconds);
const DEFAULT_DURATION = 1200;

function sanitizePrompt(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
}

function publicJob(job) {
  return {
    id: job.id,
    prompt: job.prompt,
    style: job.style,
    aspect: job.aspect,
    duration: job.duration,
    durationLabel: formatDuration(job.duration),
    status: job.status,
    stage: job.stage,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt || null,
    error: job.error,
    url: job.url,
    downloadName: job.downloadName,
    width: job.width,
    height: job.height,
    bytes: job.bytes || null,
    actualDuration: job.actualDuration || null,
  };
}

function createApp(options = {}) {
  const outputDir = options.outputDir || path.join(__dirname, '..', 'data', 'videos');
  const generate = options.generateVideo || generateVideo;
  const jobs = new Map();
  let queue = Promise.resolve();

  const app = express();
  app.use(express.json({ limit: '32kb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'lumen' });
  });

  app.get('/api/styles', (_req, res) => {
    res.json(
      Object.entries(STYLES).map(([id, style]) => ({
        id,
        label: style.label,
      }))
    );
  });

  app.get('/api/durations', (_req, res) => {
    res.json(DURATIONS);
  });

  app.get('/api/videos', (_req, res) => {
    const list = [...jobs.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).map(publicJob);
    res.json(list);
  });

  app.get('/api/videos/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    res.json(publicJob(job));
  });

  app.get('/api/videos/:id/file', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job || job.status !== 'ready' || !job.filePath) {
      res.status(404).json({ error: 'Video file not available' });
      return;
    }

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `inline; filename="${job.downloadName}"`);
    res.sendFile(job.filePath);
  });

  app.post('/api/videos', (req, res) => {
    const prompt = sanitizePrompt(req.body?.prompt);
    const style = typeof req.body?.style === 'string' ? req.body.style : 'cinematic';
    const aspect = typeof req.body?.aspect === 'string' ? req.body.aspect : '16:9';
    const duration = req.body?.duration === undefined ? DEFAULT_DURATION : Number(req.body.duration);

    if (!prompt) {
      res.status(400).json({ error: 'prompt is required' });
      return;
    }
    if (prompt.length > MAX_PROMPT) {
      res.status(400).json({ error: `prompt must be ${MAX_PROMPT} characters or fewer` });
      return;
    }
    if (!STYLES[style]) {
      res.status(400).json({ error: 'invalid style' });
      return;
    }
    if (!ASPECTS[aspect]) {
      res.status(400).json({ error: 'invalid aspect' });
      return;
    }
    if (!ALLOWED_DURATIONS.includes(duration)) {
      res.status(400).json({ error: 'duration must be 15 seconds, 5 minutes, 10 minutes, or 20 minutes' });
      return;
    }

    const id = crypto.randomUUID();
    const job = {
      id,
      prompt,
      style,
      aspect,
      duration,
      status: 'queued',
      stage: 'queued',
      createdAt: new Date().toISOString(),
      error: null,
      url: `/api/videos/${id}/file`,
      downloadName: `lumen-${id.slice(0, 8)}-${formatDuration(duration).replace(/\s+/g, '')}.mp4`,
      filePath: null,
      width: ASPECTS[aspect].width,
      height: ASPECTS[aspect].height,
    };
    jobs.set(id, job);

    queue = queue
      .then(async () => {
        job.status = 'rendering';
        job.stage = 'rendering_bed';
        const workDir = path.join(outputDir, 'tmp', id);
        const filePath = path.join(outputDir, `${id}.mp4`);
        const result = await generate({
          prompt,
          style,
          duration,
          aspect,
          outputPath: filePath,
          workDir,
          onStage: (stage) => {
            job.stage = stage;
          },
        });
        job.status = 'ready';
        job.stage = 'ready';
        job.filePath = filePath;
        job.width = result.width;
        job.height = result.height;
        job.bytes = result.bytes;
        job.actualDuration = result.duration;
        job.finishedAt = new Date().toISOString();
        await fs.rm(workDir, { recursive: true, force: true });
      })
      .catch((error) => {
        job.status = 'failed';
        job.stage = 'failed';
        job.error = error.message;
        job.finishedAt = new Date().toISOString();
      });

    res.status(202).json(publicJob(job));
  });

  return app;
}

module.exports = { createApp, ALLOWED_DURATIONS, DEFAULT_DURATION };
