#!/usr/bin/env node
/**
 * Render the game's five showcase views to PNG.
 *
 *   npm run screenshots
 *
 * It builds dist/, serves it under a sub-path with a tiny static server
 * (proving the bundle is path-independent), launches headless Chromium
 * with SwiftShader WebGL, drives the `window.__solhavn` debug hook and
 * saves the pictures in screenshots/. Any page console error, uncaught
 * exception or failed request fails the run.
 */

import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = join(ROOT, 'dist');
const OUT = join(ROOT, 'screenshots');
const BASE = '/solhavn/';
const VIEWPORT = { width: 1280, height: 720 };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

function fail(message) {
  console.error(`\nScreenshots failed: ${message}`);
  process.exit(1);
}

/** Prefer an explicit CHROME_PATH, then system Chrome, then Playwright's cache. */
function findChrome() {
  const candidates = [process.env.CHROME_PATH, '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  const cache = join(process.env.HOME ?? '', '.cache', 'ms-playwright');
  if (existsSync(cache)) {
    const revisions = readdirSync(cache)
      .filter((name) => name.startsWith('chromium-'))
      .sort()
      .reverse();
    for (const revision of revisions) {
      for (const relative of ['chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) {
        const candidate = join(cache, revision, relative);
        if (existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

function build() {
  console.log('Building dist/ ...');
  const result = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit' });
  if (result.status !== 0) fail(`npm run build exited with ${result.status}`);
}

function serve() {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (!url.pathname.startsWith(BASE)) {
      response.writeHead(404).end('Not found');
      return;
    }
    let relative = decodeURIComponent(url.pathname.slice(BASE.length));
    if (relative === '' || relative.endsWith('/')) relative += 'index.html';
    const file = normalize(join(DIST, relative));
    if (!file.startsWith(DIST + sep) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, { 'content-type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream' });
    response.end(readFileSync(file));
  });
  return new Promise((resolvePromise) => {
    server.listen(0, '127.0.0.1', () => resolvePromise(server));
  });
}

async function main() {
  if (!process.argv.includes('--skip-build')) build();
  if (!existsSync(join(DIST, 'index.html'))) fail('dist/index.html is missing; run npm run build first');

  const chrome = findChrome();
  if (!chrome) fail('no Chromium/Chrome found; set CHROME_PATH');

  mkdirSync(OUT, { recursive: true });
  const server = await serve();
  const { port } = server.address();
  const url = `http://127.0.0.1:${port}${BASE}`;
  console.log(`Serving dist/ at ${url}`);

  const browser = await chromium.launch({
    executablePath: chrome,
    headless: true,
    args: [
      '--no-sandbox',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--enable-webgl',
      '--disable-dev-shm-usage',
    ],
  });

  const errors = [];
  try {
    const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`console error: ${message.text()}`);
    });
    page.on('pageerror', (error) => errors.push(`page error: ${error.message}`));
    page.on('response', (response) => {
      if (response.status() >= 400) errors.push(`HTTP ${response.status()} for ${response.url()}`);
    });
    page.on('requestfailed', (request) => errors.push(`request failed: ${request.url()} (${request.failure()?.errorText})`));

    await page.goto(url, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__solhavn?.ready === true, null, { timeout: 30_000 });
    // Let the HUD entrance transitions settle before the first frame.
    await page.waitForTimeout(1200);

    const shot = async (name) => {
      const file = join(OUT, name);
      await page.screenshot({ path: file });
      console.log(`  saved screenshots/${name}`);
    };

    // Stand 2.3 m from a villager, facing them, with the camera behind.
    const nearVillager = (x, z, spotX, spotZ) =>
      page.evaluate(
        ([x, z, spotX, spotZ]) => {
          const hook = window.__solhavn;
          const yaw = Math.atan2(-(spotX - x), -(spotZ - z));
          hook.closeAll();
          hook.teleport(x, z, yaw);
          // Three-quarter view from the side: straight behind the avatar
          // would hide the villager being talked to.
          hook.setCamera(yaw + 0.85, 0.24, 5.5);
        },
        [x, z, spotX, spotZ],
      );

    // 01 - the opening harbour sightline, HUD only.
    await shot('01-opening-sightline.png');

    // 02 - walking up to Liv in the meadow: "..." bubble and interact prompt.
    await nearVillager(-37.3, 11.1, -36, 13);
    await page.waitForTimeout(1400);
    await shot('02-approach-villager.png');

    // 03 - the same villager talking, both characters facing each other.
    await page.evaluate(() => window.__solhavn.talkTo('liv'));
    await page.waitForTimeout(1400);
    await shot('03-dialogue.png');

    // 04 - the lighthouse signal minigame, captured while a lantern is lit.
    await page.evaluate(() => {
      const hook = window.__solhavn;
      hook.closeAll();
      // Stand on the cliff path west of the lanterns, facing the lighthouse.
      const yaw = -1.397;
      hook.teleport(15, 5, yaw);
      // The lamp room sits 14 m above the cliff, so the camera needs a long
      // boom and the lowest pitch to keep the tower, the three lanterns and
      // the avatar in frame together.
      hook.setCamera(yaw, -0.12, 14);
      hook.startMinigame('odd');
    });
    // Wait for the input round, then hold one lantern lit: a single flash
    // is shorter than a software-rendered screenshot takes.
    await page.waitForFunction(
      () => document.querySelector('.minigame-status')?.textContent?.includes('repeat it'),
      null,
      { timeout: 120_000 },
    );
    await page.evaluate(() => window.__solhavn.holdLantern(1, 12));
    await page.waitForTimeout(250);
    await shot('04-lighthouse-signal.png');

    // 05 - the illustrated village map.
    await page.evaluate(() => {
      window.__solhavn.closeAll();
      window.__solhavn.openMap();
    });
    await page.waitForTimeout(800);
    await shot('05-village-map.png');

    if (errors.length) {
      console.error('\nThe page reported errors:');
      for (const error of errors) console.error(`  - ${error}`);
      process.exitCode = 1;
    } else {
      console.log('\nAll five screenshots saved with no console errors or failed requests.');
    }
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((error) => fail(error?.stack ?? String(error)));
