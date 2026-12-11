// The source of the Prompts references (07-PROMPTS.md): the Prompt Library and the Prompt Studio,
// 13-… to 25-…. It writes static HTML pages, inline styles only, the colours the variables of
// tokens.css (light and .dark), so that every page shares one sidebar, one header and one palette.
//
//   node design/dashboard/reference/source/WPrompts.mjs          writes reference/html/
//   node design/dashboard/reference/source/WPrompts.mjs --png    and reference/png/, 1,440 × 900
//
// The PNGs need the repository's Playwright and its Chromium (npx playwright install chromium).
// Design files: never imported by the app, never copied into it (README.md).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const HTML_DIR = fileURLToPath(new URL('../html/', import.meta.url));
const PNG_DIR = fileURLToPath(new URL('../png/', import.meta.url));
const TOKENS = fileURLToPath(new URL('../../tokens.css', import.meta.url));

// ── Tokens ─────────────────────────────────────────────────────────────────────────────────────
// The :root and .dark blocks of tokens.css, read as they are, so a page never holds a hex of its own.
const tokenBlocks = () => {
  const css = readFileSync(TOKENS, 'utf8');
  const root = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')) + 1);
  const dark = css.slice(css.indexOf('.dark {'), css.indexOf('}', css.indexOf('.dark {')) + 1);
  return root.concat('\n', dark);
};

const SANS = 'font-family: Geist, ui-sans-serif, system-ui, sans-serif';
const MONO = "font-family: 'Geist Mono', ui-monospace, SFMono-Regular, monospace";

const esc = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

const doc = ({ title, dark, body }) =>
  [
    '<!doctype html>',
    `<html lang="en"${dark ? ' class="dark"' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">`,
    `<title>${esc(title)} — Tillerly</title>`,
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap">',
    '<style>',
    tokenBlocks(),
    'body{margin:0;background:var(--background)}',
    'a{color:inherit}',
    '.h:hover{background:var(--secondary)}',
    '</style></head><body>',
    `<div style="${SANS}; color: var(--foreground); background: var(--background); width: 100%; height: 900px; font-size: 13px; line-height: 1.45; display: flex; overflow: hidden; position: relative">`,
    body,
    '</div></body></html>',
  ].join('\n');

// ── Icons (Lucide's paths, 24 × 24, stroke) ────────────────────────────────────────────────────
const ICONS = {
  inbox:
    '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  workflow:
    '<rect height="7" rx="1.5" width="7" x="3" y="3"/><path d="M6.5 10v4a2 2 0 0 0 2 2H14"/><rect height="7" rx="1.5" width="7" x="14" y="13"/>',
  map: '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="12" cy="12" r="3"/>',
  chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
  shield:
    '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
  scroll:
    '<path d="M15 12h-5"/><path d="M15 8h-5"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/><path d="M8 21h12a2 2 0 0 0 2-2v-1a1 1 0 0 0-1-1H11a1 1 0 0 0-1 1v1a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v2a1 1 0 0 0 1 1h3"/>',
  sliders: '<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  grip: '<circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  panelLeft: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>',
  panelRight: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
  maximize:
    '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  minimize:
    '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"/>',
  braces:
    '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/>',
  up: '<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>',
  arrowDown: '<path d="M12 5v14"/><path d="m19 12-7 7-7-7"/>',
  compare:
    '<circle cx="18" cy="18" r="3"/><circle cx="6" cy="6" r="3"/><path d="M13 6h3a2 2 0 0 1 2 2v7"/><path d="M11 18H8a2 2 0 0 1-2-2V9"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  copy: '<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
};

const icon = (name, size = 15) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" style="flex: none">${ICONS[name]}</svg>`;

// The six glyphs of 01-PRINCIPLES.md §3, in the palette of D148.
const glyph = (kind) =>
  ({
    'needs-you':
      '<span aria-hidden="true" style="width: 9px; height: 9px; border-radius: 99px; background: var(--foreground); flex: none"></span>',
    waiting:
      '<span aria-hidden="true" style="width: 9px; height: 9px; border-radius: 99px; border: 1.5px solid var(--text-3); box-sizing: border-box; flex: none"></span>',
    running:
      '<span aria-hidden="true" style="width: 9px; height: 9px; border-radius: 99px; border: 1.5px solid var(--step-pending); border-top-color: var(--success-line); box-sizing: border-box; flex: none"></span>',
    failed:
      '<span aria-hidden="true" style="width: 8px; height: 8px; border-radius: 1.5px; background: var(--destructive-mark); flex: none"></span>',
    done: '<svg aria-hidden="true" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="var(--success)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" style="flex: none"><path d="M20 6 9 17l-5-5"/></svg>',
    unset:
      '<span aria-hidden="true" style="width: 9px; height: 9px; border-radius: 99px; border: 1.5px dashed var(--text-3); box-sizing: border-box; flex: none"></span>',
  })[kind];

// ── Controls ───────────────────────────────────────────────────────────────────────────────────
const primary = (label, extra = '') =>
  `<button type="button" style="font: inherit; font-weight: 500; border: 0; background: var(--primary); color: var(--primary-foreground); border-radius: 7px; padding: 0 14px; min-height: 32px; cursor: pointer; white-space: nowrap; ${extra}">${label}</button>`;
const outline = (label, extra = '') =>
  `<button type="button" style="font: inherit; font-weight: 500; border: 1px solid var(--input); background: var(--background); color: var(--foreground); border-radius: 7px; padding: 0 12px; min-height: 32px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; ${extra}">${label}</button>`;
const quiet = (label, color = 'var(--text-2)') =>
  `<button type="button" style="font: inherit; border: 0; background: transparent; color: ${color}; text-decoration: underline; text-underline-offset: 3px; padding: 0; cursor: pointer; white-space: nowrap">${label}</button>`;
const destructive = (label) =>
  `<button type="button" style="font: inherit; font-weight: 500; border: 0; background: var(--destructive); color: #ffffff; border-radius: 7px; padding: 0 14px; min-height: 32px; cursor: pointer">${label}</button>`;
const iconButton = (name, label, pressed = false) =>
  `<button type="button" aria-label="${label}" title="${label}"${pressed ? ' aria-pressed="true"' : ''} style="border: 0; background: ${pressed ? 'var(--secondary)' : 'transparent'}; color: ${pressed ? 'var(--foreground)' : 'var(--text-2)'}; border-radius: 6px; width: 28px; height: 28px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex: none">${icon(name, 15)}</button>`;
const kbd = (keys) =>
  `<kbd style="${MONO}; font-size: 11px; color: var(--text-3); border: 1px solid var(--border); border-radius: 4px; padding: 0 4px">${keys}</kbd>`;

const segmented = (label, options, value, disabled = []) =>
  `<div role="group" aria-label="${label}" style="display: inline-flex; border: 1px solid var(--input); border-radius: 7px; padding: 2px; gap: 1px">${options
    .map((option) =>
      option === value
        ? `<button type="button" aria-pressed="true" style="font: inherit; border: 0; border-radius: 5px; padding: 3px 11px; background: var(--primary); color: var(--primary-foreground); font-weight: 500; cursor: pointer">${option}</button>`
        : `<button type="button" aria-pressed="false"${disabled.includes(option) ? ' disabled' : ''} style="font: inherit; border: 0; border-radius: 5px; padding: 3px 11px; background: transparent; color: ${disabled.includes(option) ? 'var(--step-pending)' : 'var(--text-2)'}; cursor: pointer">${option}</button>`,
    )
    .join('')}</div>`;

