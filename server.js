const express = require('express');
const path = require('path');

const app = express();
const port = Number(process.env.PORT) || 3000;

const notes = [];

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/notes', (_req, res) => {
  res.json(notes);
});

app.post('/api/notes', (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
  if (!text) {
    res.status(400).json({ error: 'text is required' });
    return;
  }

  const note = { id: notes.length + 1, text, createdAt: new Date().toISOString() };
  notes.push(note);
  res.status(201).json(note);
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Notes app listening on http://0.0.0.0:${port}`);
});
