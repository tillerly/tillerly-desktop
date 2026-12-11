#!/usr/bin/env node
/**
 * The videos of the end-to-end tests made readable: each test's `video.webm` (npm run e2e films every
 * test, e2e/playwright.config.ts) turned into contact sheets — the frames where the page changed,
 * in order, left to right and top to bottom, twelve to a sheet — that the reviewer opens as images and reads against
 * the design and what the flow must do (SKILL.md, "Watch the videos").
 *
 *   node .claude/skills/standards-review/frames.mjs                 every test of the last run
 *   node .claude/skills/standards-review/frames.mjs outcomes run    the tests whose folder names one
 *
 * Prints the screenshot each test ends on too (`test-finished-1.png`): a video lags the page and loses
 * its last moments, so the end state is read there, never on the last frames of the video.
 *
 * Writes `video-frames-01.png`, `video-frames-02.png`… beside each video, in e2e/.stack/results/<test>/ (git
 * ignores it), and prints them. Needs ffmpeg on the PATH (`brew install ffmpeg`): the one Playwright
 * downloads only encodes. Exit code 1 when there is no video or no ffmpeg; it reads, it does not gate.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { basename, join, relative } from 'node:path';

const ROOT = process.cwd();
const RESULTS = join(ROOT, 'e2e', '.stack', 'results');
const filters = process.argv.slice(2);

// A frame is kept when this much of the picture changed since the one before (0–1): low enough that a
// toast or a button going away is kept. A test lasts a second or two, its end state its last frames:
// the first and the last frame are always kept, and a frame at least every few seconds of a wait.
const SCENE_CHANGE = 0.002;
const AT_LEAST_EVERY_SECONDS = 4;
const SHEET = { columns: 3, rows: 4, frameWidth: 640 };

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const hasFfmpeg = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' }).status === 0;
if (!hasFfmpeg) fail('frames: ffmpeg is not on the PATH (brew install ffmpeg).');
if (!existsSync(RESULTS)) fail(`frames: no ${relative(ROOT, RESULTS)} — run npm run e2e first.`);

const tests = readdirSync(RESULTS, { withFileTypes: true })
  // Playwright's own working folders (.playwright-artifacts-N) hold the videos still being written.
  .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
  .map((entry) => join(RESULTS, entry.name))
  .filter((dir) => filters.length === 0 || filters.some((filter) => dir.includes(filter)));

const videosOf = (dir) =>
  readdirSync(dir)
    .filter((name) => name.endsWith('.webm'))
    .map((name) => join(dir, name));

// How many frames the video has: its last one is the end state the test asserted.
const frameCountOf = (video) => {
  const probe = spawnSync(
    'ffprobe',
    ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', video],
    { encoding: 'utf8' },
  );
  return Number.parseInt(probe.stdout.trim(), 10);
};

const filterOf = (frames) =>
  [
    `select='${[
      'eq(n\\,0)',
      `eq(n\\,${frames - 1})`,
      `gt(scene\\,${SCENE_CHANGE})`,
      `gte(t-prev_selected_t\\,${AT_LEAST_EVERY_SECONDS})`,
    ].join('+')}'`,
    `scale=${SHEET.frameWidth}:-1`,
    `tile=${SHEET.columns}x${SHEET.rows}:padding=4:margin=4:color=gray`,
  ].join(',');

// A test that opens a second browser has a video each: video.webm, video-1.webm…
const sheetsOf = (video) => {
  const dir = join(video, '..');
  const prefix = `${basename(video, '.webm')}-frames-`;
  const sheets = () =>
    readdirSync(dir)
      .filter((name) => name.startsWith(prefix) && name.endsWith('.png'))
      .sort();
  sheets().forEach((name) => rmSync(join(dir, name)));
  const pattern = join(dir, `${prefix}%02d.png`);
  const run = spawnSync(
    'ffmpeg',
    ['-v', 'error', '-i', video, '-vf', filterOf(frameCountOf(video)), '-fps_mode', 'vfr', pattern],
    { encoding: 'utf8' },
  );
  if (run.status !== 0) return [`  ${relative(ROOT, video)}: ffmpeg failed — ${run.stderr.trim()}`];
  return sheets().map((name) => `  ${relative(ROOT, join(dir, name))}`);
};

// The screenshots Playwright takes as a test ends (test-finished-1.png…): the end state the test
// asserted, which the video, lagging the page, may never reach.
const endStatesOf = (dir) =>
  readdirSync(dir)
    .filter((name) => name.startsWith('test-finished-') && name.endsWith('.png'))
    .sort()
    .map((name) => `  end state: ${relative(ROOT, join(dir, name))}`);

const report = tests.map((dir) => {
  const videos = videosOf(dir);
  const lines = videos.flatMap(sheetsOf);
  const none = videos.length === 0 ? ['  no video: the test opened no page'] : [];
  return [relative(RESULTS, dir)].concat(none, lines, endStatesOf(dir)).join('\n');
});

if (report.length === 0) fail('frames: no test of the last run matches.');
console.log(report.join('\n\n'));