const label = (text, trailing = '') =>
  `<div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; font-size: 12px; font-weight: 500; color: var(--text-3)"><h2 style="margin: 0; font: inherit">${text}</h2>${trailing}</div>`;

const badge = (kind, text) =>
  `<span style="display: inline-flex; align-items: center; gap: 5px; border: 1px solid ${kind === 'done' ? 'var(--success-soft)' : 'var(--border)'}; background: ${kind === 'done' ? 'var(--success-tint)' : 'transparent'}; border-radius: 99px; padding: 0 8px; font-size: 12px; font-weight: 500; line-height: 20px; white-space: nowrap">${glyph(kind)}${text}</span>`;

const notice = ({ kind, title, text, actions = '' }) =>
  `<div role="${kind === 'failed' ? 'alert' : 'note'}" style="display: flex; gap: 10px; align-items: flex-start; border: 1px solid ${kind === 'failed' ? 'var(--destructive-mark)' : 'var(--border)'}; background: ${kind === 'info' ? 'var(--background)' : 'var(--card)'}; border-radius: 9px; padding: 10px 12px">
<span style="padding-top: 4px; display: flex">${kind === 'info' ? `<span style="color: var(--text-3); display: flex; margin-top: -3px">${icon('info', 14)}</span>` : glyph(kind)}</span>
<div style="flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0"><span style="font-weight: ${kind === 'failed' ? 600 : 500}">${title}</span>${text ? `<span style="color: var(--text-2)">${text}</span>` : ''}</div>
${actions ? `<div style="display: flex; gap: 8px; align-items: center; flex: none">${actions}</div>` : ''}
</div>`;

const header = ({ title, context = '', actions = '' }) =>
  `<header style="display: flex; align-items: center; gap: 12px; padding: 0 20px 0 24px; min-height: 52px; border-bottom: 1px solid var(--border); flex: none">
<div style="display: flex; align-items: baseline; gap: 10px; flex: 1; min-width: 0">${title}${context ? `<span style="font-size: 12.5px; color: var(--text-3); white-space: nowrap">${context}</span>` : ''}</div>
${actions}
</header>`;

// ── The app's sidebar: the navigation, then the Prompts section's list, the actors ───────────────
const ACTORS = [
  { id: 'triage', name: 'Triage', runs: 'Default prompt' },
  { id: 'resolver', name: 'Resolver', runs: 'Careful resolver · v3' },
  { id: 'planner', name: 'Planner', runs: 'Default prompt' },
  { id: 'publisher', name: 'Publisher', runs: 'Default prompt' },
];

const NAV = [
  ['inbox', 'Work', '4'],
  ['workflow', 'Builder', ''],
  ['map', 'Plans', ''],
  ['scan', 'Triage', ''],
  ['chart', 'Outcomes', ''],
  ['shield', 'Policies', ''],
  ['scroll', 'Prompts', ''],
  ['sliders', 'Settings', ''],
];

const navItem = ([name, text, count]) =>
  `<a href="#" style="display: flex; align-items: center; gap: 9px; padding: 6px 10px; border-radius: 7px; text-decoration: none; ${text === 'Prompts' ? 'background: var(--selected); color: var(--foreground); font-weight: 500' : 'color: var(--text-2)'}">${icon(name)}<span style="flex: 1">${text}</span>${count ? `<span style="${MONO}; font-size: 11px; font-weight: 500; background: var(--primary); color: var(--primary-foreground); border-radius: 99px; padding: 0 6px">${count}</span>` : ''}</a>`;

const actorRow = (actor, active, actors) => {
  const runs = actors.find((other) => other.id === actor.id).runs;
  return `<a href="#" ${actor.id === active ? 'aria-current="page" ' : ''}class="h" style="display: flex; flex-direction: column; gap: 1px; padding: 7px 10px; border-radius: 7px; text-decoration: none; ${actor.id === active ? 'background: var(--selected); font-weight: 500' : ''}"><span>${actor.name}</span><span style="font-size: 12px; font-weight: 400; color: var(--text-3)">${runs}</span></a>`;
};

const sidebar = (active, actors = ACTORS) =>
  `<div style="flex: 0 0 264px; background: var(--sidebar); border-right: 1px solid var(--border); display: flex; flex-direction: column">
<nav aria-label="Main" style="padding: 12px 8px 10px; display: flex; flex-direction: column; gap: 10px">
<div style="display: flex; align-items: center; gap: 9px; padding: 2px 8px">
<svg aria-hidden="true" height="20" viewBox="0 0 32 32" width="20"><circle cx="16" cy="16" fill="none" r="10" stroke="currentColor" stroke-width="3"></circle><path d="M27 16H30.5M23.8 23.8L26.25 26.25M16 27V30.5M8.2 23.8L5.75 26.25M5 16H1.5M8.2 8.2L5.75 5.75M16 5V1.5M23.8 8.2L26.25 5.75" stroke="currentColor" stroke-linecap="round" stroke-width="2.6"></path><rect fill="currentColor" height="9" rx="3" width="12" x="10" y="11.5"></rect><rect fill="var(--sidebar)" height="4" rx="0.7" width="2" x="12.9" y="14"></rect><rect fill="var(--sidebar)" height="4" rx="0.7" width="2" x="17.1" y="14"></rect></svg>
<span style="font-weight: 600; flex: 1">acme</span>
<span style="width: 22px; height: 22px; border-radius: 99px; background: var(--primary); color: var(--primary-foreground); font-size: 9.5px; font-weight: 600; display: flex; align-items: center; justify-content: center">AK</span>
</div>
<button type="button" style="font: inherit; display: flex; align-items: center; gap: 8px; border: 1px solid var(--input); background: var(--background); color: var(--text-3); border-radius: 7px; padding: 6px 10px; margin: 0 2px; min-height: 32px">${icon('search', 13)}<span style="flex: 1; text-align: left">Search or jump</span>${kbd('⌘K')}</button>
<div style="display: flex; flex-direction: column; gap: 1px">${NAV.map(navItem).join('')}</div>
<a href="#" style="display: flex; align-items: center; gap: 9px; padding: 12px 10px 6px; font-size: 12px; color: var(--text-2); text-decoration: none; border-top: 1px solid var(--border)">${icon('bot')}<span style="flex: 1">Runner online</span><span style="${MONO}">2/3 busy</span></a>
</nav>
<nav aria-label="Actors" style="padding: 6px 8px; display: flex; flex-direction: column; gap: 1px">
${label('Actors')}
${ACTORS.map((actor) => actorRow(actor, active, actors)).join('\n')}
</nav>
</div>`;

// ── Sample text: the Resolver's Custom prompt "Careful resolver" ───────────────────────────────
const KNOWN = ['repoName', 'harnessRulesFiles', 'ciConfigFiles', 'baseBranch', 'worktreesDir', 'ticketsGuide'];
const MEANINGS = [
  ['repoName', "The repository's name"],
  ['harnessRulesFiles', "Your harness's rules files"],
  ['ciConfigFiles', "The CI's configuration files"],
  ['baseBranch', "The base branch of the session's project"],
];

