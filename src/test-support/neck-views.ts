// 2026-12-03-1089: the guitar views as they were BEFORE the neck took a tuning, rendered by the plugin's own mountScaleBlock under happy-dom (the sound a no-op, no staff drawer), for the byte-identical pin in
// src/neck-tuning-1089.test.ts. The fixtures in test/fixtures/neck-1089/ were written by this function at f76546a (before the change); the test renders the same sources with today's code and compares the HTML.
import { Window } from 'happy-dom';

import { mountScaleBlock } from '../scale-explorer-dom.ts';

export const GUITAR_SOURCES: Record<string, string> = {
  'scale-c-major': 'show: piano, guitar',
  'scale-names-tab': 'tonic: E\nscale: natural minor\nshow: guitar\nlabels: names\ntab: yes',
  'chord-bb7': 'mode: chord\ntonic: Bb\nchord: dom7\nshow: piano, guitar\ntab: yes',
  'free-g': 'mode: free\ntonic: G\nshow: piano, diatonic, guitar\ntab: yes',
};

export function renderBlock(source: string): string {
  const win: any = new Window({ url: 'http://localhost/' });
  const el = win.document.createElement('div');
  win.document.body.appendChild(el);
  mountScaleBlock(el, source, { sound: { play() {}, stop() {} } });
  return el.innerHTML;
}
