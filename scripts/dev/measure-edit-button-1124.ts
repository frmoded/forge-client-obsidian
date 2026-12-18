// 2026-12-07-1124 in real headless Chrome (the harness of 1109z/1119/1123): Obsidian's app.css + the plugin's styles.css over the DOM Obsidian builds for an HTML-block widget
// (div.cm-html-embed.cm-embed-block > div.clickable-icon.edit-block-button, Obsidian 1.15.1) and for the other embed blocks that carry the same button (a callout-like code block, a math block, an internal embed).
// Verdicts that can fail, each with a real mouse move (CDP Input.dispatchMouseEvent) over the block:
//   - body has `forge-music-edition`: hovering a .cm-html-embed block leaves the button display:none (not painted, opacity does not matter), at every width;
//   - same page WITHOUT the body class (the lean edition, any other vault): hovering shows the button (opacity 1, display flex): the control, so the rule is what hides it and only under the class;
//   - the old stylesheet (HEAD before 1124) with the class: the button shows: the red side of the same test;
//   - a non-HTML block (internal embed, math) keeps its button under the class; forge-rhythm / html-embed / forge-scale code blocks stay hidden (the older rule), class or not.
//   node scripts/dev/drain-run.mjs --retry-min 45 -- bash scripts/heavy-guard.sh --what measure -- node scripts/dev/measure-edit-button-1124.ts <dir>     (<dir> holds app.css, plugin-styles.css = the new styles.css, plugin-styles-old.css = the previous head's)
import fs from 'node:fs';
import path from 'node:path';
// @ts-ignore
import { openPage, sleep } from './cdp.mjs';
import { countVerdicts } from './verdict-count.mjs';
countVerdicts(() => out.verdicts); // 1142 A.2: the verdict count is printed on every exit, a crash included

const here = process.argv[2];
const SHOTS = path.join(here, 'shots'); fs.mkdirSync(SHOTS, { recursive: true });
const BTN = '<div class="clickable-icon edit-block-button" aria-label="Edit this block"><svg class="svg-icon lucide-code-2" width="18" height="18" viewBox="0 0 24 24"><path d="m18 16 4-4-4-4M6 8l-4 4 4 4M14.5 4l-5 16" fill="none" stroke="currentColor" stroke-width="2"/></svg></div>';
const BLOCKS: Array<[string, string, string]> = [
  // id, class on the wrapper, inner
  ['html', 'cm-embed-block cm-html-embed', '<div class="forge-footer" style="padding:14px 18px">Next: <a>where do we start counting</a> · Back: <a>stacking thirds</a></div>'],
  ['html2', 'cm-embed-block cm-html-embed', '<div style="padding:14px 18px">a second footer</div>'],
  ['embed', 'cm-embed-block internal-embed', '<div style="padding:14px 18px">an embedded note</div>'],
  ['math', 'cm-embed-block cm-math', '<div style="padding:14px 18px">x = 1</div>'],
  ['rhythm', 'cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-rhythm', '<div class="block-language-forge-rhythm" style="padding:14px 18px">rhythm</div>'],
  ['scale', 'cm-preview-code-block cm-embed-block markdown-rendered cm-lang-forge-scale', '<div class="block-language-forge-scale" style="padding:14px 18px">scale</div>'],
];
const page = (w: number, css: string, bodyClass: string) => `<!doctype html><html><head><meta charset=utf-8><link rel=stylesheet href="app.css"><link rel=stylesheet href="${css}"><style>body{margin:0}</style></head><body class="theme-light mod-macos ${bodyClass}">
<div class="markdown-source-view mod-cm6 is-live-preview" style="width:${w}px;padding:12px"><div class="cm-editor"><div class="cm-scroller"><div class="cm-content" style="width:${w - 24}px">
${BLOCKS.map(([id, cls, inner]) => `<div class="${cls}" id="b-${id}" style="margin:14px 0;position:relative">${inner}${BTN}</div>`).join('\n')}
</div></div></div></div></body></html>`;
const STATE = (id: string) => `(() => { const b = document.querySelector('#b-${id} .edit-block-button'); const cs = getComputedStyle(b); const r = b.getBoundingClientRect(); return { display: cs.display, opacity: Number(cs.opacity), painted: cs.display !== 'none' && Number(cs.opacity) > 0.5 && r.width > 0 && r.height > 0, w: r.width, h: r.height }; })()`;
const out: any = {}; const verdicts: Record<string, boolean> = {};
const CASES: Array<[string, string, string]> = [['new+class', 'plugin-styles.css', 'forge-music-edition'], ['new, no class (lean / other)', 'plugin-styles.css', ''], ['old+class (red side)', 'plugin-styles-old.css', 'forge-music-edition']];
for (const width of [328, 640, 900]) for (const [label, css, bodyClass] of CASES) {
  const key = `${label} @${width}`;
  const p = await openPage({ dir: here, width: width + 40, height: 1100, pageHtml: page(width, css, bodyClass), routes: {} });
  try {
    await sleep(400);
    const res: any = out[key] = {};
    for (const [id] of BLOCKS) {
      const c = await p.ev(`(() => { const r = document.getElementById('b-${id}').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      await p.hover(5, 5); await sleep(80);
      const before = await p.ev(STATE(id));
      await p.hover(c.x, c.y); await sleep(200);
      res[id] = { resting: before, hovered: await p.ev(STATE(id)) };
      if (width === 640 && id === 'html' && label !== 'new, no class (lean / other)') { const y = c.y - 40; await p.shot(path.join(SHOTS, `edit-button-1124-${label.split(' ')[0].replace(/\W/g, '')}-html.png`), { x: 0, y: Math.max(0, y), width: width + 40, height: 90 }); }
    }
    const H = (id: string) => res[id].hovered.painted;
    if (bodyClass && css === 'plugin-styles.css') {
      verdicts[`${key}: hovering the HTML footer shows no button (display ${res.html.hovered.display})`] = !H('html') && res.html.hovered.display === 'none';
      verdicts[`${key}: a second HTML block, too`] = !H('html2');
      verdicts[`${key}: the internal embed and the math block keep their button on hover`] = H('embed') && H('math');
      verdicts[`${key}: the forge-rhythm and forge-scale blocks stay hidden (the older rule)`] = !H('rhythm') && !H('scale');
    } else if (!bodyClass) {
      verdicts[`${key}: control: without the class the HTML block's button shows on hover (opacity ${res.html.hovered.opacity})`] = H('html') && H('html2') && H('embed') && H('math') && !H('rhythm') && !H('scale');
    } else {
      verdicts[`${key}: red side: the previous stylesheet shows the button on the HTML block`] = H('html');
    }
    verdicts[`${key}: at rest no button is painted on any block`] = BLOCKS.every(([id]) => !res[id].resting.painted);
  } finally { await p.close?.(); }
}
out.verdicts = verdicts;
fs.writeFileSync(path.join(here, 'edit-button-1124-measurements.json'), JSON.stringify(out, null, 2));
for (const [k, v] of Object.entries(verdicts)) console.log(`${v ? 'PASS' : 'FAIL'}  ${k}`);
process.exit(Object.values(verdicts).every(Boolean) ? 0 : 1);
