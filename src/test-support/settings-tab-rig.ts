// 2026-12-03-1093: the REAL settings tab (src/settings.ts's ForgeSettingTab.display) bundled for node with a stand-in `obsidian` whose `Setting` records each row (its name, whether it is a heading, its controls), so a test
// reads the rows the person sees, in order, in either edition (lean: scripts/build-main.mjs redirects list-model-selected.ts to list-model.lean.ts; music: the committed full one). Nothing else of Obsidian runs.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
export interface Row { name: string | null; heading: boolean; controls: string[] }

function obsidianNames(): string[] {
  const names = new Set<string>();
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) {
    if (!f.endsWith('.ts')) continue;
    for (const m of fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').matchAll(/import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+'obsidian'/g))
      for (const n of m[1].split(',')) { const t = n.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]; if (/^[A-Za-z_]\w*$/.test(t)) names.add(t); }
  }
  return [...names].sort();
}
const RECORDING = `
export class Setting { constructor() { this.rec = { name: null, heading: false, controls: [] }; globalThis.__settingRows.push(this.rec); }
  setName(n) { this.rec.name = n; return this; } setDesc() { return this; } setHeading() { this.rec.heading = true; return this; }
  addText(cb) { const t = { inputEl: {}, setPlaceholder() { return t; }, setValue() { return t; }, onChange() { return t; } }; cb(t); this.rec.controls.push('text'); return this; }
  addToggle(cb) { const t = { setValue() { return t; }, onChange() { return t; } }; cb(t); this.rec.controls.push('toggle'); return this; }
  addDropdown(cb) { const t = { addOption() { return t; }, setValue() { return t; }, onChange() { return t; } }; cb(t); this.rec.controls.push('dropdown'); return this; }
  addButton(cb) { const t = { setButtonText() { return t; }, onClick() { return t; }, setCta() { return t; } }; cb(t); this.rec.controls.push('button'); return this; } }
export class PluginSettingTab { constructor(app, plugin) { this.app = app; this.plugin = plugin; this.containerEl = { empty() {} }; } }
`;

/** The rows `display()` draws for these settings, in order. */
export async function settingsRows(edition: 'lean' | 'music', settings: Record<string, unknown>): Promise<Row[]> {
  const require = createRequire(path.join(ROOT, 'package.json'));
  const { build } = require('esbuild');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-tab-'));
  const shim = path.join(tmp, 'obsidian-shim.js');
  fs.writeFileSync(shim, RECORDING + obsidianNames().filter((n) => n !== 'Setting' && n !== 'PluginSettingTab').map((n) => (/^[A-Z]/.test(n) ? `export class ${n} {}` : `export const ${n} = () => undefined;`)).join('\n'));
  const out = await build({
    entryPoints: [path.join(ROOT, 'src/settings.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
    plugins: edition === 'lean' ? [{ name: 'lean-list-model', setup: (b: any) => { b.onResolve({ filter: /(^|\/)list-model-selected(\.ts)?$/ }, () => ({ path: path.join(ROOT, 'src/list-model.lean.ts') })); } }] : [],
    alias: { obsidian: shim }, nodePaths: [path.join(ROOT, 'node_modules')], define: { 'process.env.NODE_ENV': '"production"' },
  });
  const file = path.join(tmp, 'settings.mjs'); fs.writeFileSync(file, out.outputFiles[0].text);
  const mod = await import(file);
  (globalThis as any).__settingRows = [];
  const app = { vault: { getName: () => 'v', adapter: {} }, workspace: {} };
  const tab = new mod.ForgeSettingTab(app, { settings: { ...mod.DEFAULT_SETTINGS, ...settings }, saveSettings: async () => {}, app });
  tab.display();
  const rows = (globalThis as any).__settingRows as Row[]; fs.rmSync(tmp, { recursive: true, force: true });
  return rows;
}
export async function defaultSettings(): Promise<Record<string, unknown>> {
  const require = createRequire(path.join(ROOT, 'package.json')); const { build } = require('esbuild');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'settings-defaults-')); const shim = path.join(tmp, 'obsidian-shim.js');
  fs.writeFileSync(shim, RECORDING + obsidianNames().filter((n) => n !== 'Setting' && n !== 'PluginSettingTab').map((n) => (/^[A-Z]/.test(n) ? `export class ${n} {}` : `export const ${n} = () => undefined;`)).join('\n'));
  const out = await build({ entryPoints: [path.join(ROOT, 'src/settings.ts')], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error', alias: { obsidian: shim }, nodePaths: [path.join(ROOT, 'node_modules')] });
  const file = path.join(tmp, 'settings.mjs'); fs.writeFileSync(file, out.outputFiles[0].text);
  const mod = await import(file); fs.rmSync(tmp, { recursive: true, force: true });
  return { ...mod.DEFAULT_SETTINGS };
}
