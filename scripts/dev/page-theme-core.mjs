// 2026-12-19-1208: which theme does a gadget's page show? By its background when that is opaque; by its text colour when the page is transparent (the circle exercise gadgets let the
// column show through: rgba(0, 0, 0, 0) read as black made a "dark page" pass by accident and failed every light one). null = cannot be told (a mid grey, no colour, garbage): a measure must
// report that as a failure with the numbers, never guess.
const parse = (c) => {
  if (typeof c !== 'string') return null;
  if (c.trim() === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  const m = c.match(/-?\d+(\.\d+)?/g)?.map(Number);
  if (!m || m.length < 3 || !c.trim().startsWith('rgb')) return null;
  return { r: m[0], g: m[1], b: m[2], a: m.length >= 4 ? m[3] : 1 };
};
const lum = (p) => (0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b) / 255;
export function pageTheme(c) {
  const bg = parse(c?.bg), fg = parse(c?.fg);
  if (bg && bg.a >= 0.5) { const l = lum(bg); return l < 0.2 ? 'dark' : l > 0.8 ? 'light' : null; }
  if (fg) { const l = lum(fg); return l > 0.65 ? 'dark' : l < 0.35 ? 'light' : null; }
  return null;
}
