const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const FONT_BOLD = '/usr/share/fonts/truetype/macos/Inter-Bold.ttf';
const FONT_REGULAR = '/usr/share/fonts/truetype/macos/Inter-Regular.ttf';
const BED_SECONDS = 8;
const FRAME_RATE = 20;

const STYLES = {
  cinematic: {
    label: 'Cinematic',
    freqs: [110, 165],
    rgb: [
      [18, 28, 48],
      [212, 163, 84],
      [36, 72, 110],
    ],
  },
  neon: {
    label: 'Neon',
    freqs: [196, 311],
    rgb: [
      [12, 6, 32],
      [255, 45, 149],
      [0, 229, 255],
    ],
  },
  nature: {
    label: 'Nature',
    freqs: [130, 196],
    rgb: [
      [8, 36, 22],
      [92, 196, 110],
      [34, 120, 90],
    ],
  },
  sunset: {
    label: 'Sunset',
    freqs: [146, 220],
    rgb: [
      [48, 12, 36],
      [255, 120, 64],
      [140, 48, 90],
    ],
  },
  ocean: {
    label: 'Ocean',
    freqs: [98, 147],
    rgb: [
      [4, 18, 42],
      [64, 180, 220],
      [12, 80, 140],
    ],
  },
  aurora: {
    label: 'Aurora',
    freqs: [174, 261],
    rgb: [
      [8, 16, 28],
      [48, 230, 160],
      [150, 90, 255],
    ],
  },
  noir: {
    label: 'Noir',
    freqs: [82, 123],
    rgb: [
      [10, 10, 12],
      [220, 220, 220],
      [70, 70, 78],
    ],
  },
};

const ASPECTS = {
  '16:9': { width: 960, height: 540 },
  '9:16': { width: 540, height: 960 },
  '1:1': { width: 540, height: 540 },
};

const DURATIONS = [
  { seconds: 15, label: '15s' },
  { seconds: 300, label: '5 min' },
  { seconds: 600, label: '10 min' },
  { seconds: 1200, label: '20 min' },
];

function formatDuration(seconds) {
  const match = DURATIONS.find((item) => item.seconds === seconds);
  if (match) {
    return match.label;
  }
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return remainder ? `${minutes}m ${remainder}s` : `${minutes} min`;
}

function hashSeed(text) {
  return crypto.createHash('sha256').update(text).digest().readUInt32BE(0);
}

