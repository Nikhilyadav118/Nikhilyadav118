const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { generateVideo, STYLES, ASPECTS } = require('./videoGenerator');

const MAX_PROMPT = 280;
const ALLOWED_DURATIONS = [3, 5, 8];

function sanitizePrompt(value) {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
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

  app.get('/api/videos', (_req, res) => {
    const list = [...jobs.values()].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    res.json(list);
  });

  app.get('/api/videos/:id', (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job) {
      res.status(404).json({ error: 'Video not found' });
      return;
    }
    res.json(job);
  });

  app.get('/api/videos/:id/file', async (req, res) => {
    const job = jobs.get(req.params.id);
    if (!job || job.status !== 'ready' || !job.filePath) {
      res.status(404).json({ error: 'Video file not available' });
      return;
    }

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `inline; filename="${job.id}.mp4"`);
    res.sendFile(job.filePath);
  });

  app.post('/api/videos', (req, res) => {
    const prompt = sanitizePrompt(req.body?.prompt);
    const style = typeof req.body?.style === 'string' ? req.body.style : 'cinematic';
    const aspect = typeof req.body?.aspect === 'string' ? req.body.aspect : '16:9';
    const duration = Number(req.body?.duration) || 5;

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
      res.status(400).json({ error: 'duration must be 3, 5, or 8 seconds' });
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
      createdAt: new Date().toISOString(),
      error: null,
      url: `/api/videos/${id}/file`,
      filePath: null,
      width: ASPECTS[aspect].width,
      height: ASPECTS[aspect].height,
    };
    jobs.set(id, job);

    queue = queue
      .then(async () => {
        job.status = 'rendering';
        const workDir = path.join(outputDir, 'tmp', id);
        const filePath = path.join(outputDir, `${id}.mp4`);
        const result = await generate({
          prompt,
          style,
          duration,
          aspect,
          outputPath: filePath,
          workDir,
        });
        job.status = 'ready';
        job.filePath = filePath;
        job.width = result.width;
        job.height = result.height;
        job.bytes = result.bytes;
        job.finishedAt = new Date().toISOString();
        await fs.rm(workDir, { recursive: true, force: true });
      })
      .catch((error) => {
        job.status = 'failed';
        job.error = error.message;
        job.finishedAt = new Date().toISOString();
      });

    res.status(202).json(job);
  });

  return app;
}

module.exports = { createApp, ALLOWED_DURATIONS };
