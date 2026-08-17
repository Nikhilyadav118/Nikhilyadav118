const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { createApp } = require('../lib/app');
const { wrapLines } = require('../lib/videoGenerator');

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

async function waitForReady(port, id) {
  for (let i = 0; i < 90; i += 1) {
    const result = await request(port, 'GET', `/api/videos/${id}`);
    if (result.body.status === 'ready' || result.body.status === 'failed') {
      return result.body;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }
  throw new Error('timed out waiting for video');
}

test('wrapLines keeps prompts readable', () => {
  const wrapped = wrapLines('A lone sailboat crossing a gold-lit ocean at dusk', 18, 3);
  assert.ok(wrapped.includes('\n'));
  assert.ok(wrapped.split('\n').length <= 3);
});

test('health and styles are available', async () => {
  const { server, port } = await listen(createApp({ outputDir: await fs.mkdtemp(path.join(os.tmpdir(), 'lumen-')) }));
  try {
    const health = await request(port, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.service, 'lumen');

    const styles = await request(port, 'GET', '/api/styles');
    assert.equal(styles.status, 200);
    assert.ok(styles.body.some((style) => style.id === 'cinematic'));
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

test('renders an mp4 from a prompt', { timeout: 90000 }, async () => {
  const outputDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lumen-'));
  const { server, port } = await listen(createApp({ outputDir }));
  try {
    const created = await request(port, 'POST', '/api/videos', {
      prompt: 'Neon rain over a silent city',
      style: 'neon',
      aspect: '16:9',
      duration: 3,
    });
    assert.equal(created.status, 202);
    assert.equal(created.body.status, 'queued');

    const job = await waitForReady(port, created.body.id);
    assert.equal(job.status, 'ready', job.error);
    assert.equal(job.style, 'neon');

    const file = await request(port, 'GET', `/api/videos/${job.id}/file`);
    assert.equal(file.status, 200);
    assert.ok(file.buffer.length > 1000);
    assert.ok(file.buffer.subarray(4, 8).toString() === 'ftyp');

    const list = await request(port, 'GET', '/api/videos');
    assert.equal(list.body.length, 1);
    assert.equal(list.body[0].id, job.id);
  } finally {
    server.close();
  }
});