function escapeFilterPath(filePath) {
  return filePath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function wrapLines(text, maxChars, maxLines) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines = [];
  let current = '';

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length > maxChars && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines) {
        break;
      }
    } else {
      current = next;
    }
  }

  if (lines.length < maxLines && current) {
    lines.push(current);
  }

  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, maxChars - 1).trim()}…` : last;
  }

  return lines.join('\n');
}

function geqChannel(base, accent, tertiary, width, height, seed, channel) {
  const speed = (0.35 + (seed % 18) / 40).toFixed(3);
  const phase = ((seed >> (channel * 4)) % 7) / 3;
  const b = base[channel];
  const a = accent[channel];
  const t = tertiary[channel];

  return (
    `${b}+` +
    `(${a}-${b})*(0.5+0.5*sin(2*PI*(X/${width})+T*${speed}+${phase}))*` +
    `(0.4+0.6*(0.5+0.5*cos(2*PI*(Y/${height})-T*${speed})))+` +
    `(${t}-${b})*(0.5+0.5*sin(2*PI*((X+Y)/${width + height})+T*${speed}))*0.45`
  );
}

function buildVideoFilter({ width, height, style, seed, titlePath, subtitlePath, duration, looping }) {
  const palette = STYLES[style];
  const [base, accent, tertiary] = palette.rgb;
  const r = geqChannel(base, accent, tertiary, width, height, seed, 0);
  const g = geqChannel(base, accent, tertiary, width, height, seed, 1);
  const b = geqChannel(base, accent, tertiary, width, height, seed, 2);
  const fontBold = escapeFilterPath(FONT_BOLD);
  const fontRegular = escapeFilterPath(FONT_REGULAR);
  const titleFile = escapeFilterPath(titlePath);
  const subtitleFile = escapeFilterPath(subtitlePath);
  const titleSize = width >= 900 ? 48 : 36;
  const subSize = width >= 900 ? 20 : 16;
  const fadeOutStart = Math.max(duration - 0.7, duration * 0.75);
  const titleAlpha = looping
    ? 'if(lt(t,0.35),t/0.35,1)'
    : `if(lt(t,0.35),t/0.35,if(gt(t,${fadeOutStart}),(${duration}-t)/0.7,1))`;
  const subAlpha = looping
    ? 'if(lt(t,0.7),0,if(lt(t,1.1),(t-0.7)/0.4,1))'
    : `if(lt(t,0.7),0,if(lt(t,1.1),(t-0.7)/0.4,if(gt(t,${fadeOutStart}),(${duration}-t)/0.7,1)))`;

  const filters = [
    'format=gbrp',
    `geq=r='${r}':g='${g}':b='${b}'`,
    'format=yuv420p',
    'noise=alls=6:allf=t+u',
    'vignette=PI/5',
    `drawtext=fontfile='${fontBold}':textfile='${titleFile}':fontsize=${titleSize}:fontcolor=white:line_spacing=10:` +
      `x=(w-text_w)/2:y=(h-text_h)/2-36:shadowcolor=black@0.55:shadowx=0:shadowy=4:` +
      `alpha='${titleAlpha}'`,
    `drawtext=fontfile='${fontRegular}':textfile='${subtitleFile}':fontsize=${subSize}:fontcolor=white@0.88:line_spacing=8:` +
      `x=(w-text_w)/2:y=(h-text_h)/2+${titleSize}:shadowcolor=black@0.45:shadowx=0:shadowy=2:` +
      `alpha='${subAlpha}'`,
  ];

  if (!looping) {
    filters.push(`fade=t=in:st=0:d=0.4,fade=t=out:st=${fadeOutStart}:d=0.7`);
  }

  return filters.join(',');
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 8000) {
        stderr = stderr.slice(-8000);
      }
    });

    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) {
        resolve(stdout.trim());
        return;
      }
      reject(new Error(`${command} exited with code ${code}: ${stderr.trim()}`));
    });
  });
}

function runFfmpeg(args) {
  return runCommand('ffmpeg', args);
}

async function probeDuration(filePath) {
  const output = await runCommand('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'csv=p=0',
    filePath,
  ]);
  return Number.parseFloat(output);
}

async function renderBed({
  prompt,
  style,
  aspect,
  bedDuration,
  looping,
  totalDuration,
  width,
  height,
  seed,
  workDir,
  onStage,
}) {
  const title = wrapLines(prompt, aspect === '16:9' ? 28 : 18, 3);
  const subtitle = `${STYLES[style].label}  ·  ${aspect}  ·  ${formatDuration(totalDuration)}`;
  const titlePath = path.join(workDir, 'title.txt');
  const subtitlePath = path.join(workDir, 'subtitle.txt');
  await fs.writeFile(titlePath, title, 'utf8');
  await fs.writeFile(subtitlePath, subtitle, 'utf8');

  const vf = buildVideoFilter({
    width,
    height,
    style,
    seed,
    titlePath,
    subtitlePath,
    duration: bedDuration,
    looping,
  });
  const [f1, f2] = STYLES[style].freqs;
  const bedPath = path.join(workDir, 'bed.mp4');
  if (onStage) {
    onStage('rendering_bed');
  }

  await runFfmpeg([
    '-y',
    '-f',
    'lavfi',
    '-i',
    `color=c=black:s=${width}x${height}:d=${bedDuration}:r=${FRAME_RATE}`,
    '-f',
    'lavfi',
    '-i',
    `sine=frequency=${f1}:sample_rate=44100:duration=${bedDuration}`,
    '-f',
    'lavfi',
    '-i',
    `sine=frequency=${f2}:sample_rate=44100:duration=${bedDuration}`,
    '-f',
    'lavfi',
    '-i',
    `anoisesrc=color=pink:sample_rate=44100:duration=${bedDuration}`,
    '-filter_complex',
    `[0:v]${vf}[v];` +
      `[1:a]volume=0.08[a1];[2:a]volume=0.05[a2];[3:a]lowpass=f=380,volume=0.04[a3];` +
      `[a1][a2][a3]amix=inputs=3:duration=first:normalize=0,afade=t=in:st=0:d=0.4[a]`,
    '-map',
    '[v]',
    '-map',
    '[a]',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '23',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '96k',
    '-movflags',
    '+faststart',
    '-shortest',
    bedPath,
  ]);

  return bedPath;
}

async function assembleDuration(bedPath, outputPath, duration, onStage) {
  if (onStage) {
    onStage('assembling');
  }

  const loops = Math.max(1, Math.ceil(duration / BED_SECONDS));
  const listPath = path.join(path.dirname(bedPath), 'concat.txt');
  const escaped = bedPath.replace(/'/g, "'\\''");
  const lines = Array.from({ length: loops }, () => `file '${escaped}'`).join('\n');
  await fs.writeFile(listPath, `${lines}\n`, 'utf8');

  await runFfmpeg([
    '-y',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    listPath,
    '-t',
    String(duration),
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    outputPath,
  ]);
}

async function generateVideo({
  prompt,
  style = 'cinematic',
  duration = 1200,
  aspect = '16:9',
  outputPath,
  workDir,
  onStage,
}) {
  if (!STYLES[style]) {
    throw new Error(`Unknown style: ${style}`);
  }
  if (!ASPECTS[aspect]) {
    throw new Error(`Unknown aspect: ${aspect}`);
  }

  const { width, height } = ASPECTS[aspect];
  const seed = hashSeed(`${prompt}|${style}|${aspect}|${duration}`);
  const looping = duration > BED_SECONDS;
  const bedDuration = looping ? BED_SECONDS : duration;

  await fs.mkdir(workDir, { recursive: true });
  const bedPath = await renderBed({
    prompt,
    style,
    aspect,
    bedDuration,
    looping,
    totalDuration: duration,
    width,
    height,
    seed,
    workDir,
    onStage,
  });

  const tmpOut = path.join(workDir, 'out.mp4');
  if (looping) {
    await assembleDuration(bedPath, tmpOut, duration, onStage);
  } else {
    await fs.copyFile(bedPath, tmpOut);
  }

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.copyFile(tmpOut, outputPath);
  const stats = await fs.stat(outputPath);
  const actualDuration = await probeDuration(outputPath);

  return {
    width,
    height,
    bytes: stats.size,
    seed,
    duration: actualDuration,
    looping,
  };
}

module.exports = {
  STYLES,
  ASPECTS,
  DURATIONS,
  BED_SECONDS,
  generateVideo,
  wrapLines,
  formatDuration,
  probeDuration,
};
