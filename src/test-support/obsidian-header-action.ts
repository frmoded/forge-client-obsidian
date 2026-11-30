// 2026-11-30-1067zzz - test support: what Obsidian itself does for a button in the top right corner of a view (`view.addAction(icon, title, callback)`), read from the installed app, version 1.12.7:
//   createEl('button', 'clickable-icon view-action'); actionsEl.prepend(it); setIcon(it, icon); setTooltip(it, title) -> the attribute `aria-label` (bottom placement writes no data-tooltip-position); click -> callback.
// From the same app: the tooltip is drawn when the pointer is over any `[aria-label]` element, and the rounded hover background is the `.clickable-icon:hover` rule. So a button that keeps both has the app's own hover.
// The ONE stand-in for this host call (operating card §12): a double that hands back a bare element would hide a plugin that strips the name.
export function obsidianAddAction(doc: Document, actionsEl: Element, icon: string, title: string, callback: (evt: unknown) => void): HTMLElement {
  const el = doc.createElement('button');
  el.className = 'clickable-icon view-action';
  el.setAttribute('data-icon', icon);
  el.setAttribute('aria-label', title);
  el.addEventListener('click', (e) => callback(e));
  actionsEl.prepend(el);
  return el;
}
