const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const { spawn } = require('node:child_process');
const path = require('node:path');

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
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            body: data ? JSON.parse(data) : null,
          });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test('notes API supports health check and note creation', async () => {
  const port = 3456;
  const server = spawn('node', [path.join(__dirname, '..', 'server.js')], {
    env: { ...process.env, PORT: String(port) },
    stdio: 'ignore',
  });

  try {
    await new Promise((resolve) => setTimeout(resolve, 500));

    const health = await request(port, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.body.status, 'ok');

    const created = await request(port, 'POST', '/api/notes', { text: 'hello cloud agent' });
    assert.equal(created.status, 201);
    assert.equal(created.body.text, 'hello cloud agent');

    const notes = await request(port, 'GET', '/api/notes');
    assert.equal(notes.status, 200);
    assert.equal(notes.body.length, 1);
    assert.equal(notes.body[0].text, 'hello cloud agent');
  } finally {
    server.kill('SIGTERM');
  }
});
