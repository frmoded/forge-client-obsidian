// 2026-12-30-1331: the 13 pages that had no dark look have one: one block of rules at the end of <style> (scripts/dev/dark-style-1331.mjs); src/dark-look-1331.test.ts
// And two rules for words that were too faint in the dark: the counts on the circle pages (templates/circle/dark.css), the names on lit black keys of the chord explorer and the triad page.
// Older tests read the page as it was before: this is the exact inverse (the registry, page-undo-registry.ts).
const BLOCK = /  \/\* 2026-12-30-1331: the dark look \*\/\n  @media \(prefers-color-scheme: dark\) \{\n(?:    .*\n)+  \}\n/;
const WORDS = /^ +\.(?:seg text\.count|key\.black\.lit text) \{ fill: [^}]+\}   \/\* 1331: [^\n]*\n/gm;
/** The page with 1331 taken back, byte for byte (any other page comes back as it is). */
export function undo1331(html: string): string { return html.replace(BLOCK, '').replace(WORDS, ''); }
