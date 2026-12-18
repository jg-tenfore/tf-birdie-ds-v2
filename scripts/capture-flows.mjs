#!/usr/bin/env node
/**
 * Thumbnails for Prototypes › Alt › Flows: .storybook/static/docs/flows/<key>.webp.
 *
 * Reads src/stories/flows/flow-shots.json (the flow pages read it too), opens each shot's `url`
 * on the running prototype — or its `story` on the running Storybook — with `presenter=0`, so
 * the device panel is hidden, and shoots only the device:
 *
 *  - tablet: the `[data-device-stage]` box (src/App.tsx), 1280×800 on the Clover Mini, kept at 1×;
 *  - phone: the real-size box inside `[data-phone-stage]` (src/mobile-prototype/PhoneStage.tsx),
 *    360×800 on the Quest handheld, at 2× (720 wide);
 *  - story: the element exactly the device's size (Storybook's device frame), else the story root.
 *
 * Both are at least 2× their thumbnail on the map (420 and 240 wide), and big enough for the
 * lightbox. Converted with cwebp, as scripts/capture-screens.mjs does (sharp isn't installed).
 *
 *   node scripts/capture-flows.mjs [key ...]
 *   PROTOTYPE_URL=http://localhost:5185 STORYBOOK_URL=http://localhost:6035 node scripts/capture-flows.mjs
 *
 * Exits 1 if a shot fails or a page throws.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, '.storybook/static/docs/flows');
const SHOTS_FILE = path.join(ROOT, 'src/stories/flows/flow-shots.json');
const PROTO = (process.env.PROTOTYPE_URL ?? 'http://localhost:5185').replace(/\/$/, '');
const SB = (process.env.STORYBOOK_URL ?? 'http://localhost:6035').replace(/\/$/, '');
const CWEBP = process.env.CWEBP ?? (fs.existsSync('/opt/homebrew/bin/cwebp') ? '/opt/homebrew/bin/cwebp' : 'cwebp');

/** CSS viewport and pixel ratio per device (src/pos/devices.ts), and the Storybook device global. */
const DEVICES = {
  tablet: { width: 1280, height: 800, scale: 1, global: 'clover-mini' },
  phone: { width: 360, height: 800, scale: 2, global: 'quest-handheld' },
};

/** The shot's URL with `presenter=0` added to its query (before the hash). */
function urlFor(shot) {
  if (shot.story) {
    const q = new URLSearchParams({ id: shot.story, viewMode: 'story', globals: `device:${DEVICES[shot.device].global}` });
    return `${SB}/iframe.html?${q}`;
  }
  const url = new URL(shot.url, PROTO);
  url.searchParams.set('presenter', '0');
  return url.toString();
}

/** The rect of the element to shoot, in page coordinates. */
async function deviceRect(page, shot) {
  const d = DEVICES[shot.device];
  return page.evaluate(
    ([kind, w, h]) => {
      const rectOf = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height };
      };
      const fits = (el) => {
        const r = el.getBoundingClientRect();
        return Math.abs(r.width - w) < 1.5 && Math.abs(r.height - h) < 1.5;
      };
      if (kind === 'tablet') {
        const el = document.querySelector('[data-device-stage]');
        if (el) return rectOf(el);
      }
      if (kind === 'phone') {
        const el = document.querySelector('[data-phone-stage] > * > *');
        if (el) return rectOf(el);
      }
      // A story (or a stage the markup no longer marks): the outermost element of the device's size.
      const exact = [...document.querySelectorAll('body *')].find(fits);
      if (exact) return rectOf(exact);
      const root = document.querySelector('#storybook-root > *') ?? document.querySelector('#storybook-root');
      return root ? rectOf(root) : null;
    },
    [shot.story ? 'story' : shot.device, d.width, d.height],
  );
}

/**
 * A story's play() runs to its end, which is often past the moment a shot is about (the manager PIN,
 * the refund plan, a split half paid). A shot with `at` (a selector) or `when` (a JS expression) stops
 * the play there: before each scripted pointer, key or input event, the condition is checked, and once
 * it holds every later scripted event is dropped, so the screen stays on that moment.
 */
function freezeAt({ at, when }) {
  const holds = () => {
    try {
      return at ? !!document.querySelector(at) : !!(0, eval)(when);
    } catch {
      return false;
    }
  };
  const SCRIPTED = /^(pointer|mouse|key|click|dblclick|input|beforeinput|change|touch|select)/;
  const dispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function (e) {
    if (!e.isTrusted && SCRIPTED.test(e.type)) {
      if (!window.__flowFrozen && holds()) window.__flowFrozen = true;
      if (window.__flowFrozen) return true;
    }
    return dispatch.call(this, e);
  };
}

const shots = JSON.parse(fs.readFileSync(SHOTS_FILE, 'utf8'));
const only = process.argv.slice(2);
const unknown = only.filter((k) => !(k in shots));
if (unknown.length) {
  console.error(`Not in flow-shots.json: ${unknown.join(', ')}`);
  process.exit(1);
}

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'birdie-flows-'));
const browser = await chromium.launch();
const failed = [];

for (const [key, shot] of Object.entries(shots)) {
  if (only.length && !only.includes(key)) continue;
  const d = DEVICES[shot.device];
  if (!d || !(shot.url || shot.story)) {
    failed.push({ key, errors: ['needs device "tablet" or "phone", and a url or a story'] });
    continue;
  }
  // Room around the device so the app renders at 1:1 (the stage never scales up).
  const ctx = await browser.newContext({
    viewport: { width: Math.max(1600, d.width + 160), height: Math.max(1100, d.height + 160) },
    deviceScaleFactor: d.scale,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (shot.at || shot.when) await page.addInitScript(freezeAt, { at: shot.at ?? null, when: shot.when ?? null });
  try {
    await page.goto(urlFor(shot), { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    // Let entrance animations, lazy images and any story play() settle.
    await page.waitForTimeout(shot.story ? 3000 : 1800);
    const rect = await deviceRect(page, shot);
    if (!rect || rect.width < 10) throw new Error('no device on the page');
    if (shot.at || shot.when) {
      if (!(await page.evaluate(() => window.__flowFrozen === true))) throw new Error(`never reached ${shot.at ?? shot.when}`);
      // The story's play() stalls once frozen and then fails its own checks: that is expected.
      errors.length = 0;
    }
    const png = path.join(tmp, `${key}.png`);
    await page.screenshot({ path: png, clip: rect, animations: 'disabled' });
    execFileSync(CWEBP, ['-quiet', '-q', '80', png, '-o', path.join(OUT, `${key}.webp`)]);
    console.log(`✓ ${key}  (${shot.device}, ${Math.round(rect.width)}×${Math.round(rect.height)})`);
  } catch (e) {
    errors.push(e.message);
    console.error(`✗ ${key}: ${e.message}`);
  }
  if (errors.length) failed.push({ key, errors });
  await ctx.close();
}

await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
if (failed.length) {
  console.error(JSON.stringify(failed, null, 2));
  process.exit(1);
}
console.log(`→ ${path.relative(ROOT, OUT)}/`);
