// 2026-12-24-1268: the plugin's own widget code (widget-iframe-core.ts) in a real page, for measure-score-show-1268.mjs: a frame made with a hash, and the same frame after the app's theme changed. The widget posts what it reads.
import { createSandboxedWidgetIframe, createWidgetThemeFollower } from '@client/widget-iframe-core.ts';

const w = window as any; let dark = false; w.__said = [] as unknown[];
window.addEventListener('message', (e) => { if (e.data?.probe1268) w.__said.push({ ...e.data, sandboxed: e.origin === 'null' }); });
const follower = createWidgetThemeFollower({ isDark: () => dark, trace: () => {} });
w.__mount = (html: string, hash: string | undefined, px: number) => { const r = createSandboxedWidgetIframe(document.getElementById('host')!, html, `${px}px`, { appDark: dark, hash, trace: () => {} }); follower.add(r.iframe, html, r.blobUrl, 'score_show.html', false, hash); return r.iframe.src.replace(/^blob:[^#]*/, 'blob'); };
w.__theme = (d: boolean) => { dark = d; return follower.refresh(); };
