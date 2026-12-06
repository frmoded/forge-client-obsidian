// 2026-12-06-1119 item 2 (CCQA, real Obsidian at 328 px): the triad staff is "very small" and, in dark mode, dark-grey on near-black.
//   A. The staff is engraved for the width its host has when it is drawn. A host that has no width yet (hidden, detached, a pane that has not opened) is engraved at Verovio's default page (an SVG 840 px wide), and a pane that is narrowed
//      afterwards shrinks a staff engraved for a wider pane by CSS (max-width: 100%): the noteheads shrink with it (measured: 11.7 px at the engraved size, 3.4 px at 246 px wide). The staff is now engraved AGAIN when its host's width
//      differs from the width it was engraved for by more than 10 %, once per host width (a ResizeObserver on each staff host).
//   B. In dark mode the staff's lines, clefs, stems and noteheads take the theme's text colour (Verovio draws strokes in currentColor and fills in the default black); the triad's marked notes keep their root and accent fills.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { Window } from 'happy-dom';

import { STAFF_REDRAW_TOLERANCE, staffNeedsRedraw } from './staff-fit-core.ts';
import { mountScaleBlock } from './scale-explorer-dom.ts';

const SVG = 'http://www.w3.org/2000/svg';

test('1119 the rule: a staff drawn for another width than its host has (more than 10 %) is drawn again; a host with no width yet, or a staff that fits, is left', () => {
  assert.equal(STAFF_REDRAW_TOLERANCE, 0.1);
  assert.equal(staffNeedsRedraw(840, 246), true, 'engraved at the default page (840), shown in 246: shrunk to 29 %');
  assert.equal(staffNeedsRedraw(246, 718), true, 'engraved for a narrow pane, the pane is now wide');
  assert.equal(staffNeedsRedraw(246, 246), false);
  assert.equal(staffNeedsRedraw(246, 260), false, 'within 10 %: a scrollbar, a padding: no redraw (no loop)');
  assert.equal(staffNeedsRedraw(246, 0), false, 'a host with no width is not laid out: nothing to draw for');
  assert.equal(staffNeedsRedraw(246, 12), false, 'narrower than 20 px is not laid out either');
  assert.equal(staffNeedsRedraw(Number.NaN, 246), true, 'a staff with no known width is drawn for the width the host has');
  assert.equal(staffNeedsRedraw(0, 246), true);
});

function mountWithObservers() {
  const win: any = new Window({ url: 'http://localhost/' });
  const observers: { cb: () => void; targets: any[]; disconnected: boolean }[] = [];
  win.ResizeObserver = class { rec: any; constructor(cb: () => void) { this.rec = { cb, targets: [], disconnected: false }; observers.push(this.rec); } observe(t: any) { this.rec.targets.push(t); } unobserve() {} disconnect() { this.rec.disconnected = true; } };
  const el = win.document.createElement('div'); win.document.body.appendChild(el);
  const draws: { host: any; width: number; kind: string }[] = [];
  let hostWidth = 0;
  const renderStaff = async (host: any, xml: string) => {
    const svg = win.document.createElementNS(SVG, 'svg');
    const engravedFor = hostWidth >= 20 ? hostWidth : 840;       // what the real renderStaff does: the host's width, or the default page when it has none
    svg.setAttribute('width', `${engravedFor}px`);
    const n = win.document.createElementNS(SVG, 'g'); n.setAttribute('class', 'note'); svg.appendChild(n);
    host.appendChild(svg);
    draws.push({ host, width: engravedFor, kind: (xml.match(/<pitch>/g) ?? []).length === 3 ? 'triad' : 'scale' });
  };
  const handle = mountScaleBlock(el, 'mode: triad\nshow: piano, staff', { sound: { play: () => {}, stop: () => {} }, renderStaff });
  const hosts = [...el.querySelectorAll('.forge-scale-staff')] as any[];
  for (const h of hosts) Object.defineProperty(h, 'clientWidth', { get: () => hostWidth, configurable: true });
  const setWidth = (w: number) => { hostWidth = w; for (const o of observers) if (!o.disconnected) o.cb(); };
  return { win, el, hosts, handle, observers, draws, setWidth, tick: () => new Promise((r) => setTimeout(r, 0)) };
}

