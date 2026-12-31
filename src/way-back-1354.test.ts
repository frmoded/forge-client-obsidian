// 2026-12-31-1354 (CCQA, card 20): "Hear it on the wheel" opens the wheel in the frame of the page with the chords, and there was no way back. The link now says where it stands (`back=`), and the wheel draws "Back to the chords" beside Play.
// The rule for every link that replaces a widget in its frame: the page it opens has a link back.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Window } from 'happy-dom';

const BUNDLE = path.resolve(import.meta.dirname, '../assets/vaults/music-theory'), read = (p: string): string => fs.readFileSync(path.join(BUNDLE, p), 'utf8');
const CHORDS = 'chord_progressions/resources/html/chords_of_a_key.html', TRIADS = 'triads/resources/html/triad_page.html', WHEEL = 'circle_of_fifths/resources/html/wheel_show.html', SITE = 'https://x.test/theory/assets/gadgets/';
/** A page as the website shows it: at its own address. */
function at(file: string, hash = '', base = SITE): any {
  const html = read(file), win: any = new Window({ url: base + path.basename(file) + hash }), errors: string[] = []; win.console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); }; win.__errors = errors; win.__earRandom = () => 0.3;
  const m = /<script>([\s\S]*?)<\/script>/.exec(html)!; win.document.write(html.replace(m[0], '')); win.eval(m[1]); return win;
}
const follow = (win: any, id: string): URL => { const a = win.document.getElementById(id); assert.ok(a, `the link ${id} is there`); return new URL(a.getAttribute('href'), win.location.href); };
const click = (win: any, sel: string): void => { const e = win.document.querySelector(sel); assert.ok(e, sel); e.dispatchEvent(new win.MouseEvent('click', { bubbles: true })); };
const named = (win: any): void => { click(win, '#level-hard'); click(win, '#next'); click(win, '#staff [data-degree="1"]'); click(win, '#answers [data-kind="minor"]'); };

test('1354: the seven chords of a key: the wheel has a link back to the page it came from, in all 13 keys', () => {
  const win = at(CHORDS), s = win.document.getElementById('tonic'); assert.equal(s.options.length, 13);
  for (let i = 0; i < 13; i++) {
    s.selectedIndex = i; s.dispatchEvent(new win.Event('change', { bubbles: true })); const to = follow(win, 'onwheel'), wheel = at(WHEEL, to.hash); assert.equal(to.pathname, '/theory/assets/gadgets/wheel_show.html');
    assert.equal(follow(wheel, 'back').href, SITE + 'chords_of_a_key.html'); assert.equal(wheel.document.getElementById('back').textContent, 'Back to the chords'); assert.ok(wheel.document.getElementById('play'), 'Play is still there'); assert.deepEqual(wheel.__errors, []);
  }
});

test('1354: build the triads of a key: back to the same tab, alone or with the other tabs, as it was', () => {
  for (const [line, home] of [['#tab=key&locked', '#tab=key&locked'], ['#tab=key', '#tab=key']] as const) {
    const win = at(TRIADS, line); named(win); const wheel = at(WHEEL, follow(win, 'onwheel').hash), back = follow(wheel, 'back'); assert.equal(back.href, SITE + 'triad_page.html' + home);
    const again = at(TRIADS, back.hash); assert.ok(again.document.getElementById('next'), 'the exercise is open again'); assert.deepEqual(again.__errors, []);
  }
});

test('1354: the wheel goes back only to a page beside it, and only on the website', () => {
  const line = '#locked&play&key=C&chords=I,IV,V';
  for (const bad of ['', '&back', '&back=', '&back=https://y.test/a.html', '&back=//y.test/a.html', '&back=javascript:alert(1)//a.html', '&back=..%2Fa.html', '&back=a.html%22onclick', '&back=data:text/html,a.html']) assert.equal(at(WHEEL, line + bad).document.getElementById('back'), null, bad);
  assert.ok(at(WHEEL, `${line}&back=chords_of_a_key.html`).document.getElementById('back')); assert.equal(at(WHEEL, `${line}&back=chords_of_a_key.html`, 'blob:null/').document.getElementById('back'), null, 'a page with no web address');
});

test('1354: a wheel in a lesson, with no `back`, is drawn as before: the button alone, and no row', () => {
  const d = at(WHEEL, '#locked&play&key=C&chords=I,IV,V').document; assert.equal(d.getElementById('play').parentNode.id, 'wrap'); assert.equal(d.querySelector('.row'), null);
});
