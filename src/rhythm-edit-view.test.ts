// Beat-as-data Phase 5 + 5b (drains 2026-10-05-2100, 2026-10-06-1200): wiring pins for rhythm-edit-view.ts. The view itself is Obsidian-coupled glue and, per
// this repo's convention (see html-embed-view.ts), is not unit-run — its decisions live in rhythm-edit-core.ts (tested). What CAN be
// pinned without an Obsidian instance is the safety-critical wiring: the sandbox, the message-source check, the atomic write, and
// that nothing else can write a note. These read the source, so a refactor that quietly weakens one of them fails the suite.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { RHYTHM_BOX_WIDGET_PATH } from './rhythm-edit-core.ts';
import { resolveVaultFile } from './test-support/vault-source.ts';

const read = (rel: string) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf-8');
const view = read('src/rhythm-edit-view.ts');
const embed = read('src/html-embed-view.ts');
const iframeCore = read('src/widget-iframe-core.ts');   // 2026-11-17-1000 (amended on purpose): the shared helper moved here, unchanged in what it grants; html-embed-view.ts re-exports it

const main = read('src/main.ts');
const code = (src: string) => src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');   // comments out, so a pin cannot be satisfied by prose
const switchSrc = code(read('src/rhythm-mode-switch.ts'));
const scoreSrc = code(read('src/rhythm-score-view.ts'));

