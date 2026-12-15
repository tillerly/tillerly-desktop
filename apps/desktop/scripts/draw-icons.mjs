#!/usr/bin/env node
/**
 * Draws the Runner app's icons (D157) into apps/runner/assets, which the bundle copies: the tray's
 * mark of each state of the Runner, for macOS's menu bar and Linux's panels, and the application's
 * icon for the launchers — run again by hand after a change of the brand's mark.
 *
 * The files it writes:
 *
 *   tray-<state>Template.png, @2x   the helm (D140) with its state's mark, black on transparent: a
 *                                   template image the macOS menu bar tints
 *   tray-<state>-light.png, @2x     the same, white, for Linux's panels, which are dark
 *   icon.png, icon.icns             the helm of the brand (design/dashboard/brand/favicon/icon-512.png),
 *                                   for the launchers of Linux and macOS
 *
 * The states: online (a filled dot), connecting (a hollow one), stopped (the helm struck), problem (an
 * exclamation mark) — offline, not paired, revoked. The helm is the mark of the brand as the site draws
 * it (tillerly-mark-black.svg: eight spokes, the hub's two eyes), its shapes drawn here, four by four
 * samples a pixel.
 *
 *   node apps/runner/scripts/draw-icons.mjs     run again after a change of the mark; the files are
 *                                               committed
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32, deflateSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = resolve(root, 'assets');
const BRAND_ICON = resolve(
  root,
  '..',
  '..',
  'design',
  'dashboard',
  'brand',
  'favicon',
  'icon-512.png',
);

// The mark, in its 32-unit view box.
const segment = (x, y, [ax, ay, bx, by]) => {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
};
const roundedRect = (x, y, [left, top, right, bottom, r]) => {
  const cx = Math.max(left + r, Math.min(right - r, x));
  const cy = Math.max(top + r, Math.min(bottom - r, y));
  return Math.hypot(x - cx, y - cy) <= r;
};
// The mark of the brand, as the site draws it (site/brand/tillerly-mark-black.svg, its favicon's): a ring,
// eight spokes with round ends, and the hub with its two eyes.
const SPOKES = [
  [27, 16, 30.5, 16],
  [23.8, 23.8, 26.25, 26.25],
  [16, 27, 16, 30.5],
  [8.2, 23.8, 5.75, 26.25],
  [5, 16, 1.5, 16],
  [8.2, 8.2, 5.75, 5.75],
  [16, 5, 16, 1.5],
  [23.8, 8.2, 26.25, 5.75],
];
const RING = { radius: 10, half: 1.5 };
const SPOKE_HALF = 1.3;
const HUB = [10, 11.5, 22, 20.5, 3];
const EYES = [
  [12.9, 14, 14.9, 18, 0.7],
  [17.1, 14, 19.1, 18, 0.7],
];
const helm = (x, y) =>
  Math.abs(Math.hypot(x - 16, y - 16) - RING.radius) <= RING.half ||
  SPOKES.some((spoke) => segment(x, y, spoke) <= SPOKE_HALF) ||
  (roundedRect(x, y, HUB) && !EYES.some((eye) => roundedRect(x, y, eye)));

// Each state: what it cuts out of the helm, and its mark.
const BADGE = [26, 26];
const nearBadge = (x, y, r) => Math.hypot(x - BADGE[0], y - BADGE[1]) <= r;
const STRIKE = [3, 29, 29, 3];
const STATES = {
  online: { cut: (x, y) => nearBadge(x, y, 7.5), mark: (x, y) => nearBadge(x, y, 5) },
  connecting: {
    cut: (x, y) => nearBadge(x, y, 7.5),
    mark: (x, y) => Math.abs(Math.hypot(x - BADGE[0], y - BADGE[1]) - 4) <= 1.25,
  },
  stopped: {
    cut: (x, y) => segment(x, y, STRIKE) <= 3.6,
    mark: (x, y) => segment(x, y, STRIKE) <= 1.6,
  },
  problem: {
    cut: (x, y) => nearBadge(x, y, 7.5),
    mark: (x, y) =>
      segment(x, y, [26, 21, 26, 26.6]) <= 1.35 || Math.hypot(x - 26, y - 30.1) <= 1.4,
  },
};

const SAMPLES = 4;
const coverage = (state, px, py, size) => {
  const unit = 32 / size;
  let inside = 0;
  for (let sy = 0; sy < SAMPLES; sy += 1) {
    for (let sx = 0; sx < SAMPLES; sx += 1) {
      const x = (px + (sx + 0.5) / SAMPLES) * unit;
      const y = (py + (sy + 0.5) / SAMPLES) * unit;
      if ((helm(x, y) && !state.cut(x, y)) || state.mark(x, y)) inside += 1;
    }
  }
  return inside / (SAMPLES * SAMPLES);
};

const chunk = (type, data) => {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
};

const png = (size, pixel) => {
  const rows = [];
  for (let y = 0; y < size; y += 1) {
    const row = Buffer.alloc(1 + size * 4);
    for (let x = 0; x < size; x += 1) row.set(pixel(x, y), 1 + x * 4);
    rows.push(row);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
};

const tray = (state, size, shade) =>
  png(size, (x, y) => [shade, shade, shade, Math.round(255 * coverage(STATES[state], x, y, size))]);

// An icns of one 512 px PNG (ic09): Finder and the Dock scale it.
const icns = (image) => {
  const entry = Buffer.alloc(8);
  entry.write('ic09', 0, 'ascii');
  entry.writeUInt32BE(8 + image.length, 4);
  const header = Buffer.alloc(8);
  header.write('icns', 0, 'ascii');
  header.writeUInt32BE(8 + 8 + image.length, 4);
  return Buffer.concat([header, entry, image]);
};

mkdirSync(out, { recursive: true });
for (const state of Object.keys(STATES)) {
  writeFileSync(resolve(out, `tray-${state}Template.png`), tray(state, 16, 0));
  writeFileSync(resolve(out, `tray-${state}Template@2x.png`), tray(state, 32, 0));
  writeFileSync(resolve(out, `tray-${state}-light.png`), tray(state, 22, 255));
  writeFileSync(resolve(out, `tray-${state}-light@2x.png`), tray(state, 44, 255));
}
const brand = readFileSync(BRAND_ICON);
writeFileSync(resolve(out, 'icon.png'), brand);
writeFileSync(resolve(out, 'icon.icns'), icns(brand));
// A preview of the states, large, for whoever changes the mark (not shipped: scripts/ only).
if (process.argv.includes('--preview')) {
  for (const state of Object.keys(STATES)) {
    writeFileSync(
      resolve(process.argv.at(-1), `preview-${state}.png`),
      png(128, (x, y) => {
        const a = Math.round(255 * coverage(STATES[state], x, y, 128));
        return [0, 0, 0, a];
      }),
    );
  }
}
