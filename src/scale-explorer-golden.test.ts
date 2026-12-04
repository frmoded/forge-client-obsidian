// 2026-11-04-1171 (Scale Explorer 2 of 4): scale mode is unchanged by chord mode. The DOM of three scale blocks (the staff's MusicXML included) is pinned BYTE FOR BYTE against a golden recorded from the 1170 commit (563fcef) BEFORE chord mode was written:
// test/fixtures/scale-explorer-golden-1170.json. Pins the OUTPUT of a shipped design (scale mode as 1170 drew it); if scale mode is changed on purpose, regenerate with UPDATE_GOLDEN=1 and say so in the FEEDBACK.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Window } from 'happy-dom';

import { parseScaleExplorerSource } from './scale-explorer-core.ts';
import { mountScaleBlock } from './scale-explorer-dom.ts';

const GOLDEN = path.resolve(import.meta.dirname, '../test/fixtures/scale-explorer-golden-1170.json');
const SOURCES: Record<string, string> = {
  'C major, everything on': '',
  'Bb lydian, octave 3, piano and numbers only': 'tonic: Bb\nscale: lydian\noctave: 3\nshow: piano, numbers',
  'A harmonic minor, a fixed picture': 'tonic: A\nscale: harmonic minor\ncontrols: no',
};

async function render(): Promise<Record<string, { html: string; staffXml: string[] }>> {
  const out: Record<string, { html: string; staffXml: string[] }> = {};
  for (const [name, source] of Object.entries(SOURCES)) {
    const win: any = new Window({ url: 'http://localhost/' });
    const el = win.document.createElement('div');
    win.document.body.appendChild(el);
    const staffXml: string[] = [];
    assert.ok(parseScaleExplorerSource(source).ok);
    mountScaleBlock(el, source, { sound: { play() {}, stop() {} }, renderStaff: async (_host, xml) => { staffXml.push(xml); } });
    await new Promise((r) => setTimeout(r, 5));
    out[name] = { html: el.innerHTML, staffXml };
  }
  return out;
}

test('scale mode is byte for byte what 1170 drew: three scales, their DOM and their staff MusicXML', async () => {
  const now = await render();
  if (process.env.UPDATE_GOLDEN === '1') { fs.writeFileSync(GOLDEN, JSON.stringify(now, null, 2) + '\n'); return; }
  const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  assert.deepEqual(Object.keys(now), Object.keys(golden));
  // 2026-11-19-0800 (drain "remove ALL hover behavior"): the ONE allowed difference from the 1170 recording is that the step chips' hover tooltip (title="2 semitones") became aria-description="2 semitones";
  // everything else is still byte for byte. The golden file is left as recorded and is read through that one mechanical rewrite; the new DOM must carry no native title tooltip at all.
  const noTooltip = (html: string): string => html.replace(/ title="/g, ' aria-description="');
  // 2026-11-19-0925 (drain "zero tooltips"): the SECOND allowed difference: a control's name is no longer an aria-label (Obsidian draws a tooltip from it) but a hidden `.forge-sr-only` span that aria-labelledby points at.
  // The new DOM is read through the one mechanical inverse (the spans go, each aria-labelledby becomes the aria-label it replaced), and must carry no aria-label of its own; the rest is byte for byte.
  const hiddenNames = (html: string): string => {
    const names = new Map<string, string>();
    const bare = html.replace(/<span class="forge-sr-only" id="(forge-sr-\d+)"(?: data-sr-key="[^"]*")?>([^<]*)<\/span>/g, (_m, id: string, text: string) => { names.set(id, text); return ''; });
    return bare.replace(/ aria-labelledby="(forge-sr-\d+)"/g, (_m, id: string) => ` aria-label="${names.get(id) ?? 'MISSING'}"`);
  };
  // 2026-12-03-1097 (captions follow the style guide): the THIRD allowed difference: the live caption moved from under the controls to the bottom of the widget, inside a `.forge-scale-figcap` in the circle gadgets' style
  // (scale-figcap-dom.ts). The new DOM is read through the one mechanical inverse (the caption box goes, the caption goes back where 1170 drew it: right after the controls, or first with no controls), same words.
  const captionBack = (html: string): string => {
    const m = /<div class="forge-scale-figcap"><div class="forge-scale-caption forge-scale-figcap-title" aria-live="polite">([^<]*)<\/div><\/div>/.exec(html);
    if (!m) return 'NO 1097 CAPTION';
    const old = `<div class="forge-scale-caption" aria-live="polite">${m[1]}</div>`, bare = html.replace(m[0], '');
    const at = bare.indexOf('<div class="forge-scale-piano">');
    return at < 0 ? 'NO PIANO' : bare.slice(0, at) + old + bare.slice(at);
  };
  for (const name of Object.keys(golden)) {
    assert.ok(!/ title="/.test(now[name].html), `${name}: no native title tooltip in the DOM`);
    assert.ok(!/ aria-label="/.test(now[name].html), `${name}: no aria-label in the DOM (a tooltip in Obsidian)`);
    assert.ok(now[name].html.includes('forge-sr-only') === /aria-label="/.test(golden[name].html), `${name}: a hidden name stands for every aria-label the golden had`);
    assert.ok(captionBack(hiddenNames(now[name].html)) === noTooltip(golden[name].html), `${name}: the DOM differs from the 1170 golden`);
    assert.deepEqual(now[name].staffXml, golden[name].staffXml, `${name}: the staff MusicXML differs`);
    assert.ok(golden[name].html.length > 2000, `${name}: non-vacuity: the golden holds a real picture`);
  }
});

test('CONTROL: the comparison can fail (a different scale gives a different DOM)', async () => {
  const golden = JSON.parse(fs.readFileSync(GOLDEN, 'utf8'));
  const win: any = new Window({ url: 'http://localhost/' });
  const el = win.document.createElement('div');
  mountScaleBlock(el, 'tonic: D', { sound: { play() {}, stop() {} } });
  assert.ok(el.innerHTML !== golden['C major, everything on'].html);
});
