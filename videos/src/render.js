// Rendert ein Video: Bild für Bild aus stage.html (Playwright) + Sprachaufnahmen (ffmpeg).
// Aufruf: node render.js <video.json> <ausgabe.mp4>

const { chromium } = require('playwright');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const FPS = 25;

async function main() {
  const [jsonPath, outPath] = process.argv.slice(2);
  const video = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  const frames = Math.ceil(video.total * FPS);
  const silentPath = outPath.replace(/\.mp4$/, '.video.mp4');

  // 1) Bilder -> ffmpeg (stumme Videospur)
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '24', '-pix_fmt', 'yuv420p', silentPath],
    { stdio: ['pipe', 'inherit', 'inherit'] });

  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 720, height: 1280 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.join(__dirname, 'stage.html'));
  await page.evaluate((v) => window.setup(v), video);
  await page.evaluate(() => document.fonts.ready);

  for (let i = 0; i < frames; i++) {
    await page.evaluate((t) => window.renderAt(t), i / FPS);
    const jpg = await page.screenshot({ type: 'jpeg', quality: 92 });
    if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 250 === 0) process.stderr.write(`  ${path.basename(outPath)}: ${Math.round((i / frames) * 100)} %\n`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close();

  // 2) Tonspur: jede Szene an ihrer Startzeit einblenden
  const inputs = [];
  const filters = [];
  video.scenes.forEach((s, i) => {
    inputs.push('-i', s.audio);
    const delay = Math.round((s.start + s.voiceOffset) * 1000);
    filters.push(`[${i + 1}:a]adelay=${delay}|${delay}[a${i}]`);
  });
  const mix = video.scenes.map((_, i) => `[a${i}]`).join('') +
    `amix=inputs=${video.scenes.length}:normalize=0,apad,atrim=0:${video.total.toFixed(2)},loudnorm=I=-16:TP=-1.5[aout]`;

  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', silentPath, ...inputs,
    '-filter_complex', [...filters, mix].join(';'),
    '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart', '-shortest', outPath]);
  fs.unlinkSync(silentPath);
}

main().catch((e) => { console.error(e); process.exit(1); });