test('1119 a block drawn while its host had no width (the default 840 px page) is drawn again at the width the host gets, and again when the pane narrows or widens by more than 10 %', async () => {
  const m = mountWithObservers(); await m.tick();
  assert.equal(m.hosts.length, 2, 'the scale staff and the triad staff');
  assert.equal(m.draws.length, 2, 'drawn once each at mount');
  assert.ok(m.draws.every((d) => d.width === 840), 'at mount the host had no width: the default page');
  m.setWidth(246); await m.tick();
  assert.equal(m.draws.length, 4, 'both staffs are drawn again for 246 px');
  assert.deepEqual(m.draws.slice(2).map((d) => d.width), [246, 246]);
  assert.deepEqual(m.draws.slice(2).map((d) => d.kind).sort(), ['scale', 'triad']);
  m.setWidth(250); await m.tick();
  assert.equal(m.draws.length, 4, 'within 10 %: nothing is drawn again');
  m.setWidth(246); m.setWidth(246); await m.tick();
  assert.equal(m.draws.length, 4, 'the same width again: nothing');
  m.setWidth(560); await m.tick();
  assert.equal(m.draws.length, 6, 'the pane got wider: drawn for 560');
  assert.deepEqual(m.draws.slice(4).map((d) => d.width), [560, 560]);
  m.setWidth(0); await m.tick();
  assert.equal(m.draws.length, 6, 'a host with no width (hidden again): not drawn for 0');
});

test('1119 one staff host, one observer; the observers are let go when the block is destroyed', async () => {
  const m = mountWithObservers(); await m.tick();
  const staffObservers = m.observers.filter((o) => o.targets.some((t) => m.hosts.includes(t)));
  assert.equal(staffObservers.length, 2);
  assert.ok(staffObservers.every((o) => o.targets.length === 1));
  m.handle!.destroy();
  assert.ok(staffObservers.every((o) => o.disconnected), 'destroy disconnects both');
  m.setWidth(500); await m.tick();
  assert.equal(m.draws.length, 2, 'and a destroyed block draws nothing more');
});

test('1119 a block with no staff watches no staff (P3: nothing else is observed that was not)', async () => {
  const win: any = new Window({ url: 'http://localhost/' });
  const seen: any[] = [];
  win.ResizeObserver = class { constructor(_cb: () => void) {} observe(t: any) { seen.push(t); } unobserve() {} disconnect() {} };
  const el = win.document.createElement('div'); win.document.body.appendChild(el);
  mountScaleBlock(el, 'mode: triad\nshow: piano', { sound: { play: () => {}, stop: () => {} }, renderStaff: async () => {} });
  assert.ok(seen.every((t) => !String(t.className).includes('forge-scale-staff')), 'no staff host observed');
});

test('1119 dark mode: the staff takes the theme text colour (strokes through currentColor, fills through the SVG), the marked notes keep their own fills; light mode is not touched', () => {
  const css = fs.readFileSync('styles.css', 'utf8');
  const rule = css.match(/\.theme-dark \.forge-scale-staff svg \{([^}]*)\}/);
  assert.ok(rule, 'a dark-mode rule for the staff svg');
  assert.match(rule![1], /color:\s*var\(--text-normal\)/);
  assert.match(rule![1], /fill:\s*currentColor/);
  assert.doesNotMatch(css.replace(/\.theme-dark \.forge-scale-staff svg \{[^}]*\}/, ''), /(^|\n)\.forge-scale-staff svg \{[^}]*(?:color|fill):/, 'the light-mode rule for the staff svg sets no colour');
  assert.match(css, /\.forge-triad-scale-staff g\.note\.is-triad \{\s*fill: var\(--interactive-accent\);/, 'the marked notes keep the accent');
  assert.match(css, /\.forge-triad-scale-staff g\.note\.is-triad\[data-role="root"\] \{\s*fill: var\(--color-orange/, 'and the root its orange');
});
