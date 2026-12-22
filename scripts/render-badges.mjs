// renders scripts/designs through headless chrome, which draws what librsvg cannot: css, smil, blend modes
// usage: node scripts/render-badges.mjs [part-of-slug]   CHROME=<path> overrides the browser
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const DESIGNS = join(root, 'scripts', 'designs');
const OUT = join(root, 'public', 'badges');
const LOOPS = JSON.parse(readFileSync(join(DESIGNS, 'loops.json'), 'utf8'));
const SIZES = { 1: 18, 2: 36, 4: 72 };
const FPS = 20;
const PORT = 9333;
const only = process.argv[2];

const chrome = spawn(
  process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${join(tmpdir(), 'moddex-badge-cdp')}`,
    '--hide-scrollbars',
    'about:blank'
  ]
);
chrome.on('error', (error) => {
  console.error(`no chrome: ${error.message}. Set CHROME to the browser binary`);
  process.exit(1);
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let pages = [];
for (let i = 0; i < 50 && !pages.find((p) => p.type === 'page'); i++) {
  await sleep(200);
  pages = await fetch(`http://127.0.0.1:${PORT}/json/list`)
    .then((r) => r.json())
    .catch(() => []);
}

const ws = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl);
await new Promise((resolve) => ws.addEventListener('open', resolve));
let seq = 0;
const waiting = new Map();
ws.addEventListener('message', (event) => {
  const msg = JSON.parse(event.data);
  waiting.get(msg.id)?.(msg);
  waiting.delete(msg.id);
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, (m) =>
      m.error ? reject(new Error(JSON.stringify(m.error))) : resolve(m.result)
    );
    ws.send(JSON.stringify({ id, method, params }));
  });
const evaluate = async (expression) => {
  const result = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true
  });
  if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
  return result.result.value;
};

await send('Emulation.setDeviceMetricsOverride', {
  width: 200,
  height: 200,
  deviceScaleFactor: 1,
  mobile: false
});
await send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
await evaluate(`document.body.style.margin='0';document.body.style.background='transparent'`);

const load = (svg, size) =>
  evaluate(`(() => { document.body.innerHTML = ${JSON.stringify(svg)};
    const s = document.querySelector('svg'); s.setAttribute('width', ${size}); s.setAttribute('height', ${size});
    s.style.display = 'block'; s.pauseAnimations(); document.getAnimations().forEach(a => a.pause()); return true; })()`);

const seek = (seconds) =>
  evaluate(`new Promise(r => { document.querySelector('svg').setCurrentTime(${seconds});
    document.getAnimations().forEach(a => { a.currentTime = ${seconds * 1000}; });
    requestAnimationFrame(() => requestAnimationFrame(() => r(true))); })`);

const shot = async (size) =>
  Buffer.from(
    (
      await send('Page.captureScreenshot', {
        format: 'png',
        clip: { x: 0, y: 0, width: size, height: size, scale: 1 }
      })
    ).data,
    'base64'
  );

const files = readdirSync(DESIGNS).filter((f) => f.endsWith('.svg') && (!only || f.includes(only)));

for (const file of files) {
  const slug = file.replace(/\.svg$/, '');
  const svg = readFileSync(join(DESIGNS, file), 'utf8');
  const dir = join(OUT, slug);
  mkdirSync(dir, { recursive: true });

  if (!LOOPS[slug]) {
    // a still is drawn at each size rather than shrunk, like the sharp-drawn marks
    for (const [factor, size] of Object.entries(SIZES)) {
      await load(svg, size);
      await seek(0);
      await sharp(await shot(size))
        .webp({ quality: 92 })
        .toFile(join(dir, `${factor}x.webp`));
    }
    console.log(slug.padEnd(28), 'still');
    continue;
  }

  // frames at 72 and shrunk, so every density shows the same instant of the loop
  await load(svg, 72);
  const frames = Math.round(LOOPS[slug] * FPS);
  const shots = [];
  for (let f = 0; f < frames; f++) {
    await seek(f / FPS);
    shots.push(await shot(72));
  }

  for (const [factor, size] of Object.entries(SIZES)) {
    const sized = await Promise.all(
      shots.map((b) => sharp(b).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer())
    );
    await sharp(sized, { join: { animated: true } })
      .webp({ loop: 0, delay: Array(sized.length).fill(1000 / FPS), quality: 85, effort: 6 })
      .toFile(join(dir, `${factor}x.webp`));
  }
  const kb = (factor) => (statSync(join(dir, `${factor}x.webp`)).size / 1024).toFixed(0);
  console.log(slug.padEnd(28), `${frames} frames`, `${kb(1)} / ${kb(2)} / ${kb(4)} KB`);
}

ws.close();
// closing the browser over cdp ends every child process, killing the launcher does not
const version = await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.json());
const browser = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((resolve) => browser.addEventListener('open', resolve));
browser.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
await sleep(1500);
process.exit(0);