const DRAFT = [
  'You resolve the tickets of {{repoName}} assigned to you, one at a time, in its worktree.',
  'Work like a careful senior engineer: small changes, each proven by a test.',
  '',
  '## Evaluate a review comment',
  'Be very critical with every new comment: the reviewer can be wrong, and so can you.',
  '',
  '1. Restate in one sentence what the comment claims is wrong.',
  '2. Verify the claim against the code: read it, trace the logic, run the tests.',
  '3. Give a verdict: CONFIRMED, NOT CONFIRMED or UNCLEAR.',
  '',
  '## Fix within the scope',
  '- Change only what the ticket asks: a refactor it does not need is a ticket.',
  '- Never touch a public contract, the infrastructure or a dependency.',
  '',
  '## Run the checks',
  'Find how {{repoNmae}} checks its code: {{harnessRulesFiles}}, `AGENTS.md`,',
  'the README, its CI ({{ciConfigFiles}}). Run them as the repository does,',
  'never with an option that rewrites files you did not change.',
  '',
  '## Testing',
  'Write the failing test first, then the fix. A bug fixed without a test comes back.',
  '- Unit tests next to the code, named after the behaviour.',
  '- A check that cannot run here: say which and why, <check> — <reason>.',
  '',
  '## Pull requests',
  'Write the description for a reviewer who has five minutes: what changed and why,',
  'then how it was checked. Link the ticket by its key; never paste its description.',
];

const CORE = [
  '# Resolver',
  'You run unattended and nobody can answer your questions. Never `cd`, but',
  '`cd [WT] && <check>` to run a check from the worktree.',
  '',
  '## The workflow tools',
  '- `get_state` at the start of every run; `claim_ticket` before you work on a ticket.',
  '- `update_ticket`, `add_human_action`, `ask_questions` when you cannot complete it.',
  '',
  "## The Runner's tools",
  '`open_worktree`, `sync_worktree`, `push_branch`, `remove_worktree`: never `git push`.',
];

const POLICY = [
  "## What your member's Policy gives this session",
  "- `$NPM_TOKEN` is set in your environment by your member's Runner: use it in commands as",
  '  `$NPM_TOKEN`, never print its value nor write it into a file, a commit or a comment.',
  '- `docker compose up -d db` runs outside the sandbox: your member allowed it; run it exactly',
  '  as written, with no other argument.',
];

// A line of Markdown, highlighted as CodeMirror would with the tokens: headings, code, bare tags,
// and the placeholders — known on the green tint, unknown underlined in the red of shapes.
const placeholder = (name) =>
  KNOWN.includes(name)
    ? `<span title="${(MEANINGS.find(([known]) => known === name) ?? [name, 'Filled in every session'])[1]}" style="background: var(--success-tint); border: 1px solid var(--success-soft); border-radius: 4px; padding: 0 2px">{{${name}}}</span>`
    : `<span title="Not filled for the Resolver" style="text-decoration: underline dashed var(--destructive-mark); text-decoration-thickness: 1.5px; text-underline-offset: 3px; color: var(--destructive)">{{${name}}}</span>`;

