const path = require('node:path');
const { createApp } = require('./lib/app');

const port = Number(process.env.PORT) || 3000;
const outputDir = process.env.VIDEO_DIR || path.join(__dirname, 'data', 'videos');
const app = createApp({ outputDir });

app.listen(port, '0.0.0.0', () => {
  console.log(`Lumen video studio listening on http://0.0.0.0:${port}`);
});