test('sandbox: the shared iframe helper adds exactly allow-scripts — never allow-same-origin, nothing wider (drain 2026-10-14-0900 §6; pins the MECHANISM, widget-iframe-sandbox.test.ts pins the property)', () => {
  const adds = [...code(iframeCore).matchAll(/sandbox\.add\('([^']+)'\)/g)].map((m) => m[1]);
  assert.deepEqual(adds, ['allow-scripts']);
  assert.ok(!/sandbox\s*=|setAttribute\('sandbox'/.test(code(iframeCore)) && !/sandbox/.test(code(embed).replace(/createSandboxedWidgetIframe|SANDBOX/g, '')), 'no other way of setting the sandbox');
  assert.match(code(iframeCore), /setAttribute\('referrerpolicy', 'no-referrer'\)/);
});

test('sandbox: the Rhythm Box view hosts the widget through that helper and builds no iframe of its own', () => {
  assert.match(code(view), /createSandboxedWidgetIframe\(this\.contentEl, html, '100%'(?:, \{ label: [^}]*\})?\)/);
  assert.ok(!/createEl\('iframe'|createElement\('iframe'|<iframe/.test(code(view)));
  assert.ok(!/sandbox/.test(code(view).replace(/createSandboxedWidgetIframe/g, '')), 'the view never touches sandbox flags itself');
});

test('sandbox: the html-embed processor still uses the same helper (behaviour unchanged by the extraction)', () => {
  assert.match(code(embed), /createSandboxedWidgetIframe\(el, html, `\$\{parsed\.heightPx\}px`(?:, \{ label: [^}]*\})?\)/);
});

test('trust: only messages whose event.source is the view\'s own iframe are considered — checked BEFORE the payload is parsed', () => {
  const body = code(view);
  const source = body.indexOf('ev.source !== this.iframe.contentWindow');
  const parse = body.indexOf('parseWidgetMessage(ev.data)');
  assert.ok(source > 0 && parse > 0 && source < parse, 'source check precedes parseWidgetMessage');
  assert.match(body, /if \(!this\.iframe \|\| ev\.source !== this\.iframe\.contentWindow\) return;/);
});

test('trust: a malformed widget message is dropped with a warning and never reaches the write path', () => {
  const body = code(view);
  assert.match(body, /msg\.kind === 'malformed'[\s\S]*?console\.warn[\s\S]*?return;/);
  assert.match(body, /this\.pipeline\?\.submit\(msg\.data\)/);
  // 2026-11-19-0993 (deliberate): 2, not 1 - the second is the FALLBACK of a bar's list (`legacySave`): a bar the list cannot say is written by the autosave with the very payload the widget message carried; the autosave is still fed by the widget's messages only
  assert.equal([...body.matchAll(/\.submit\(/g)].length, 2, 'the pipeline has two producers: the widget message handler, and the list tab\'s fallback for a bar it cannot say (the same payload)');
  assert.equal([...body.matchAll(/this\.writeNote\(/g)].length, 1, 'writeNote is called from one place — the pipeline\'s write dep');
});

test('write: the note is changed only through ONE atomic vault.process, whose callback validates (session.apply) and aborts by throwing', () => {
  // pins the MECHANISM (the callback runs session.apply, passing keepBarProvenance so a bar that carries its provenance sections gets them kept current in the same write); if the design moves this SHOULD go red - reassess, don't just rewrite
  const body = code(view);
  assert.equal([...body.matchAll(/vault\.process\(/g)].length, 1);
  assert.match(body, /vault\.process\(file, \(current\) => \{\s*const result = session\.apply\(current, payload, keepBarProvenance\);\s*if \(result\.ok === false\) throw new RhythmSaveRefused\(result\.kind, result\.message\);/);
  for (const forbidden of ['vault.modify(', 'vault.create(', 'vault.append(', 'adapter.write(', 'adapter.append(', 'vault.delete(', 'vault.rename(', 'fileManager.processFrontMatter(']) {
    assert.ok(!body.includes(forbidden), `the view must not call ${forbidden}`);
  }
});

test('write: a successful write re-baselines the session (commit) and every failure rolls the expectation back', () => {
  const body = code(view);
  assert.match(body, /\}\);\s*session\.commit\(\);\s*return \{ ok: true \};/);
  assert.match(body, /catch \(e\) \{\s*session\.rollback\(\);/);
  assert.equal([...body.matchAll(/session\.rebaseline\(/g)].length, 1, 'the baseline moves only on a load (sendLoad) or our own successful write');
});

test('autosave: the pipeline is the 600 ms core with real timers injected; there is no Save path left in the view', () => {
  const body = code(view);
  assert.match(body, /createAutosavePipeline\(\{\s*setTimer: \(fn, ms\) => window\.setTimeout\(fn, ms\),\s*clearTimer: \(h\) => window\.clearTimeout\(h as number\),/);
  assert.ok(!/debounceMs/.test(body), 'the debounce interval is the core\'s default (600 ms), not overridden here');
  assert.ok(!/private async save\(|this\.save\(|this\.saving/.test(body));
});

test('flush: pending edits are written on view close, when the view moves off a note, when switching mode, on restore, and on plugin unload', () => {
  const body = code(view);
  // 2026-11-19-0993 (deliberate): onClose also takes away the tab's keydown listener (a bar's Cmd/Ctrl+Z), between the message listener and the flush
  assert.match(body, /async onClose\(\): Promise<void> \{\s*window\.removeEventListener\('message', this\.onMessage\);\s*this\.contentEl\.removeEventListener\('keydown', this\.onKey\);\s*await this\.flush\(\);\s*await super\.onClose\(\);/);
  assert.match(body, /async onUnloadFile\(file: TFile\): Promise<void> \{\s*await this\.flush\(\);\s*this\.pipeline\?\.dispose\(\);/);
  assert.match(body, /private async switchMode\(to: RhythmMode\): Promise<void> \{[\s\S]*?await this\.flush\(\);\s*await switchLeafToMode\(/);
  assert.match(body, /async holdForRestore\(\): Promise<void> \{\s*await this\.flush\(\);\s*this\.pipeline\?\.pause\(\);/);
  assert.match(body, /plugin\.register\(\(\) => \{\s*for \(const leaf of app\.workspace\.getLeavesOfType\(RHYTHM_EDIT_VIEW_TYPE\)\) \{\s*if \(leaf\.view instanceof RhythmEditView\) void leaf\.view\.flush\(\);/);
});

test('external changes: the view listens to vault modify for ITS note, classifies via the session, reloads or halts — never writes', () => {
  const body = code(view);
  assert.match(body, /this\.registerEvent\(this\.app\.vault\.on\('modify', \(f\) => \{\s*if \(this\.file && f\.path === this\.file\.path\) void this\.onNoteModified\(\);/);
  assert.match(body, /session\.classifyModify\(await this\.app\.vault\.read\(file\), pipeline\.busy\(\)\)/);
  assert.match(body, /if \(verdict === 'reload'\) await this\.sendLoad\(\);\s*else if \(verdict === 'conflict'\) pipeline\.halt\(EXTERNAL_CHANGE_MESSAGE\);/);
  assert.match(body, /private async reloadFromNote\(\): Promise<void> \{\s*this\.pipeline\?\.resume\(\);\s*await this\.sendLoad\(\);/);
});

test('messages to the widget are built only by the core\'s builders', () => {
  const body = code(view);
  const posts = [...body.matchAll(/postMessage\(([^,)]+)/g)].map((m) => m[1].trim());
  // 2026-11-19-0993 (deliberate): a second load site - the redraw of a bar's widget from the list's replay (`buildLoadMessage(d`) - and a second status site (a list write's "Saved" or its error), each built by the same core builder
  assert.deepEqual(posts.sort(), ['buildHighlightMessage(target', 'buildLoadMessage(d', 'buildLoadMessage(note.value.data', 'buildStatusMessage(s', 'buildStatusMessage(s'].sort());
});

test('a note that stops matching shows the refusal message with an "Open as JSON" button — the pane is never left stuck or silently closed', () => {
  const body = code(view);
  assert.match(body, /private showRefusal\(message: string\): void \{[\s\S]*?createEl\('button', \{ text: MODE_ACTIONS\.json\.title \}\)[\s\S]*?this\.switchMode\('json'\)/);
  assert.match(body, /if \(note\.ok === false\) return this\.showRefusal\(`Edit rhythm: \$\{note\.message\}`\);/);
  assert.match(body, /if \(note\.ok === false\) \{\s*this\.showRefusal\(`Edit rhythm: \$\{note\.message\}`\);/);
  assert.ok(!/this\.fail\(|detach\(\)/.test(body));
});

test('toggle: every mode switch changes the note\'s OWN leaf through ONE helper that never opens a tab', () => {
  assert.match(switchSrc, /await leaf\.setViewState\(\{ type: VIEW_TYPE_BY_MODE\[to\], active: true, state: \{ file: file\.path \} \}\);/);
  assert.ok(!/getLeaf\(/.test(switchSrc), 'no getLeaf anywhere in the mode switch');
  const body = code(view);
  assert.equal([...body.matchAll(/getLeaf\('tab'\)/g)].length, 1, 'a new tab opens in exactly one place: the command/menu fallback when no tab shows the note');
  const opener = /export async function openRhythmEditor[\s\S]*?\n\}\n/.exec(body)![0];
  assert.match(opener, /getLeavesOfType\('markdown'\)\.find\(\(l\) => l\.view instanceof MarkdownView && l\.view\.file\?\.path === file\.path\)/);
  assert.match(opener, /const leaf = own \?\? app\.workspace\.getLeaf\('tab'\);\s*await switchLeafToMode\(app, leaf, file, modeOfLeaf\(leaf\), 'beatbox', hooks\);/);
  // the three view files route their switches through it, and none calls setViewState for a MODE change itself
  assert.ok(!/setViewState\(\{ type: 'markdown'/.test(body));
  assert.ok(!/setViewState/.test(scoreSrc));
});

// drain 2026-10-22-2200, deliberate: the click handler first refuses a phrase in a score-first vault BY NAME (phrase-registration.test.ts drives it); the rest is what it was.
test('toggle: the mode buttons on the markdown view switch view.leaf (the note\'s own tab); the command passes the active markdown leaf', () => {
  const body = code(view);
  assert.match(body, /\[\.\.\.headerActionsFor\('json', edition\)\]\.reverse\(\)\.map\(\(a\) => addHeaderAction\(view, a\.icon, a\.title, \(\) => \{\s*const file = view\.file;\s*if \(file && wantsPhraseHeader\(messageDelivery\.hasBeenScoreFirst\(\), file\.path\)\) \{ loggedNotice\([^\n]*\); return; \}\s*if \(isCandidateFile\(app, file\)\) void switchLeafToMode\(app, view\.leaf, file, 'json', a\.mode, hooks\);/);
  assert.match(body, /void openRhythmEditor\(app, file, hooks, app\.workspace\.getActiveViewOfType\(MarkdownView\)\?\.leaf\)/);
});

test('header actions appear only for matching notes: added when the note is a candidate, removed when it is not, re-synced on every relevant event', () => {
  const body = code(view);
  // drain 2026-10-22-2100, deliberate: the candidate answer now goes through `rhythmHeaderApplies`, which is the candidate answer EXCEPT for a phrase note in a score-first vault (phrase-header-core.test.ts pins it).
  assert.match(body, /const want = rhythmHeaderApplies\(isCandidateFile\(app, view\.file\), messageDelivery\.hasBeenScoreFirst\(\), view\.file\?\.path\);\s*const have = headerActions\.get\(view\);\s*if \(want && !have\) \{/);
  assert.match(body, /\} else if \(!want && have\) \{\s*have\.forEach\(\(el\) => el\.remove\(\)\);\s*headerActions\.delete\(view\);/);
  for (const ev of ["'file-open'", "'active-leaf-change'", "'layout-change'"]) assert.ok(body.includes(`app.workspace.on(${ev}, syncHeaderActions)`), ev);
  assert.ok(body.includes("app.metadataCache.on('changed', syncHeaderActions)"));
});

test('toggle back: "Open as JSON" is a header action of the Beat Box view, comes from the mode table and returns the SAME leaf to markdown; no JSON editor of our own', () => {
  const body = code(view);
  assert.match(body, /for \(const a of \[\.\.\.headerActionsFor\('beatbox', musicEdition\.id\)\]\.reverse\(\)\) \{\s*addHeaderAction\(this, a\.icon, a\.title, \(\) => \{ void this\.switchMode\(a\.mode\); \}\);/);
  assert.ok(!/CodeMirror|EditorView|new Editor|createEl\('textarea'/.test(body), 'the view builds no editor of our own');
});

test('no per-file memory: nothing in the view persists a view preference', () => {
  const body = code(view);
  assert.ok(!/saveData|loadData|localStorage|sessionStorage/.test(body));
});

test('the mode switch refuses (with a Notice naming why) before any pane switches: read_only, wrong type, wrong body', () => {
  // 2026-11-23-1030 (deliberate): the check reads the text once and lets a MELODY bar through to its Beat Box tab (the Score and the list): `const text = ..., note = readRhythmNote(text); if (note.ok === false && !(to === 'beatbox' && listModel.melody.read(text) !== null)) {`; every other note is refused in the same words
  assert.match(switchSrc, /if \(to !== 'json'\) \{\s*const text = await app\.vault\.read\(file\), note = readRhythmNote\(text\);\s*if \(note\.ok === false && !\(to === 'beatbox' && listModel\.melody\.read\(text\) !== null\)\) \{[^\n]*\n\s*loggedNotice\(rhythmRefusalWords\(file\.path, to === 'score' \? 'Score' : 'Edit rhythm', note\.message\), 8000\);[^\n]*\n\s*return;/);       // 2026-11-19-0990 (deliberate): a phrase, an arrangement or a composition is told what it is (note-score-core.ts rhythmRefusalWords); a bar keeps `Score: <the gate's words>` byte for byte
});

test('registration: main.ts registers the view, command and menus once, via registerRhythmEdit, lending it the setting and two vault-level actions', () => {
  assert.match(main, /import \{ registerRhythmEdit, type RhythmEditHandle \} from '\.\/rhythm-edit-view\.ts';/);   // drain 2026-10-20-1700: it now also returns the Beat Box opener
  assert.equal([...code(main).matchAll(/registerRhythmEdit\(this, \{/g)].length, 1);
  assert.match(code(main), /isDefaultViewEnabled: \(\) => this\.settings\.openRhythmNotesInBeatBox,\s*createNewNote: \(\) => \{ void this\.createNewSnippet\(\); \},\s*toggleEdgesPanel: \(\) => \{ void this\.toggleEdgesView\(\); \},/);
  const body = code(view);
  assert.match(body, /id: 'edit-rhythm-in-rhythm-box'/);
  assert.match(body, /export const RHYTHM_EDIT_COMMAND_NAME = 'Edit rhythm in Rhythm Box';/);
  assert.match(body, /plugin\.registerView\(RHYTHM_EDIT_VIEW_TYPE/);
  assert.match(body, /app\.workspace\.on\('file-menu'/);
  assert.match(body, /app\.workspace\.on\('editor-menu'/);
});

test('availability: the command and both menu items are gated on isRhythmEditCandidate (type: data, content_type: json)', () => {
  const body = code(view);
  assert.match(body, /isRhythmEditCandidate\(app\.metadataCache\.getFileCache\(file\)\?\.frontmatter/);
  assert.match(body, /checkCallback: \(checking: boolean\) => \{\s*const file = app\.workspace\.getActiveFile\(\);\s*if \(!isCandidateFile\(app, file\)\) return false;/);
  assert.equal([...body.matchAll(/isCandidateFile\(/g)].length >= 6, true);   // definition + command + file-menu + editor-menu + header sync + header click
});

test('the widget path the view loads is where the music-theory vault keeps it', () => {
  assert.equal(RHYTHM_BOX_WIDGET_PATH, 'music_instruments/resources/html/rhythm_box.html');
  const found = resolveVaultFile('music-theory', RHYTHM_BOX_WIDGET_PATH);     // sibling or bundle; if both have it and differ this THROWS, naming both (vault-source.ts)
  assert.ok(found, 'rhythm_box.html exists at that path in the source vault or the bundled copy');
});


// ---- Phase 5c (drain 2026-10-07-0100) ------------------------------------------------------------------------------

const restoreSrc = code(read('src/restore-note-to-git.ts'));
const edgesSrc = code(read('src/edges-view.ts'));
const settingsSrc = code(read('src/settings.ts'));

test('FileView: the Beat Box is an EditableFileView (title, rename, "…" menu, breadcrumbs, getActiveFile) and never claims other notes\' extensions', () => {
  const body = code(view);
  assert.match(body, /export class RhythmEditView extends EditableFileView \{/);
  assert.ok(!/canAcceptExtension/.test(body), 'canAcceptExtension stays false: leaf.openFile(other note) must not be captured by the Beat Box');
  assert.match(body, /async onOpen\(\): Promise<void> \{\s*await super\.onOpen\(\);/);
  assert.match(body, /async onLoadFile\(file: TFile\): Promise<void> \{\s*await super\.onLoadFile\(file\);\s*await this\.mount\(file\);/);
  assert.ok(!/getDisplayText|getState\(\)/.test(body), 'title and state come from FileView');
});

test('FileView: a layout saved by Phase 5b ({filePath}) still opens — setState migrates it to {file}', () => {
  assert.match(code(view), /typeof legacy\.filePath === 'string' && typeof legacy\.file !== 'string'\s*\? \{ \.\.\.\(state as object\), file: legacy\.filePath \}/);
});

test('FileView: the file-menu item "Edit rhythm in Rhythm Box" is skipped inside a rhythm view\'s own "…" menu (Beat Box and Score)', () => {
  assert.match(code(view), /on\('file-menu', \(menu, file, _source, leaf\) => \{\s*const t = leaf\?\.view\?\.getViewType\?\.\(\);\s*if \(t === RHYTHM_EDIT_VIEW_TYPE \|\| t === RHYTHM_SCORE_VIEW_TYPE\) return;/);
});

test('default view: the swap is driven by the pure controller on file-open / active-leaf-change / layout-change / metadata changed / layout-ready', () => {
  const body = code(view);
  assert.match(body, /createDefaultViewController<WorkspaceLeaf>\(\{\s*settingOn: \(\) => base\.isDefaultViewEnabled\(\),/);
  for (const ev of ["'file-open'", "'active-leaf-change'", "'layout-change'"]) assert.ok(body.includes(`app.workspace.on(${ev}, evaluateAllLeaves)`), ev);
  assert.ok(body.includes("app.metadataCache.on('changed', evaluateAllLeaves)"));
  assert.ok(body.includes('app.workspace.onLayoutReady(evaluateAllLeaves)'));
  assert.match(body, /defaultView\.evaluate\(leaf\)\.catch\(/);
});

test('default view: the allow-list reads the leaf\'s ROOT — main area and sidebars only; everything else is "other"', () => {
  const body = code(view);
  assert.match(body, /if \(root === app\.workspace\.rootSplit\) return 'main';\s*if \(root === app\.workspace\.leftSplit \|\| root === app\.workspace\.rightSplit\) return 'sidebar';\s*return 'other';/);
  assert.match(body, /const isPlainMarkdownView = view instanceof MarkdownView;/);
});

test('default view: the swap happens in the SAME leaf (setViewState) to the target view type, and only the already-active leaf is re-activated', () => {
  const body = code(view);
  assert.match(body, /swapTo: async \(leaf, path, target: SwapTarget\) => \{[\s\S]*?await leaf\.setViewState\(\{ type: VIEW_TYPE_BY_MODE\[target\], active, state: \{ file: path \}, popstate: true \} as ViewState\);/);
  assert.match(body, /isSwapped: \(leaf, target: SwapTarget\) => leaf\.view\.getViewType\(\) === VIEW_TYPE_BY_MODE\[target\],/);
  assert.match(body, /const active = app\.workspace\.getActiveViewOfType\(MarkdownView\)\?\.leaf === leaf;/);
});

test('default view: the automatic swap stays out of navigation history (internal popstate flag); the explicit mode switch does not use it', () => {
  assert.equal([...code(view).matchAll(/popstate: true/g)].length, 1, 'only the automatic swap');
  assert.ok(!/popstate/.test(switchSrc));
});

test('default view: the mode switch marks the leaf BEFORE switching (so the events the switch fires see the mark), through the controller', () => {
  const mark = switchSrc.indexOf('hooks.setMark(leaf, file.path, t.mark);');
  const swap = switchSrc.indexOf('await leaf.setViewState(');
  assert.ok(mark > 0 && swap > mark);
  assert.match(code(view), /setMark: \(leaf: WorkspaceLeaf, path: string, mark: ModeMark \| null\) => defaultView\.setMark\(leaf, path, mark\),/);
});

test('setting: "Open rhythm data notes in Beat Box by default" exists, defaults ON, and is what the view consults', () => {
  assert.match(settingsSrc, /openRhythmNotesInBeatBox: boolean;/);
  assert.match(settingsSrc, /openRhythmNotesInBeatBox: true,/);
  assert.match(settingsSrc, /setName\('Open rhythm data notes in Beat Box by default'\)/);
  assert.match(settingsSrc, /this\.plugin\.settings\.openRhythmNotesInBeatBox = value;\s*await this\.plugin\.saveSettings\(\);/);
});

test('restore: the checkout runs INSIDE runRestoreWithHolds (single and all), after the markdown flush, and the Beat Box is held then released', () => {
  const single = /export async function restoreNoteToLastCommit[\s\S]*?\n\}\n/.exec(restoreSrc)![0];
  assert.ok(single.indexOf('flushOpenEditors(app)') < single.indexOf('runRestoreWithHolds('));
  assert.match(single, /runRestoreWithHolds\(collectRestoreParticipants\(\), \[decision\.path\],\s*\(\) => attemptCheckout\(\(\) => \{ git\(base, \['checkout', '--', decision\.path\]\); \}\)\)/);
  const all = /export async function restoreVaultToLastCommit[\s\S]*?\n\}\n/.exec(restoreSrc)![0];
  assert.match(all, /runRestoreWithHolds\(collectRestoreParticipants\(\), paths,\s*\(\) => attemptCheckout\(\(\) => \{ git\(base, \['checkout', '--', \.\.\.paths\]\); \}\)\)/);
  const body = code(view);
  assert.match(body, /registerRestoreParticipants\(\(\) => \{[\s\S]*?flush: \(\) => v\.flush\(\), hold: \(\) => v\.holdForRestore\(\), release: \(\) => v\.releaseAfterRestore\(\)/);
  assert.match(body, /async releaseAfterRestore\(\): Promise<void> \{\s*await this\.reloadFromNote\(\);/);
});

test('restore: pending Beat Box edits are flushed BEFORE git status (single and all), so an edit still in the debounce makes the note restorable', () => {
  const single = /export async function restoreNoteToLastCommit[\s\S]*?\n\}\n/.exec(restoreSrc)![0];
  assert.ok(single.indexOf('flushRestoreParticipants(collectRestoreParticipants(), [file.path])') > 0);
  assert.ok(single.indexOf('flushRestoreParticipants(') < single.indexOf("git(base, ['status'"));
  const all = /export async function restoreVaultToLastCommit[\s\S]*?\n\}\n/.exec(restoreSrc)![0];
  assert.ok(all.indexOf('flushRestoreParticipants(open, open.map((p) => p.path))') > 0);
  assert.ok(all.indexOf('flushRestoreParticipants(') < all.indexOf("git(base, ['status', '--short']"));
});

test('restore: the header action targets the Beat Box\'s own file explicitly, and the palette command still resolves the active file', () => {
  assert.match(code(view), /restoreNoteToLastCommit\(this\.app, this\.file\)/);
  assert.match(restoreSrc, /export async function restoreActiveNoteToLastCommit\(app: App\): Promise<void> \{\s*await restoreNoteToLastCommit\(app, app\.workspace\.getActiveFile\(\)\);/);
});

test('hammer: the Forge button is gated on forgeButtonShouldShow (action only); the edges toggle on its own predicate; the Beat Box never has a hammer', () => {
  const m = code(main);
  const sync = /syncButtons\(target\?: MarkdownView\) \{[\s\S]*?\n  \}\n/.exec(m)![0];
  assert.match(sync, /if \(edgesToggleShouldShow\(\{ type: typeof fm\?\.type === 'string' \? fm\.type : undefined \}\) && headerActionShown\('edges-toggle', messageDelivery\.hasBeenScoreFirst\(\)\)\) \{\s*const edgesBtn = addHeaderAction\(view, 'network'/);
  assert.match(sync, /if \(forgeButtonShouldShow\(\{ type: typeof fm\?\.type === 'string' \? fm\.type : undefined \}\)\) \{[\s\S]*?addHeaderAction\(view, 'hammer', 'Forge this note'/);
  assert.ok(!/hammer/.test(code(view)), 'no hammer in the Beat Box view');
});

test('edges panel: follows the Beat Box tab\'s note (a rhythm note is a note tab too)', () => {
  assert.match(edgesSrc, /activeFileView\?\.getViewType\(\) === RHYTHM_EDIT_VIEW_TYPE \? activeFileView\.file : null/);
  assert.match(edgesSrc, /\} else if \(activeBeatBoxFile\) \{\s*this\.currentFile = activeBeatBoxFile;/);
});
