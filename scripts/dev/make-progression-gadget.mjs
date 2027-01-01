#!/usr/bin/env node
// 2026-12-08-1128, 2026-12-09-1130 and 2026-12-10-1139 - build the chord progressions chapter's progression-wheel gadgets (four key variants and, 1139, the free one) from ONE template (the engine) and one config line each, as make-circle-gadgets.mjs builds the circle ones. The first, A PROGRESSION ON THE WHEEL, is built from its template (scripts/dev/templates/progressions/), as make-circle-gadgets.mjs builds the circle ones: the head and the dark theme are the circle pages',
// and the scale core, the circle core, the wheel and the piano voice are copied byte for byte from the same templates and from scales/resources/html/scale_player.html (a test pins every copy identical). The caption comes from <vault>/captions.json.
// 2026-12-31-1356: the vault has ONE page, progression_wheel.html#mode=..., built from the same template by buildProgressionPage; the five older ones are retired (retired-pages.mjs): they are still built, as the standard the page is held against.
//   node scripts/dev/make-progression-gadget.mjs [--vault ~/projects/music-theory] [--also <another vault root, e.g. assets/vaults/music-theory>]...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCaptions, withCaption } from './apply-captions.mjs';
import { darkTheme, generatedHeader, optional, playerBlocks, withDarkTheme, withGeneratedHeader, withoutDeadStaffRule, withSpelling } from './gadget-template-core.mjs';   // 2026-12-10-1141: the one generator core (blocks, header, player blocks, dark theme)
import { withDevPanel } from './dev-panel.mjs';
import { isMain } from './is-main.mjs';
import { writePage } from './retired-pages.mjs';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const CIRCLE = path.join(ROOT, 'scripts/dev/templates/circle'), T = path.join(ROOT, 'scripts/dev/templates/progressions');
const DIR = 'chord_progressions/resources/html/';
export const PROGRESSION_FILE = DIR + 'progression_on_the_wheel.html';
const preset = (text, label = text, id = text.replace(/ /g, '-')) => ({ id, text, label });
/** The progression gadgets (five since 1139): the page's title and the config line (which optional pieces it has). Everything else, the engine, is the same text in all of them (a test pins it). */
export const PROGRESSION_GADGETS = {
  [PROGRESSION_FILE]: { title: 'A progression on the wheel', counts: true, cfg: { start: 'ii-V-I', typed: true, arrows: 'fifths', moves: true, verdict: 'fifths', jobs: false, lastHeavy: false, chordsLine: 'full',
    presets: [preset('ii V I'), preset('I IV V I'), preset('I vi IV V'), preset('I V vi IV'), preset('I IV vii° iii vi ii V I', 'the circle progression', 'circle')] } },
  [DIR + 'progression_jobs_on_the_wheel.html']: { title: 'The jobs of the chords on the wheel', counts: true, cfg: { start: 'I-IV-V-I', typed: false, arrows: 'fifths', moves: true, verdict: 'fifths', jobs: true, lastHeavy: false, chordsLine: 'full',
    presets: [preset('I IV V I'), preset('I ii V I'), preset('I vi IV V')] } },
  [DIR + 'progression_play_and_reorder.html']: { title: 'Play and reorder a progression', counts: true, cfg: { start: 'I-V-vi-IV', typed: false, arrows: 'plain', moves: false, verdict: 'none', jobs: false, lastHeavy: false, chordsLine: 'names',
    presets: [preset('I V vi IV'), preset('vi IV I V'), preset('I vi IV V')], random: true } },
  [DIR + 'progression_cadences_on_the_wheel.html']: { title: 'Four ways to end a progression', counts: true, cfg: { start: 'I-IV-V-I', typed: false, arrows: 'plain', moves: false, verdict: 'cadence', jobs: false, lastHeavy: true, chordsLine: 'full',
    presets: [preset('I IV V I', 'authentic: I IV V I'), preset('I V IV I', 'plagal: I V IV I'), preset('I IV V', 'half: I IV V'), preset('I IV V vi', 'deceptive: I IV V vi')] } },
  // 2026-12-10-1139: the FREE variant: no key; the 24 seats of the wheel are the chords, named by symbol (the template's `free` blocks in place of its `key` blocks). Diminished and augmented chords are not offered (they have no seat).
  [DIR + 'progression_free_on_the_wheel.html']: { title: 'Any chords on the wheel', counts: true, cfg: { scope: 'free', start: 'C-Am-F-G', typed: true, arrows: 'plain', moves: false, verdict: 'none', jobs: false, lastHeavy: false, chordsLine: 'names',
    presets: [preset('C Am F G'), preset('C E♭ B♭ F'), preset('Am G F E')], random: true } },
};
const SCRIPT = 'scripts/dev/make-progression-gadget.mjs', TEMPLATE = 'scripts/dev/templates/progressions/progression-on-the-wheel.template.html';
/** The first line after the doctype of every generated file (1139; since 1141 every circle and triad file has the same kind of line, from the generator core). */
export const GENERATED_HEADER = generatedHeader(SCRIPT, TEMPLATE);
/** The template's variant CSS, one block per file: what makes that page's readout keep its room in every state (measured in real Chrome). */
const VARIANT_CSS = {
  [PROGRESSION_FILE]: '',
  [DIR + 'progression_jobs_on_the_wheel.html']: '  #chords { min-height: 51px; }\n  @media (max-width: 420px) { #chords { min-height: 85px; } }',
  [DIR + 'progression_play_and_reorder.html']: '  #chords { min-height: 17px; }\n  @media (max-width: 420px) { #chords { min-height: 17px; } }',
  [DIR + 'progression_cadences_on_the_wheel.html']: '',
  [DIR + 'progression_free_on_the_wheel.html']: '  .seg { cursor: default; }',
};
export const PROGRESSION_FILES = Object.keys(PROGRESSION_GADGETS);
const rd = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\n$/, '');
/** The gadget's text: the template filled from the circle templates and the Scales player, the dark theme last, the caption of captions.json inside the figure. Pure apart from reading its inputs. */
export function buildProgressionGadget(vaultRoot, file = PROGRESSION_FILE, cfgOverride = {}) {   // cfgOverride: a test builds a gadget as if its config said something else (e.g. { random: false })
  const base = PROGRESSION_GADGETS[file]; if (!base) throw new Error(`${file} is not a progression gadget`);
  // 2026-12-16-1175: `counts` (the sharps / flats counts on the middle ring) is the page's own flag, not a line of its CFG: with it off the file is byte for byte what it was before the counts
  const { counts = base.counts === true, ...cfgRest } = cfgOverride;
  const spec = { ...base, cfg: { ...base.cfg, ...cfgRest } };
  const player = fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8');
  const { block, prelude } = playerBlocks(player);
  let template = rd(T, 'progression-on-the-wheel.template.html');
  for (const [name, keep] of [['typed', spec.cfg.typed], ['jobs', spec.cfg.jobs], ['verdict', spec.cfg.verdict !== 'none'], ['moves', spec.cfg.moves], ['random', spec.cfg.random === true], ['key', spec.cfg.scope !== 'free'], ['free', spec.cfg.scope === 'free'], ['counts', counts], ['countwords', counts]]) template = optional(template, name, keep);
  template = template.replace(/@@COUNTS@@/g, String(counts));
  const filled = template
    .replace('@@HEAD@@', () => rd(CIRCLE, 'head.html').replace('@@TITLE@@', spec.title))
    .replace('@@VARIANT_CSS@@\n', () => (VARIANT_CSS[file] ? VARIANT_CSS[file] + '\n' : ''))
    .replace('@@PRELUDE@@', () => prelude())
    .replace('@@SCALE_CORE@@', () => block('scale core'))
    .replace('@@CIRCLE_CORE@@', () => rd(CIRCLE, 'circle-core.js'))
    .replace('@@PIANO_VOICE@@', () => block('piano voice'))
    .replace('@@CONFIG@@', () => `  var CFG = ${JSON.stringify(spec.cfg)};                                                                       // this page's choices; every other line of the script is the same in the four progression gadgets`)
    .replace('@@CIRCLE_WHEEL@@', () => rd(CIRCLE, 'circle-wheel-view.js')) + '\n';
  const captions = readCaptions(vaultRoot);          // 1356: the five are retired, so captions.json has no entry for them any more (the page never holds its caption, 1132)
  const withCap = withCaption(vaultRoot, file, withSpelling(filled), captions);   // 2026-12-19-1218: the spelling block right after the scale core
  // the dark theme is the last style of the page (after the caption's own): the circle pages' dark.css with every marked line left out (no progression page has a ring, a strip, a neck or the diminished ring), this page's own lines before the closing brace
  const out = withDarkTheme(withCap, darkTheme(rd(CIRCLE, 'dark.css'), () => false, rd(T, 'dark-extra.css')));
  if (/@@\w+@@/.test(out)) throw new Error(`${file}: a placeholder is left`);
  return withGeneratedHeader(withoutDeadStaffRule(out), SCRIPT, TEMPLATE);
}
// ---- 2026-12-31-1356: the one page ---------------------------------------------------------------------------------------------------------------------
export const PROGRESSION_PAGE = DIR + 'progression_wheel.html';
/** The modes: the word of the embed line and the older page it stands for. The first is the page without the setting. */
export const PROGRESSION_MODES = { on_the_wheel: PROGRESSION_FILE, jobs: DIR + 'progression_jobs_on_the_wheel.html', play_and_reorder: DIR + 'progression_play_and_reorder.html', cadences: DIR + 'progression_cadences_on_the_wheel.html', free: DIR + 'progression_free_on_the_wheel.html' };
/** What each optional block of the template asks of the mode's CFG (`counts` and `countwords` are in every mode). */
const WHEN = { typed: 'CFG.typed', jobs: 'CFG.jobs', verdict: 'CFG.verdict !== "none"', moves: 'CFG.moves', random: 'CFG.random', key: '!FREE', free: 'FREE' };
const MODEL = ['PG_NUMERALS', 'PG_SEATS', 'PG_MIN', 'pgParse', 'pgChord', 'pgMove', 'pgSeatAt', 'pgSeatOf', 'pgNumeralOfSeat', 'pgNeighbour'];
/** The page with its five modes, from the same template: an optional block that one older page had and another had not is, in the markup, a <template> the mode takes or leaves, and in the script an `if`; the two kinds of chords (of a key, and free) are two models with the same names. */
export function buildProgressionPage(vaultRoot) {
  const { block, prelude } = playerBlocks(fs.readFileSync(path.join(vaultRoot, 'scales/resources/html/scale_player.html'), 'utf8')), names = Object.keys(PROGRESSION_MODES);
  let t = rd(T, 'progression-on-the-wheel.template.html'); for (const name of ['counts', 'countwords']) t = optional(t, name, true);
  t = t.replace(/<!-- (\w+) BEGIN -->\n<!-- \1 END -->\n/g, '').replace(/@@COUNTS@@/g, 'true');
  const at = (mark) => { const i = t.indexOf(mark); if (i < 0) throw new Error(`the template has no ${mark.trim()}`); return i; }, one = (text, a, b) => { if (text.split(a).length !== 2) throw new Error(`not once in the template: ${a.slice(0, 60)}`); return text.replace(a, () => b); };
  const BLOCK = /<!-- (\w+) BEGIN -->\n([\s\S]*?)<!-- \1 END -->\n/g, core0 = at('  // ==== progression core BEGIN'), core1 = at('  // ==== progression core END'), page0 = at('  // ---- the page -');
  // the markup: nested blocks are nested templates
  const markup = t.slice(0, core0).replace(/<!-- (\w+) BEGIN -->\n/g, '<template data-when="$1">\n').replace(/<!-- \w+ END -->\n/g, '</template>\n');
  // the core: the key blocks are one model, the free blocks the other, and what they share stands once
  const core = t.slice(core0, core1), head = core.slice(0, core.indexOf('\n') + 1), models = { key: '', free: '' }, shared = core.slice(head.length).replace(BLOCK, (_, name, text) => { models[name] += text; return ''; });
  const model = (name, says, more) => `  /** ${says} */\n  function ${name}Model() {\n${more}${models[name].replace(/^(?=.)/gm, '  ')}    return { ${MODEL.map((n) => `${n}: ${n}`).join(', ')} };\n  }\n`;
  const two = model('key', 'The chords of a key.', '    var PG_MIN = 1;\n') + model('free', 'The free chords: no key.', '') + `  var ${MODEL.join(', ')};\n  function useModel(m) { ${MODEL.map((n) => `${n} = m.${n};`).join(' ')} }\n`;
  const harness = `  // ==== progression core END ${'='.repeat(117)}\n  if (typeof document === "undefined") { module.exports = { keyModel: keyModel, freeModel: freeModel, useModel: useModel, pgChords: pgChords, pgMoves: pgMoves, pgPlan: pgPlan, pgVerdict: pgVerdict, pgCadence: pgCadence }; return; }          // node test harness\n`;
  const modes = `  // 1356: what the embed line asks for (#mode=cadences): the rows, the first progression and the words of each mode. Every other line of the script is the same in all of them.
  var MODES = {\n${names.map((n) => { const g = PROGRESSION_GADGETS[PROGRESSION_MODES[n]]; return `    ${n}: ${JSON.stringify({ title: g.title, ...g.cfg })}`; }).join(',\n')}\n  };
  var ASKED = /[#&]mode(?:=([^&]*))?(?=&|$)/.exec(location.hash), MODE = ASKED ? ASKED[1] || "" : "${names[0]}", CFG = Object.prototype.hasOwnProperty.call(MODES, MODE) ? MODES[MODE] : null;
  if (!CFG) { document.querySelector(".wrap").textContent = "There is no mode \\"" + MODE + "\\" here. Write ${names.slice(0, -1).map((n) => `mode=${n}`).join(', ')} or mode=${names.at(-1)}."; return; }
  var FREE = CFG.scope === "free", ROWS = { ${Object.entries(WHEN).map(([n, js]) => `${n}: ${js}`).join(', ')} }, row;
  while ((row = document.querySelector("template[data-when]"))) { if (ROWS[row.getAttribute("data-when")]) row.replaceWith(row.content); else row.remove(); }          // the rows this mode has
  useModel(FREE ? freeModel() : keyModel()); document.querySelector("title").textContent = CFG.title; document.documentElement.setAttribute("data-mode", MODE);`;
  const script = t.slice(page0).replace(BLOCK, (_, name, text) => `  if (${WHEN[name]}) {\n${text.replace(/^(?=.)/gm, '  ')}  }\n`);
  const scoped = (css, mode) => css.replace(/(^|\{ )( *)([#.][\w-]+)(?= \{)/gm, (_, a, b, sel) => `${a}${b}html[data-mode="${mode}"] ${sel}`);
  const fill = { HEAD: rd(CIRCLE, 'head.html').replace('@@TITLE@@', PROGRESSION_GADGETS[PROGRESSION_FILE].title), VARIANT_CSS: names.map((n) => [VARIANT_CSS[PROGRESSION_MODES[n]], n]).filter(([css]) => css).map(([css, n]) => scoped(css, n)).join('\n'), PRELUDE: prelude(), SCALE_CORE: block('scale core'), CIRCLE_CORE: rd(CIRCLE, 'circle-core.js'), PIANO_VOICE: block('piano voice'), CONFIG: modes, CIRCLE_WHEEL: rd(CIRCLE, 'circle-wheel-view.js') };
  let out = markup + head + two + shared + harness + script; for (const [name, text] of Object.entries(fill)) out = one(out, `@@${name}@@`, text);
  out = withDarkTheme(withCaption(vaultRoot, PROGRESSION_PAGE, withSpelling(`${out}\n`), {}), darkTheme(rd(CIRCLE, 'dark.css'), () => false, rd(T, 'dark-extra.css')));
  if (/@@\w+@@|<!-- \w+ (BEGIN|END) -->/.test(out)) throw new Error(`${PROGRESSION_PAGE}: a placeholder or a mark is left`);
  return withDevPanel(withGeneratedHeader(withoutDeadStaffRule(out), SCRIPT, TEMPLATE), PROGRESSION_PAGE);
}
if (isMain(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (name) => { const out = []; for (let i = 0; i < args.length; i++) if (args[i] === name) { out.push(args[i + 1]); args.splice(i, 2); i--; } return out; };
  const expand = (p) => p.replace(/^~(?=$|\/)/, os.homedir());
  const vault = expand(take('--vault')[0] ?? '~/projects/music-theory'), also = take('--also').map(expand);
  for (const root of [vault, ...also]) for (const file of [PROGRESSION_PAGE, ...PROGRESSION_FILES]) { const text = file === PROGRESSION_PAGE ? buildProgressionPage(vault) : buildProgressionGadget(vault, file); writePage(root, file, text); console.log(`built ${file} (${text.length} bytes)`); }
}
