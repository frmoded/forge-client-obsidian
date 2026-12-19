// 2026-12-18-1193 - the pure parts of scripts/dev/drain-run.mjs (the one wrapper a drain's long runs go through): the cap table, which exit means "start it again", and the two texts. No I/O except loadCaps.
import fs from 'node:fs';
import path from 'node:path';

export function loadCaps(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }

/** { minutes, normal, defaulted }: the cap for a command (its words), from the table. A key matches when it is a substring of the basename of a word that has no space and does not start with a dash. */
export function capMinutesFor(words, table) {
  const factor = table.factor ?? 2, floor = table.floorMinutes ?? 2, entries = Object.entries(table.normalMinutes ?? {});
  const names = (words ?? []).filter((w) => typeof w === 'string' && w && !/\s/.test(w) && !w.startsWith('-')).map((w) => path.basename(w));
  for (const [key, normal] of entries) {
    if (names.some((n) => n.includes(key))) return { minutes: Math.max(floor, Math.ceil(factor * normal)), normal, defaulted: false };
  }
  const normal = table.defaultNormalMinutes ?? 12;
  return { minutes: Math.max(floor, Math.ceil(factor * normal)), normal, defaulted: true };
}

/** Why a finished run is started again, or null. 75 = the heavy guard refused to start; 76 = it stopped the run; exit 1 with the matrix's battery sentence (scripts/dev/power-core.mjs) = the battery rule. Never a success, an ordinary failure or the cap's own 77. */
export function retryableReason(code, text = '') {
  if (code === 75) return 'refused by the memory guard';
  if (code === 76) return 'stopped by the memory guard';
  if (code === 1 && /the Mac is on battery below \d+ %/.test(text)) return 'refused by the battery rule';
  return null;
}

/** The line of a run's last output that says WHY it was refused or stopped (the guard prints three lines; the last one is advice), else the last line. */
export function reasonLine(tail) {
  const lines = String(tail ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
  return [...lines].reverse().find((l) => /memory pressure high|stopped by the memory guard|the Mac is on battery below|matrix start/.test(l)) ?? lines[lines.length - 1] ?? '';
}

const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);

export function retryLine({ n, why, last, waitedS, usedMin, budgetMin }) {
  return `drain-run: retry ${n}: ${why} (${oneLine(last)}); waited ${waitedS} s; ${usedMin} of ${budgetMin} minutes used`;
}

export function giveUpText({ tries, budgetMin, reasons }) {
  const last = reasons.slice(-2).map(oneLine).join(' | ');
  return `drain-run: gave up after ${budgetMin} minutes and ${tries} tries (${last}). Nothing else is wrong that this wrapper can see; ask the driver ONE question that says what was tried (for the battery rule: "plug the Mac in"). No limit was changed.`;
}

// ---- 2026-12-19-1207: the cap's clock also stands still while a run waits for the HEAVY LOCK (another session's run holds it) -------------------------------------------------------------------------------
/** The last lock event in a piece of guard output: 'wait' (`heavy-lock: waiting - ...`, printed ONCE per holder by scripts/dev/heavy-lock.mjs), 'over' (`heavy-lock: acquired after N s`, or `heavy-lock: gave up ...`), or null. Lines are read in order, so "waiting" then "acquired" in one chunk is 'over'. */
export function lockWaitEvent(text) {
  let ev = null;
  for (const line of String(text ?? '').split('\n')) {
    if (/^\s*heavy-lock: waiting\b/.test(line)) ev = 'wait';
    else if (/^\s*heavy-lock: (?:acquired after|gave up)\b/.test(line)) ev = 'over';
  }
  return ev;
}

/** The longest a run may spend waiting for the lock, in minutes, all its pauses and tries together: the silent-retry budget (--retry-min, 45 in a drain); 45 when the run has no retry budget. */
export function lockPauseBudgetMin(retryMin) { return retryMin > 0 ? retryMin : 45; }

/** The log line for one finished pause (seconds, one decimal at most). */
export function pauseLine(seconds) { return `drain-run: cap paused ${Number(Math.max(0, seconds).toFixed(1))} s: heavy lock`; }

/** The "not counted" part of the kill message: minutes of waiting for memory and for the heavy lock, each only when it reached 0.01 minutes; '' when neither did. Memory keeps its old wording. */
export function notCountedText({ memoryMin = 0, lockMin = 0 }) {
  const parts = [];
  if (memoryMin >= 0.01) parts.push(`${Number(memoryMin.toFixed(2))} minutes of waiting for memory`);
  if (lockMin >= 0.01) parts.push(`${Number(lockMin.toFixed(2))} minutes of waiting for the heavy lock`);
  return parts.length ? `; not counted: ${parts.join(' and ')}` : '';
}

/** The ONE paragraph when a lock wait outlasts its budget: what was seen (the holder line) and the single question for the driver. */
export function lockGiveUpText({ budgetMin, last }) {
  return `drain-run: gave up after ${budgetMin} minutes of waiting for the heavy lock (${oneLine(last)}). The run was stopped with its whole process group; nothing of it ran. Nothing else is wrong that this wrapper can see; ask the driver ONE question that says what was tried: who holds the heavy lock (the line above), and whether to wait longer (a bigger --retry-min) or to stop that holder.`;
}

/** The line of a run's output that names the lock holder (the last "heavy-lock: waiting" line), else ''. */
export function lockHolderLine(tail) {
  const lines = String(tail ?? '').split('\n').map((l) => l.trim()).filter((l) => /^heavy-lock: waiting\b/.test(l));
  return lines[lines.length - 1] ?? '';
}

