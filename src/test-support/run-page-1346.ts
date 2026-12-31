// 2026-12-31-1346 - Runs a widget page's own programs in a happy-dom window, as the browser does while it loads: with `dev` in the line the Settings panel holds the rest of the page back as text and writes the page anew (document.open, write, close).
// happy-dom's write neither holds a page back nor runs its programs in order, so it is stood in for here; the real one is checked in Chrome and in Obsidian (scripts/dev/measure-dev-panel-1346.mjs, measure-dev-panel-obsidian-1346.mjs).
const SCRIPTS = /<script[^>]*>[\s\S]*?<\/script>/g, PANEL = /<script data-settings-panel>([\s\S]*?)<\/script>/;
/** `win.__restart` (optional) is called before each writing: a test puts its random numbers back there. Returns how many times the page was written anew; the text of the last time is in `last`. */
export function runPage(win: any, html: string): { count: number; last: string } {
  const d = win.document, anew = { count: 0, last: '' }, bare = d.write.bind(d);
  const put = (text: string): void => { win.__restart?.(); bare(text.replace(SCRIPTS, '')); for (const m of text.matchAll(/<script(?![^>]*settings-panel)[^>]*>([\s\S]*?)<\/script>/g)) win.eval(m[1]!); };
  Object.defineProperty(d, 'readyState', { value: 'loading', configurable: true }); const block = PANEL.exec(html); if (!block) { put(html); return anew; }
  const at = block.index + block[0].length; let held = false; d.write = (text: string) => { if (text.startsWith('<plaintext id="dev-source"')) held = true; else { anew.count++; anew.last = text; put(text); } };
  bare(html.slice(0, block.index)); win.eval(block[1]!); if (!held) { d.write = bare; d.open(); put(html); return anew; }
  const text = d.createElement('div'); text.id = 'dev-source'; text.textContent = html.slice(at); d.body.appendChild(text);
  d.dispatchEvent(new win.Event('DOMContentLoaded')); return anew;
}