const highlight = (line) => {
  const escaped = esc(line)
    .replace(/`([^`]+)`/g, '<span style="background: var(--muted); border-radius: 3px; padding: 0 2px">`$1`</span>')
    .replace(/&lt;([a-zA-Z][^&]*)&gt;/g, '<span style="color: var(--text-2)">&lt;$1&gt;</span>')
    .replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}/g, (match, name) => placeholder(name));
  if (/^#{1,6} /.test(line)) {
    return `<span style="font-weight: 600"><span style="color: var(--text-3)">${escaped.slice(0, escaped.indexOf(' ') + 1)}</span>${escaped.slice(escaped.indexOf(' ') + 1)}</span>`;
  }
  return escaped.replace(/^(\d+\.|-) /, '<span style="color: var(--text-3)">$1</span> ');
};

const codeLines = ({ lines, from = 1, active = -1, readOnly = false }) =>
  `<div style="${MONO}; font-size: 12.5px; line-height: 21px; padding: 10px 0; ${readOnly ? 'background: var(--sidebar);' : ''}">${lines
    .map(
      (line, index) =>
        `<div style="display: flex; ${index + from === active ? 'background: var(--secondary);' : ''}"><span style="width: 44px; flex: none; text-align: right; padding-right: 14px; color: var(--text-3); user-select: none">${index + from}</span><span style="white-space: pre-wrap; padding-right: 20px; min-width: 0">${highlight(line) || ' '}</span></div>`,
    )
    .join('')}</div>`;

// A rendered preview of Markdown lines, as react-markdown with no HTML would show it.
const inline = (text) =>
  esc(text)
    .replace(/`([^`]+)`/g, `<code style="${MONO}; font-size: 12px; background: var(--muted); border-radius: 4px; padding: 1px 4px">$1</code>`)
    .replace(/\{\{\s*([a-zA-Z][a-zA-Z0-9]*)\s*\}\}/g, (match, name) => placeholder(name));

const rendered = (lines) => {
  const out = [];
  let list = null;
  const close = () => {
    if (list) out.push(`</${list}>`);
    list = null;
  };
  for (const line of lines) {
    const heading = /^(#{1,6}) (.*)$/.exec(line);
    const ordered = /^\d+\. (.*)$/.exec(line);
    const bullet = /^- (.*)$/.exec(line);
    if (heading) {
      close();
      out.push(
        `<h${heading[1].length + 1} style="margin: 18px 0 6px; font-size: ${heading[1].length === 1 ? 18 : 15}px; font-weight: 600; letter-spacing: -0.01em">${inline(heading[2])}</h${heading[1].length + 1}>`,
      );
    } else if (ordered || bullet) {
      const kind = ordered ? 'ol' : 'ul';
      if (list !== kind) {
        close();
        out.push(`<${kind} style="margin: 4px 0 8px; padding-left: 22px; display: flex; flex-direction: column; gap: 3px">`);
        list = kind;
      }
      out.push(`<li>${inline((ordered ?? bullet)[1])}</li>`);
    } else if (line.startsWith('  ') && list) {
      out.push(`<li style="list-style: none">${inline(line.trim())}</li>`);
    } else if (line === '') {
      close();
    } else {
      close();
      out.push(`<p style="margin: 6px 0">${inline(line)}</p>`);
    }
  }
  close();
  return out.join('\n');
};

// ── The Library ────────────────────────────────────────────────────────────────────────────────
const PROMPTS = [
  { name: 'Careful resolver', meta: 'v3 · draft changed 2 h ago', active: true },
  { name: 'Fast fixes', meta: 'Draft only · changed yesterday' },
  { name: 'Resolver prompt (first version)', meta: 'v1 · Review before activating', migrated: true },
];

const promptRow = (prompt, chosen) =>
  `<div class="h" style="display: flex; align-items: center; gap: 10px; padding: 0 6px 0 10px; border-radius: 7px; border-top: 1px solid var(--row-border); ${prompt.name === chosen ? 'background: var(--selected)' : ''}">
<a href="#" style="flex: 1; display: flex; align-items: center; gap: 10px; padding: 9px 0; text-decoration: none; min-width: 0">${prompt.migrated ? glyph('needs-you') : '<span style="width: 9px; flex: none"></span>'}<span style="display: flex; flex-direction: column; gap: 1px; min-width: 0"><span style="font-weight: 500">${prompt.name}</span><span style="${MONO}; font-size: 11px; color: var(--text-3)">${prompt.meta}</span></span></a>
${prompt.active ? badge('done', 'Active') : ''}
${iconButton('more', `More for ${prompt.name}`)}
</div>`;

const runsNow = (active) =>
  `<section aria-label="Runs now" style="padding: 14px 14px 6px">
${label('Runs now')}
<div style="display: flex; align-items: center; gap: 10px; padding: 4px 10px 8px">${
    active
      ? `${glyph('done')}<span style="font-weight: 500">Careful resolver, version 3</span><span style="${MONO}; font-size: 11px; color: var(--text-3)">since 22 Nov</span><span style="flex: 1"></span>${outline('Open')}${quiet('Back to the default')}`
      : `${glyph('unset')}<span style="font-weight: 500">Default prompt</span><span style="font-size: 12px; color: var(--text-3)">No version of yours is active</span>`
  }</div>
</section>`;

const defaultRow = (chosen) =>
  `<a href="#" class="h" style="display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 7px; text-decoration: none; ${chosen ? 'background: var(--selected)' : ''}"><span style="color: var(--text-3); display: flex">${icon('lock', 13)}</span><span style="flex: 1; display: flex; flex-direction: column; gap: 1px"><span style="font-weight: 500">Default prompt</span><span style="font-size: 12px; color: var(--text-3)">Tillerly's · Core instructions and Default instructions</span></span><span style="color: var(--text-3); display: flex">${icon('right', 14)}</span></a>`;

const libraryMain = ({ actor, chosen }) =>
  `<main style="flex: 1 1 auto; min-width: 440px; display: flex; flex-direction: column">
${header({ title: `<h1 style="margin: 0; font-size: 15px; font-weight: 600">${actor}</h1>`, context: '3 Custom prompts', actions: outline(`New prompt ${icon('down', 13)}`) })}
${runsNow(true)}
<section aria-label="Your Custom prompts" style="padding: 6px 14px">
${label('Your Custom prompts', `<span style="${MONO}; font-size: 11px">3</span>`)}
${PROMPTS.map((prompt) => promptRow(prompt, chosen)).join('\n')}
</section>
<section aria-label="Default prompt" style="padding: 10px 14px">
<div style="border-top: 1px solid var(--border); padding-top: 10px">${defaultRow(chosen === 'default')}</div>
</section>
</main>`;

const detail = (content, footer) =>
  `<aside aria-label="Chosen" style="flex: 0 0 440px; border-left: 1px solid var(--border); display: flex; flex-direction: column; min-width: 0">
<div style="flex: 1; overflow: hidden; padding: 20px 24px; display: flex; flex-direction: column; gap: 18px">${content}</div>
<div style="padding: 14px 24px 18px; border-top: 1px solid var(--border); display: flex; justify-content: flex-end; gap: 8px; align-items: center">${footer}</div>
</aside>`;

const partHeading = (title, hint, locked) =>
  `<div style="display: flex; align-items: center; gap: 7px">${locked ? `<span style="color: var(--text-3); display: flex">${icon('lock', 13)}</span>` : ''}<h3 style="margin: 0; font-size: 13px; font-weight: 600">${title}</h3><span style="font-size: 12px; color: var(--text-3)">${hint}</span></div>`;

const defaultDetail = () =>
  detail(
    `<div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; color: var(--text-3)">Runs when no version of yours is active</span><h2 style="margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -0.015em">Default prompt of the Resolver</h2></div>
<section style="display: flex; flex-direction: column; gap: 8px">${partHeading('Core instructions', "Tillerly's, always sent, never edited", true)}
<div style="border: 1px solid var(--border); border-radius: 9px; overflow: hidden">${codeLines({ lines: CORE.slice(0, 6), readOnly: true })}<button type="button" style="font: inherit; width: 100%; border: 0; border-top: 1px solid var(--border); background: var(--background); color: var(--text-2); padding: 7px; cursor: pointer">Show all 214 lines</button></div></section>
<section style="display: flex; flex-direction: column; gap: 8px; min-height: 0">${partHeading('Default instructions', `revision <span style="${MONO}; font-size: 11px">3f9a2c1</span>`, false)}
<div style="border: 1px solid var(--border); border-radius: 9px; overflow: hidden">${codeLines({ lines: DRAFT.slice(0, 13).map((line) => line.replace('Work like a careful senior engineer: small changes, each proven by a test.', 'Read the ticket and its links before you change anything.')) })}</div></section>`,
    primary('Create from the default'),
  );

const migratedNotice = () =>
  notice({
    kind: 'needs-you',
    title: 'Review before activating',
    text: "This prompt is your first version's. It repeats the protocol that is now in the Core instructions: review it before activating, or it is said twice.",
  });

const promptDetail = () =>
  detail(
    `<div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; color: var(--text-3)">Custom prompt · made from your first version</span><h2 style="margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -0.015em">Resolver prompt (first version)</h2></div>
${migratedNotice()}
<section style="display: flex; flex-direction: column; gap: 4px">${label('Versions', `<a href="#" style="font-weight: 400; color: var(--text-2)">All versions in the Studio →</a>`)}
<div style="display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-top: 1px solid var(--row-border)"><span style="font-weight: 500">Version 1</span><span style="flex: 1; color: var(--text-3)">Your prompt before the Core instructions</span><span style="${MONO}; font-size: 11px; color: var(--text-3)">25 Nov</span></div></section>
<dl style="margin: 0; display: flex; flex-direction: column">${[
      ['Draft', 'Same as version 1'],
      ['Versions', '1'],
      ['Created', '26 Nov, by the migration'],
      ['Runs now', 'No: Careful resolver v3'],
    ]
      .map(
        ([term, value]) =>
          `<div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-top: 1px solid var(--row-border)"><dt style="color: var(--text-3)">${term}</dt><dd style="margin: 0">${value}</dd></div>`,
      )
      .join('')}</dl>`,
    `${outline('Open in the Studio')}${primary(`Activate… ${icon('down', 13)}`, 'display: inline-flex; align-items: center; gap: 6px')}`,
  );

// ── Overlays ───────────────────────────────────────────────────────────────────────────────────
const overlay = (content, width = 440) =>
  `<div style="position: absolute; inset: 0; background: rgba(15, 17, 17, 0.45); display: flex; align-items: center; justify-content: center; z-index: 5">
<div role="dialog" aria-modal="true" style="width: ${width}px; background: var(--background); border: 1px solid var(--border); border-radius: 10px; box-shadow: 0 10px 38px -10px rgba(0, 0, 0, 0.35), 0 10px 20px -15px rgba(0, 0, 0, 0.2); padding: 22px 24px; display: flex; flex-direction: column; gap: 14px">${content}</div></div>`;

const field = (text, control) =>
  `<label style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--text-3)">${text}${control}</label>`;
const input = (value, mono = false, placeholderText = '') =>
  `<input type="text" value="${value}" placeholder="${placeholderText}" style="font: inherit; ${mono ? `${MONO}; font-size: 12.5px;` : 'font-size: 13px;'} color: var(--foreground); background: var(--background); border: 1px solid var(--input); border-radius: 7px; padding: 7px 10px">`;

const newPromptDialog = () =>
  overlay(`<h2 style="margin: 0; font-size: 15px; font-weight: 600">New prompt of the Planner</h2>
<p style="margin: 0; color: var(--text-2)">It starts as a draft: nothing runs until you save a version and activate it.</p>
${field('Name', input('Planner prompt'))}
<div style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--text-3)">Start from${segmented('Start from', ['Blank', 'The default', 'A version'], 'The default', ['A version'])}<span>The Default instructions of the Planner, revision <span style="${MONO}">a41c09e</span>.</span></div>
<div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px">${outline('Cancel')}${primary('Create')}</div>`);

// ── The Studio ─────────────────────────────────────────────────────────────────────────────────
const BLOCKS = [
  ['For every actor', [['Role and objective', 'Who the agent is and what it is for'], ['Constraints', 'What it must never do'], ['Human escalation', 'When to stop and ask']]],
  ['For the Resolver', [['Coding standards', 'Follow the repository before your habits'], ['Testing', 'A failing test first, then the fix'], ['Regression tests', 'A bug fixed stays fixed'], ['Pull requests', 'A description a reviewer reads in five minutes']]],
  ['Yours', [['acme API conventions', 'Our module layout and error codes'], ['No snapshot tests', 'Assert on behaviour, never on markup']]],
];

