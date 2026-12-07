// 2026-12-07-1120 part 2: the REAL widget texts (the three circle_exercise widgets CCQA toggled) on the plugin's own follower + watch, in real Chrome, to find a SECOND requester of each rebuilt frame's new blob URL.
// Page side: the plugin's trace, a PerformanceObserver on 'resource' entries (what the extra trace in Obsidian would use), capture-phase window `error` and `securitypolicyviolation` listeners. The measure script adds the DevTools side (Network, Page, Log).
import { createSandboxedWidgetIframe, startWidgetThemeFollow } from '@client/widget-iframe-core.ts';

const w = window as any;
w.__trace = [] as string[]; w.__res = [] as string[]; w.__err = [] as string[];
const t0 = performance.now(); const at = () => Math.round(performance.now() - t0);
const trace = (l: string) => { w.__trace.push(`${at()} ${l}`); };
try { new PerformanceObserver((list) => { for (const e of list.getEntries()) w.__res.push(`${at()} resource ${(e as PerformanceResourceTiming).initiatorType} ${e.name.slice(0, 70)} dur=${Math.round(e.duration)} start=${Math.round(e.startTime)}`); }).observe({ type: 'resource', buffered: true }); } catch (e) { w.__err.push(`PerformanceObserver: ${e}`); }
window.addEventListener('error', (e) => { w.__err.push(`${at()} error ${(e.target as any)?.tagName ?? 'window'} ${String((e.target as any)?.src ?? e.message).slice(0, 80)}`); }, true);
window.addEventListener('securitypolicyviolation', (e) => { w.__err.push(`${at()} csp ${e.blockedURI} ${e.violatedDirective}`); }, true);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const loaded = (f: HTMLIFrameElement) => new Promise<void>((r) => f.addEventListener('load', () => r(), { once: true }));

w.__run = async (widgets: Array<{ name: string; html: string }>, opts: { lazy?: boolean; separateTasks?: boolean }) => {
  document.body.className = 'theme-light';
  const regs: Array<() => void> = [];
  const f = startWidgetThemeFollow({ register: (cb) => { regs.push(cb); } }, { trace });
  const host = document.getElementById('host') as HTMLElement;
  const frames: HTMLIFrameElement[] = [];
  for (const wd of widgets) {
    const box = document.createElement('div'); box.style.minHeight = '320px'; host.appendChild(box);
    const a = createSandboxedWidgetIframe(box, wd.html, '300px', { label: wd.name, trace, appDark: false });
    if (opts.lazy === false) a.iframe.removeAttribute('loading');
    f.add(a.iframe, wd.html, a.blobUrl, wd.name); frames.push(a.iframe);
    if (opts.separateTasks) await loaded(a.iframe);
  }
  await sleep(1500);
  w.__mark = at(); trace('=== TOGGLE light to dark ===');
  document.body.className = 'theme-dark';
  await sleep(2500);
  for (const cb of regs) cb();
  return { toggledAt: w.__mark };
};
