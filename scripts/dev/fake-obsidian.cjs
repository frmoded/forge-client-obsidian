// 2026-12-29-1320e - a fake Obsidian API that writes down every registration a plugin makes. One function without outside names, so that it runs in Node (plugin-registrations.cjs) and, as text, in a real browser page (measure-slim-plugin-1320e.mjs).
// What it does not know is a stand-in that takes any call. o: { vault: what replaces or adds to its vault, enabled: ids of enabled plugins }. Returns { obsidian, app, log, manifest, load(name) } ; log: [[kind, name]].
module.exports = function fakeObsidian(win, o) {
  const doc = win.document, log = [];
  Object.assign(win.HTMLElement.prototype, {
    createEl(t, a) { const e = doc.createElement(t); if (typeof a === 'string') e.className = a; else { if (a && a.cls) e.className = [].concat(a.cls).join(' '); if (a && a.text) e.textContent = a.text; } this.appendChild(e); return e; }, createDiv(a) { return this.createEl('div', a); }, createSpan(a) { return this.createEl('span', a); },
    addClass(...c) { this.classList.add(...c); }, removeClass(...c) { this.classList.remove(...c); }, toggleClass(c, v) { this.classList.toggle(c, v); }, setText(t) { this.textContent = t; }, empty() { this.textContent = ''; }, setAttr(k, v) { this.setAttribute(k, v); },
  });
  const any = (name) => new Proxy(function () {}, { get(t, k) { if (k === Symbol.toPrimitive) return () => ''; if (k === 'then') return undefined; if (k === Symbol.iterator) return function* () {}; if (k === 'prototype') return t.prototype; if (k === 'length') return 0; return any(`${name}.${String(k)}`); }, apply() { return any(`${name}()`); }, construct() { return any(name); } });
  const put = (kind, name) => { log.push([kind, name === undefined ? null : name]); };
  class Plugin {
    constructor(app, manifest) { this.app = app; this.manifest = manifest; }
    register(cb) { put('cleanup'); (this.ends = this.ends || []).push(cb); } registerEvent(r) { put('event', r && r.name); } registerDomEvent(e, n) { put('dom event', n); } registerInterval() { put('interval'); return 0; }
    addCommand(c) { put('command', c.id); return c; } addRibbonIcon(i, t) { put('ribbon icon', t); return doc.createElement('div'); } addStatusBarItem() { put('status text'); return doc.createElement('div'); } addSettingTab() { put('settings tab'); }
    registerView(t) { put('view', t); } registerExtensions(e) { put('file extensions', String(e)); } registerEditorExtension() { put('editor extension'); } registerMarkdownPostProcessor() { put('post processor'); } registerMarkdownCodeBlockProcessor(l, f) { put('code block', l); this.blocks = { ...this.blocks, [l]: f }; }
    registerEditorSuggest() { put('editor suggest'); } registerObsidianProtocolHandler(a) { put('protocol handler', a); } registerHoverLinkSource() { put('hover source'); } registerBasesView(t) { put('bases view', t); } addChild(c) { return c; } async loadData() { return {}; } async saveData() {}
  }
  class Base { constructor(a) { this.app = (a && a.app) || app; this.leaf = a; this.contentEl = doc.createElement('div'); this.containerEl = doc.createElement('div'); } onload() {} }
  class TFile { constructor(p) { this.path = p; } }
  const on = (where) => (n) => ({ name: `${where} ${n}` }), nothing = async () => {};
  const adapter = { exists: async () => false, read: async () => { throw new Error('no file'); }, list: async () => ({ files: [], folders: [] }), write: nothing, mkdir: nothing, stat: async () => null, getBasePath: () => '/nowhere', basePath: '/nowhere' };
  const app = {
    workspace: { on: on('workspace'), onLayoutReady() {}, getLeavesOfType: () => [], iterateAllLeaves() {}, getActiveViewOfType: () => null, getActiveFile: () => null, containerEl: doc.body, updateOptions() {} },
    vault: { on: on('vault'), adapter, configDir: '.obsidian', getName: () => 'v', getAbstractFileByPath: () => null, getFiles: () => [], getMarkdownFiles: () => [], read: async () => '', ...(o && o.vault ? o.vault(TFile, adapter) : {}) },
    metadataCache: { on: on('metadataCache'), getFileCache: () => null, getFirstLinkpathDest: () => null }, plugins: { enabledPlugins: new Set((o && o.enabled) || []), plugins: {} }, commands: { commands: {}, executeCommandById() {} }, fileManager: {}, scope: { register() {} },
  };
  const known = { Plugin, TFile, TFolder: class {}, MarkdownView: class {}, Notice: class {}, Setting: class {}, Platform: { isMobile: false, isDesktop: true }, normalizePath: (p) => p, setIcon() {}, addIcon() {}, debounce: (f) => f };
  for (const n of ['ItemView', 'Modal', 'PluginSettingTab', 'Component', 'SuggestModal', 'FuzzySuggestModal', 'EditorSuggest', 'TextFileView', 'FileView', 'MarkdownRenderChild']) known[n] = Base;
  const obsidian = new Proxy(known, { get: (t, k) => (k in t ? t[k] : any(`obsidian.${String(k)}`)) });
  return { obsidian, app, log, any, manifest: { id: 'x', name: 'x', version: '0', minAppVersion: '1' } };
};