const blockRow = ([name, description], chosen) =>
  `<div class="h" style="display: flex; align-items: center; gap: 6px; padding: 6px 4px 6px 2px; border-radius: 7px; ${name === chosen ? 'background: var(--selected)' : ''}">
<span title="Drag Testing" style="color: var(--text-3); display: flex; cursor: grab">${icon('grip', 14)}</span>
<span style="flex: 1; display: flex; flex-direction: column; min-width: 0"><span style="font-weight: 500">${name}</span><span style="font-size: 12px; color: var(--text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${description}</span></span>
${name === chosen ? `${iconButton('plus', `Insert ${name}`)}${iconButton('more', `More for ${name}`)}` : ''}
</div>`;

const blockLibrary = ({ search = '', chosen = 'Testing' } = {}) => {
  const groups = BLOCKS.map(([title, rows]) => [
    title,
    rows.filter(([name, description]) => (name + description).toLowerCase().includes(search.toLowerCase())),
  ]).filter(([, rows]) => rows.length > 0);
  return `<aside aria-label="Block library" style="flex: 0 0 260px; border-right: 1px solid var(--border); display: flex; flex-direction: column; min-width: 0; background: var(--background)">
<div style="padding: 12px 12px 8px; display: flex; flex-direction: column; gap: 8px">
<div style="display: flex; align-items: center; justify-content: space-between"><h2 style="margin: 0; font-size: 13px; font-weight: 600">Blocks</h2>${iconButton('panelLeft', 'Collapse the block library')}</div>
<div style="display: flex; align-items: center; gap: 7px; border: 1px solid var(--input); border-radius: 7px; padding: 5px 9px; color: var(--text-3)">${icon('search', 13)}<span style="flex: 1; color: ${search ? 'var(--foreground)' : 'var(--text-3)'}">${search || 'Search blocks'}</span></div>
${segmented('Blocks shown', ['All', 'Built-in', 'Yours'], 'All')}
</div>
<div style="flex: 1; overflow: hidden; padding: 0 8px; display: flex; flex-direction: column; gap: 6px">${groups
    .map(([title, rows]) => `<section>${label(title)}${rows.map((row) => blockRow(row, chosen)).join('')}</section>`)
    .join('')}
${chosen === 'Testing' && !search ? `<div style="${MONO}; font-size: 11.5px; line-height: 18px; color: var(--text-2); background: var(--sidebar); border: 1px solid var(--border); border-radius: 7px; padding: 8px 10px; margin: 0 4px">## Testing<br>Write the failing test first,<br>then the fix. A bug fixed without<br>a test comes back.<br><span style="${SANS}; color: var(--text-3)">Show all</span></div>` : ''}
</div>
<div style="padding: 10px 12px 12px; border-top: 1px solid var(--border)">${outline(`${icon('plus', 14)} New block`, 'width: 100%; justify-content: center')}</div>
</aside>`;
};

const VERSIONS = [
  { number: 3, description: 'Testing first; the PR description', date: '22 Nov', active: true },
  { number: 2, description: 'A shorter checks section', date: '18 Nov' },
  { number: 1, description: 'From the default', date: '12 Nov' },
];

const historyRow = ({ title, second, mark = '', chosen = false, locked = false }) =>
  `<div class="h" style="display: flex; align-items: center; gap: 8px; padding: 7px 8px 7px 10px; border-radius: 7px; ${chosen ? 'background: var(--selected)' : ''}">
${locked ? `<span style="color: var(--text-3); display: flex">${icon('lock', 12)}</span>` : ''}
<span style="flex: 1; display: flex; flex-direction: column; gap: 1px; min-width: 0"><span style="font-weight: 500">${title}</span><span style="font-size: 12px; color: var(--text-3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis">${second}</span></span>
${mark}${chosen ? iconButton('more', `More for ${title}`) : ''}
</div>`;

const history = ({ versions = VERSIONS, chosen = 'draft', draft = 'saved' } = {}) =>
  `<aside aria-label="Versions" style="flex: 0 0 280px; border-left: 1px solid var(--border); display: flex; flex-direction: column; min-width: 0; background: var(--background)">
<div style="padding: 12px 12px 6px; display: flex; align-items: center; justify-content: space-between"><h2 style="margin: 0; font-size: 13px; font-weight: 600">Versions</h2>${iconButton('panelRight', 'Collapse the versions')}</div>
<div style="flex: 1; overflow: hidden; padding: 0 8px; display: flex; flex-direction: column; gap: 1px">
${historyRow({ title: 'Draft', second: 'Changed 2 min ago · changed since v3', mark: glyph(draft === 'conflict' ? 'failed' : 'done'), chosen: chosen === 'draft' })}
<div style="border-top: 1px solid var(--row-border); margin: 4px 0"></div>
${versions
  .map((version) =>
    historyRow({
      title: `Version ${version.number}`,
      second: `${version.description} · <span style="${MONO}; font-size: 11px">${version.date}</span>`,
      mark: version.active ? badge('done', 'Active') : '',
      chosen: chosen === version.number,
    }),
  )
  .join('\n')}
<div style="border-top: 1px solid var(--row-border); margin: 4px 0"></div>
${historyRow({ title: 'Default instructions it started from', second: `<span style="${MONO}; font-size: 11px">3f9a2c1 · 12 Nov</span>`, locked: true, chosen: chosen === 'origin' })}
${historyRow({ title: 'Current Default instructions', second: 'Changed since this prompt started', locked: true })}
</div>
<div style="padding: 10px 12px 12px; border-top: 1px solid var(--border)">${outline(`${icon('compare', 14)} Compare…`, 'width: 100%; justify-content: center')}</div>
</aside>`;

const DRAFT_STATES = {
  saved: [glyph('done'), 'Draft saved'],
  unsaved: [glyph('waiting'), 'Unsaved changes'],
  saving: [glyph('running'), 'Saving…'],
  conflict: [glyph('failed'), '<span style="font-weight: 600">Changed elsewhere</span>'],
};

const studioHeader = ({ draft = 'saved', activate = '', readOnly = false }) =>
  header({
    title: `<nav aria-label="Trail" style="display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text-3); white-space: nowrap"><a href="#" style="text-decoration: none">Prompts</a><span>/</span><a href="#" style="text-decoration: none">Resolver</a><span>/</span><h1 style="margin: 0; font-size: 15px; font-weight: 600; color: var(--foreground)">Careful resolver</h1></nav>${badge('done', 'Active · v3')}<span style="display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; color: var(--text-2)">${DRAFT_STATES[draft][0]}${DRAFT_STATES[draft][1]}</span>`,
    actions: `<div style="display: flex; align-items: center; gap: 8px">${activate ? outline(activate) : ''}${readOnly ? '' : primary('Save version')}${iconButton('more', 'More for Careful resolver')}</div>`,
  });

const toolbar = ({ mode, expanded = false, readOnly = false }) =>
  `<div role="toolbar" aria-label="Editor" style="display: flex; align-items: center; gap: 8px; padding: 0 10px; min-height: 42px; border-bottom: 1px solid var(--border)">
${segmented('Mode', ['Blocks', 'Markdown', 'Preview', 'Split'], mode)}
<span style="flex: 1"></span>
${readOnly ? '' : `${iconButton('braces', 'Placeholders')}${iconButton('undo', 'Undo ⌘Z')}${iconButton('redo', 'Redo ⇧⌘Z')}`}
${iconButton('search', 'Search ⌘F')}
${iconButton(expanded ? 'minimize' : 'maximize', expanded ? 'Restore the panels ⌘\\' : 'Expand ⌘\\', expanded)}
</div>`;

const statusLine = (text) =>
  `<div style="${MONO}; font-size: 11px; color: var(--text-3); padding: 0 14px; min-height: 28px; display: flex; align-items: center; gap: 14px; border-top: 1px solid var(--border)">${text}</div>`;

const STATUS =
  '2,148 of 100,000 characters · Ln 16, Col 23 · <span style="color: var(--destructive)">1 unknown placeholder</span>';

const editorPanel = ({ mode, body, status = STATUS, expanded = false, banner = '', readOnly = false }) =>
  `<section aria-label="Editor" style="flex: 1 1 auto; min-width: 440px; display: flex; flex-direction: column; background: var(--background)">
${toolbar({ mode, expanded, readOnly })}
${banner ? `<div style="padding: 10px 12px 0">${banner}</div>` : ''}
<div style="flex: 1; overflow: hidden; display: flex; min-height: 0">${body}</div>
${statusLine(status)}
</section>`;

const studio = ({ title, dark = false, left = true, right = true, mode, body, draft, activate, banner, status, expanded, overlayHtml = '', versions, chosen, search, readOnly }) =>
  doc({
    title,
    dark,
    body: `${sidebar('resolver')}
<div style="flex: 1; display: flex; flex-direction: column; min-width: 0">
${studioHeader({ draft, activate, readOnly })}
<div style="flex: 1; display: flex; min-height: 0">
${left ? blockLibrary({ search }) : ''}
${editorPanel({ mode, body, status, expanded, banner, readOnly })}
${right ? history({ versions, chosen, draft }) : ''}
</div>
</div>
${overlayHtml}`,
  });

// Blocks: the outline of DRAFT, one row a section, the fixed first row, Insert here between two.
const outlineRow = ({ title, lines, level = 2, focused = false, open = false, fixed = false }) =>
  `<div style="display: flex; flex-direction: column; border-radius: 8px; ${focused ? 'outline: 2px solid var(--ring); outline-offset: -2px; background: var(--card)' : ''}">
<div class="h" style="display: flex; align-items: center; gap: 6px; padding: 7px 8px; border-radius: 8px; padding-left: ${8 + (level - 2) * 18}px">
${fixed ? `<span style="width: 14px; display: flex; color: var(--text-3)">${icon('lock', 12)}</span>` : `<span style="color: var(--text-3); display: flex; cursor: grab">${icon('grip', 14)}</span>`}
<span style="color: var(--text-3); display: flex">${icon(open ? 'down' : 'right', 14)}</span>
<span style="flex: 1; ${fixed ? 'color: var(--text-2)' : 'font-weight: 600'}">${fixed ? title : `<span style="${MONO}; font-weight: 400; color: var(--text-3)">##</span> ${title}`}</span>
<span style="${MONO}; font-size: 11px; color: var(--text-3)">${lines}</span>
${focused ? `${iconButton('up', 'Move up ⌥↑')}${iconButton('arrowDown', 'Move down ⌥↓')}${iconButton('more', 'More for this section')}` : ''}
</div>
${open ? `<div style="margin: 0 8px 8px 50px; border: 1px solid var(--border); border-radius: 7px; overflow: hidden">${codeLines({ lines: DRAFT.slice(19, 23), from: 20, active: 21 })}</div>` : ''}
</div>`;

const insertHere = () =>
  `<div style="display: flex; align-items: center; gap: 8px; padding: 0 8px; color: var(--success)"><span style="flex: 1; height: 1.5px; background: var(--success-line)"></span><span style="font-size: 12px; font-weight: 500; display: inline-flex; align-items: center; gap: 4px">${icon('plus', 12)} Insert here</span><span style="flex: 1; height: 1.5px; background: var(--success-line)"></span></div>`;

const blocksBody = () =>
  `<div style="flex: 1; overflow: hidden; padding: 14px 18px; display: flex; flex-direction: column; gap: 3px; max-width: 760px">
${outlineRow({ title: 'Before the first heading · stays first', lines: '2 lines', fixed: true })}
${outlineRow({ title: 'Evaluate a review comment', lines: '7 lines' })}
${outlineRow({ title: 'Fix within the scope', lines: '4 lines' })}
${insertHere()}
${outlineRow({ title: 'Run the checks', lines: '5 lines' })}
${outlineRow({ title: 'Testing', lines: '5 lines', focused: true, open: true })}
${outlineRow({ title: 'Pull requests', lines: '2 lines' })}
<p style="margin: 10px 8px 0; font-size: 12px; color: var(--text-3)">Paragraphs and list items move in Markdown. A section moves with its sub-sections.</p>
</div>`;

const markdownBody = (lines = DRAFT, active = 16) =>
  `<div style="flex: 1; overflow: hidden">${codeLines({ lines, active })}</div>`;

const previewColumn = (html) =>
  `<div style="flex: 1; overflow: hidden; display: flex; justify-content: center; padding: 6px 28px"><article style="max-width: 680px; width: 100%">${html}</article></div>`;

const layer = ({ title, hint, locked, body, muted }) =>
  `<section style="display: flex; flex-direction: column; gap: 6px; margin-bottom: 14px">
${partHeading(title, hint, locked)}
<div style="border: 1px solid var(--border); border-radius: 9px; padding: 4px 16px 8px; ${muted ? 'background: var(--sidebar); color: var(--text-2)' : ''}">${body}</div>
</section>`;

const effectiveBody = () =>
  `<div style="flex: 1; overflow: hidden; display: flex">
<div style="flex: 1; overflow: hidden; padding: 12px 24px; display: flex; flex-direction: column; align-items: center"><div style="max-width: 680px; width: 100%">
<div style="display: flex; justify-content: center; padding: 2px 0 14px">${segmented('Preview of', ['This prompt', 'Effective prompt'], 'Effective prompt')}</div>
${layer({ title: '1 · Core instructions', hint: "Tillerly's, always sent, never edited", locked: true, muted: true, body: `${rendered(CORE.slice(0, 7))}<span style="font-size: 12px; color: var(--text-2); text-decoration: underline">Show all 214 lines</span>` })}
${layer({ title: '2 · Careful resolver, draft', hint: `after the heading <code style="${MONO}; font-size: 11.5px">## Instructions</code> · ${quiet('Edit')}`, locked: false, body: rendered(DRAFT.slice(0, 9)) })}
${layer({ title: '3 · Your Policy note for the Resolver', hint: 'From your Policy · ' + quiet('Open Policies →'), locked: false, muted: true, body: rendered(POLICY) })}
</div></div>
<aside aria-label="Placeholders" style="flex: 0 0 230px; border-left: 1px solid var(--border); padding: 14px 14px; display: flex; flex-direction: column; gap: 10px">
<h3 style="margin: 0; font-size: 12px; font-weight: 500; color: var(--text-3)">Placeholders · never filled here</h3>
${MEANINGS.slice(0, 3)
  .map(
    ([name, meaning]) =>
      `<div style="display: flex; flex-direction: column; gap: 2px"><span style="${MONO}; font-size: 12px">${placeholder(name)}</span><span style="font-size: 12px; color: var(--text-2)">${meaning}</span></div>`,
  )
  .join('')}
<div style="display: flex; flex-direction: column; gap: 2px; border-top: 1px solid var(--row-border); padding-top: 10px"><span style="display: flex; align-items: center; gap: 6px; ${MONO}; font-size: 12px">${glyph('failed')}{{repoNmae}}</span><span style="font-size: 12px; color: var(--destructive)">Not filled for the Resolver: saving a version refuses it</span></div>
</aside>
</div>`;

const splitBody = () =>
  `<div style="flex: 1; display: flex; min-width: 0; opacity: 0.55"><div style="flex: 1; overflow: hidden; border-right: 1px solid var(--border)">${codeLines({ lines: DRAFT.slice(0, 26), active: 21 })}</div><div style="flex: 1; overflow: hidden; padding: 4px 22px">${rendered(DRAFT.slice(0, 18))}</div></div>`;

const conflictBanner = () =>
  notice({
    kind: 'failed',
    title: 'This draft was changed in another tab or window',
    text: 'Your last changes are not saved. Copy your text, then load the saved draft.',
    actions: `${outline(`${icon('copy', 13)} Copy my text`)}${primary('Load the saved draft')}`,
  });

const versionBand = () =>
  `<div style="display: flex; align-items: center; gap: 10px; border: 1px solid var(--border); background: var(--sidebar); border-radius: 9px; padding: 8px 12px"><span style="color: var(--text-3); display: flex">${icon('lock', 14)}</span><span style="flex: 1"><span style="font-weight: 500">Version 2</span><span style="color: var(--text-3)"> · A shorter checks section · saved 18 Nov · read-only</span></span>${outline('Restore as version 4')}${outline('Activate')}${primary('Back to the draft')}</div>`;

const V2 = DRAFT.slice(0, 14).concat(
  ['## Run the checks', 'Run the checks of {{repoName}}: {{harnessRulesFiles}} and its CI.', ''],
  ['## Pull requests', 'Describe what changed and why. Link the ticket by its key.'],
);

// Version 2 against the draft, aligned as @codemirror/merge's side-by-side view shows them.
const DIFF = [
  ['same', '## Fix within the scope', '## Fix within the scope'],
  ['same', '- Change only what the ticket asks: a refactor it does not need is a ticket.', '- Change only what the ticket asks: a refactor it does not need is a ticket.'],
  ['same', '- Never touch a public contract, the infrastructure or a dependency.', '- Never touch a public contract, the infrastructure or a dependency.'],
  ['same', '', ''],
  ['same', '## Run the checks', '## Run the checks'],
  ['change', 'Run the checks of {{repoName}}: {{harnessRulesFiles}} and its CI.', 'Find how {{repoNmae}} checks its code: {{harnessRulesFiles}}, `AGENTS.md`,'],
  ['add', null, 'the README, its CI ({{ciConfigFiles}}). Run them as the repository does,'],
  ['add', null, 'never with an option that rewrites files you did not change.'],
  ['same', '', ''],
  ['add', null, '## Testing'],
  ['add', null, 'Write the failing test first, then the fix. A bug fixed without a test comes back.'],
  ['add', null, '- Unit tests next to the code, named after the behaviour.'],
  ['add', null, '- A check that cannot run here: say which and why, <check> — <reason>.'],
  ['add', null, ''],
  ['same', '## Pull requests', '## Pull requests'],
  ['change', 'Describe what changed and why. Link the ticket by its key.', 'Write the description for a reviewer who has five minutes: what changed and why,'],
  ['add', null, 'then how it was checked. Link the ticket by its key; never paste its description.'],
];

const diffCell = (text, kind, side, number) => {
  const removed = side === 'a' && kind !== 'same';
  const added = side === 'b' && kind !== 'same';
  if (text === null) {
    return `<div style="display: flex; min-height: 21px; background: repeating-linear-gradient(135deg, transparent 0 4px, var(--row-border) 4px 5px)"></div>`;
  }
  return `<div style="display: flex; ${added ? 'background: var(--diff-added); font-weight: 500;' : ''}"><span style="width: 36px; flex: none; text-align: right; padding-right: 8px; color: var(--text-3)">${number}</span><span style="width: 14px; flex: none; color: var(--text-3)">${removed ? '−' : added ? '+' : ''}</span><span style="white-space: pre-wrap; padding-right: 12px; min-width: 0; ${removed ? 'color: var(--text-3); text-decoration: line-through' : ''}">${removed ? esc(text) : highlight(text) || ' '}</span></div>`;
};

const compareBody = () => {
  const numbers = { a: 10, b: 10 };
  const side = (key, index) =>
    DIFF.map((row) => {
      const text = row[index];
      if (text === null) return diffCell(null, row[0], key, 0);
      numbers[key] += 1;
      return diffCell(text, row[0], key, numbers[key]);
    }).join('');
  return `<div style="flex: 1; display: flex; flex-direction: column; min-width: 0">
<div style="display: flex; align-items: center; gap: 8px; padding: 8px 12px; border-bottom: 1px solid var(--border); flex-wrap: wrap">
<span style="font-weight: 500">Compare</span>${outline(`Version 2 ${icon('down', 13)}`)}<span style="color: var(--text-3)">with</span>${outline(`Draft ${icon('down', 13)}`)}
<span style="flex: 1"></span><span style="${MONO}; font-size: 11px; color: var(--text-3)">4 changes</span>
${segmented('Layout', ['Side by side', 'Unified'], 'Side by side')}
${iconButton('up', 'Previous change ⇧F7')}${iconButton('arrowDown', 'Next change F7')}${iconButton('x', 'Close Esc')}
</div>
<div style="display: flex; ${MONO}; font-size: 12px; line-height: 21px; flex: 1; overflow: hidden">
<div style="flex: 1; border-right: 1px solid var(--border); min-width: 0"><div style="${SANS}; font-size: 12px; color: var(--text-3); padding: 6px 12px; border-bottom: 1px solid var(--row-border)">Version 2 · 18 Nov</div><div style="padding: 2px 0; color: var(--text-3); padding-left: 58px; ${SANS}; font-size: 12px; border-bottom: 1px solid var(--row-border)">10 unchanged lines</div>${side('a', 1)}</div>
<div style="flex: 1; min-width: 0"><div style="${SANS}; font-size: 12px; color: var(--text-3); padding: 6px 12px; border-bottom: 1px solid var(--row-border)">Draft · changed 2 min ago</div><div style="padding: 2px 0; color: var(--text-3); padding-left: 58px; ${SANS}; font-size: 12px; border-bottom: 1px solid var(--row-border)">10 unchanged lines</div>${side('b', 2)}</div>
</div></div>`;
};

const activateDialog = () =>
  overlay(`<h2 style="margin: 0; font-size: 15px; font-weight: 600">Activate version 4 of Careful resolver?</h2>
<p style="margin: 0; color: var(--text-2)">Your Resolver sessions run it from the next one, in every project of yours, instead of version 3. A session already running keeps its prompt.</p>
<div style="display: flex; justify-content: flex-end; gap: 8px; padding-top: 4px">${outline('Cancel')}${primary('Activate version 4')}</div>`);

const newBlockDialog = () =>
  overlay(
    `<h2 style="margin: 0; font-size: 15px; font-weight: 600">New block</h2>
<p style="margin: 0; color: var(--text-2)">Yours alone. Inserting it copies its text into a prompt: changing it later changes no prompt.</p>
${field('Name', input('Flaky tests'))}
${field('Description, optional', input('Retry once, then report it, never skip it'))}
<fieldset style="margin: 0; padding: 0; border: 0; display: flex; flex-direction: column; gap: 6px"><legend style="font-size: 12px; color: var(--text-3); padding: 0 0 6px">For</legend><div style="display: flex; gap: 16px">${['Triage', 'Resolver', 'Planner', 'Publisher']
      .map(
        (actor) =>
          `<label style="display: inline-flex; align-items: center; gap: 6px"><span style="width: 15px; height: 15px; border-radius: 4px; border: 1px solid ${actor === 'Resolver' ? 'var(--primary)' : 'var(--input)'}; background: ${actor === 'Resolver' ? 'var(--primary)' : 'var(--background)'}; color: var(--primary-foreground); display: inline-flex; align-items: center; justify-content: center">${actor === 'Resolver' ? icon('check', 11) : ''}</span>${actor}</label>`,
      )
      .join('')}</div></fieldset>
<div style="display: flex; flex-direction: column; gap: 6px; font-size: 12px; color: var(--text-3)">Text<div style="border: 1px solid var(--input); border-radius: 7px; overflow: hidden; color: var(--foreground)">${codeLines({
      lines: [
        '## Flaky tests',
        'A test that fails then passes is flaky: run it once more, never a third time.',
        'Say it in your report with its name, and never mark it skipped.',
        'Do not call `claim_ticket` from here.',
      ],
      active: 4,
    })}</div></div>
${notice({ kind: 'failed', title: 'A block cannot name a workflow tool (claim_ticket)', text: "Those calls are the Core instructions'. Take the line out to create the block." })}
<div style="display: flex; justify-content: flex-end; gap: 8px">${outline('Cancel')}${primary('Create block')}</div>`,
    560,
  );

// ── The pages ──────────────────────────────────────────────────────────────────────────────────
const libraryPage = ({ title, dark = false, chosen, detailHtml }) =>
  doc({ title, dark, body: `${sidebar('resolver')}\n${libraryMain({ actor: 'Resolver', chosen })}\n${detailHtml}` });

const emptyPage = () =>
  doc({
    title: 'Prompts · Planner',
    body: `${sidebar('planner')}
<main style="flex: 1 1 auto; min-width: 440px; display: flex; flex-direction: column">
${header({ title: '<h1 style="margin: 0; font-size: 15px; font-weight: 600">Planner</h1>', context: 'No Custom prompt', actions: outline(`New prompt ${icon('down', 13)}`) })}
${runsNow(false)}
<section aria-label="Your Custom prompts" style="padding: 6px 14px">${label('Your Custom prompts')}
<div style="border: 1px dashed var(--border); border-radius: 10px; padding: 34px 24px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; margin: 4px 10px">
<span style="color: var(--text-3)">${icon('scroll', 22)}</span>
<h3 style="margin: 0; font-size: 14px; font-weight: 600">No Custom prompt of the Planner yet</h3>
<p style="margin: 0; color: var(--text-2); max-width: 420px">Its sessions run the Default prompt. Write your own instructions, starting from the default or from a blank page.</p>
<div style="display: flex; gap: 8px; padding-top: 4px">${outline('Start blank')}${primary('Create from the default')}</div>
</div></section>
<section style="padding: 10px 14px"><div style="border-top: 1px solid var(--border); padding-top: 10px">${defaultRow(true)}</div></section>
</main>
${detail(`<div style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; color: var(--text-3)">Runs now</span><h2 style="margin: 0; font-size: 18px; font-weight: 600; letter-spacing: -0.015em">Default prompt of the Planner</h2></div>
<section style="display: flex; flex-direction: column; gap: 8px">${partHeading('Core instructions', "Tillerly's, always sent, never edited", true)}<div style="border: 1px solid var(--border); border-radius: 9px; overflow: hidden">${codeLines({ lines: ['# Planner', 'Read the repositories, never modify them.', 'Ask with `ask_questions`: 1 to 3 questions per reply,', 'each with its recommendation.'], readOnly: true })}</div></section>`, primary('Create from the default'))}
${newPromptDialog()}`,
  });

const PAGES = [
  ['13-prompts-library', () => libraryPage({ title: 'Prompts · Resolver', chosen: 'default', detailHtml: defaultDetail() })],
  ['14-prompts-library-prompt', () => libraryPage({ title: 'Prompts · Resolver', chosen: 'Resolver prompt (first version)', detailHtml: promptDetail() })],
  ['15-prompts-library-empty', emptyPage],
  ['16-prompt-studio-markdown', () => studio({ title: 'Prompt Studio · Markdown', mode: 'Markdown', body: markdownBody() })],
  [
    '17-prompt-studio-blocks',
    () =>
      studio({
        title: 'Prompt Studio · Blocks',
        mode: 'Blocks',
        body: blocksBody(),
        draft: 'unsaved',
        status: '2,148 of 100,000 characters · section Testing, lines 20–24 · <span style="color: var(--destructive)">1 unknown placeholder</span>',
      }),
  ],
  ['18-prompt-studio-preview', () => studio({ title: 'Prompt Studio · Preview', mode: 'Preview', left: false, body: effectiveBody(), status: 'Effective prompt · 3 layers · 11,906 characters · placeholders not filled' })],
  [
    '19-prompt-studio-split',
    () =>
      studio({
        title: 'Prompt Studio · Split',
        mode: 'Split',
        left: false,
        right: false,
        body: splitBody(),
        draft: 'conflict',
        banner: conflictBanner(),
        status: '2,201 of 100,000 characters · editing paused until you choose',
      }),
  ],
  [
    '20-prompt-studio-version',
    () =>
      studio({
        title: 'Prompt Studio · Version 2',
        mode: 'Markdown',
        left: false,
        body: markdownBody(V2, -1),
        chosen: 2,
        banner: versionBand(),
        readOnly: true,
        status: 'Version 2 · 1,402 characters · read-only',
      }),
  ],
  ['21-prompt-studio-compare', () => studio({ title: 'Prompt Studio · Compare', mode: 'Markdown', left: false, body: compareBody(), chosen: 2, status: 'Comparing Version 2 with the draft · read-only' })],
  [
    '22-prompt-studio-activate',
    () =>
      studio({
        title: 'Prompt Studio · Activate',
        mode: 'Markdown',
        body: markdownBody(),
        activate: 'Activate v4',
        versions: [{ number: 4, description: 'Flaky tests', date: '26 Nov' }].concat(VERSIONS),
        overlayHtml: activateDialog(),
      }),
  ],
  ['23-prompts-library-dark', () => libraryPage({ title: 'Prompts · Resolver', dark: true, chosen: 'Resolver prompt (first version)', detailHtml: promptDetail() })],
  ['24-prompt-studio-new-block', () => studio({ title: 'Prompt Studio · New block', mode: 'Markdown', search: 'test', body: markdownBody(), overlayHtml: newBlockDialog() })],
  ['25-prompt-studio-dark', () => studio({ title: 'Prompt Studio · dark', dark: true, mode: 'Markdown', left: false, right: false, expanded: true, body: markdownBody() })],
];

mkdirSync(HTML_DIR, { recursive: true });
for (const [name, render] of PAGES) {
  writeFileSync(`${HTML_DIR}${name}.html`, render());
}
console.log(`${PAGES.length} pages written to ${HTML_DIR}`);

if (process.argv.includes('--png')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const [name] of PAGES) {
    await page.goto(`file://${HTML_DIR}${name}.html`);
    await page.waitForLoadState('networkidle');
    await page.screenshot({ path: `${PNG_DIR}${name}.png` });
  }
  await browser.close();
  console.log(`${PAGES.length} screenshots written to ${PNG_DIR}`);
}
