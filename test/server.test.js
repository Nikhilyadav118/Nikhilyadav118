const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../lib/app');
const { wrapLines, generateVideo, formatDuration, probeDuration } = require('../lib/videoGenerator');

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      resolve({ server, port: server.address().port });
    });
  });
}

function request(port, method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: urlPath,
        method,
        headers: body
          ? {
              'Content-Type': 'application/json',
              'Content-Length': Buffer.byteLength(payload),
            }
          : undefined,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          const contentType = res.headers['content-type'] || '';
          resolve({
            status: res.statusCode,
            buffer,
            body: contentType.includes('application/json') && buffer.length ? JSON.parse(buffer.toString()) : null,
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function waitForReady(port, id, attempts = 180) {
  for (let i = 0; i < attempts; i += 1) {
    const result = await request(port, 'GET', `/api/videos/${id}`);
    if (result.body.status === 'ready' || result.body.status === 'failed') {
      return result.body;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('timed out waiting for video');
}

test('wrapLines keeps prompts readable', () => {
  const wrapped = wrapLines('A lone sailboat crossing a gold-lit ocean at dusk', 18, 3);
  assert.ok(wrapped.includes('\n'));
  assert.ok(wrapped.split('\n').length <= 3);
});

test('formatDuration labels 20 minute films', () => {
  assert.equal(formatDuration(1200), '20 min');
  assert.equal(formatDuration(15), '15s');
});

test('health, styles, and durations are available', async () => {
  const { server, port } = await listen(createApp({ outputDir: await fs.mkdtemp(path.join(os.tmpdir(), 'lumen-')) }));
  try {
    const health = await request(port, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.service, 'lumen');

    const styles = await request(port, 'GET', '/api/styles');
    assert.equal(styles.status, 200);
    assert.ok(styles.body.some((style) => style.id === 'cinematic'));

    const durations = await request(port, 'GET', '/api/durations');
    assert.equal(durations.status, 200);
    assert.ok(durations.body.some((item) => item.seconds === 1200 && item.label === '20 min'));
  } finally {
    server.close();
  }
});

test('rejects an empty prompt', async () => {
  const { server, port } = await listen(createApp({ outputDir: await fs.mkdtemp(path.join(os.tmpdir(), 'lumen-')) }));
  try {
    const created = await request(port, 'POST', '/api/videos', { prompt: '   ' });
    assert.equal(created.status, 400);
    assert.equal(created.body.error, 'prompt is required');
  } finally {
    server.close();
  }
});

test('rejects the old short clip durations', async () => {
  const { server, port } = await listen(createApp({ outputDir: await fs.mkdtemp(path.join(os.tmpdir(), 'lumen-')) }));
  try {
    const created = await request(port, 'POST', '/api/videos', { prompt: 'ocean dusk', duration: 5 });
    assert.equal(created.status, 400);
  } finally {
    server.close();
  }
});

test('renders a 15s preview mp4 from a prompt', { timeout: 90000 }, async () => {
  const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lumen-'));
  const { server, port } = await listen(createApp({ outputDir }));
  try {
    const created = await request(port, 'POST', '/api/videos', {
      prompt: 'Neon rain over a silent city',
      style: 'neon',
      aspect: '16:9',
      duration: 15,
    });
    assert.equal(created.status, 202);
    assert.equal(created.body.status, 'queued');
    assert.equal(created.body.durationLabel, '15s');

    const job = await waitForReady(port, created.body.id);
    assert.equal(job.status, 'ready', job.error);
    assert.equal(job.style, 'neon');
    assert.ok(job.actualDuration > 14);

    const file = await request(port, 'GET', `/api/videos/${job.id}/file`);
    assert.equal(file.status, 200);
    assert.ok(file.buffer.length > 1000);
    assert.ok(file.buffer.subarray(4, 8).toString() === 'ftyp');
  } finally {
    server.close();
  }
});

test('renders a 20 minute mp4', { timeout: 180000 }, async () => {
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lumen-20-'));
  const outputPath = path.join(workDir, 'film.mp4');
  const result = await generateVideo({
    prompt: 'Aurora over frozen pines',
    style: 'aurora',
    aspect: '16:9',
    duration: 1200,
    outputPath,
    workDir: path.join(workDir, 'tmp'),
  });

  assert.equal(result.looping, true);
  assert.ok(result.bytes > 1_000_000);
  const duration = await probeDuration(outputPath);
  assert.ok(duration >= 1195, `expected ~1200s, got ${duration}`);
  assert.ok(duration <= 1206, `expected ~1200s, got ${duration}`);

  const seekFrame = path.join(workDir, 'seek.png');
  const { spawnSync } = require('node:child_process');
  const seek = spawnSync(
    'ffmpeg',
    ['-y', '-ss', '600', '-i', outputPath, '-frames:v', '1', seekFrame],
    { encoding: 'utf8' }
  );
  assert.equal(seek.status, 0, seek.stderr);
  const frameStats = await fs.stat(seekFrame);
  assert.ok(frameStats.size > 1000);
});
