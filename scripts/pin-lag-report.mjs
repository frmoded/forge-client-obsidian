#!/usr/bin/env node
// 2026-12-22-1230 - `node scripts/pin-lag-report.mjs <vault repo> <have> <want>`: what the vault repo has beyond the detached clone (commits have..want, their files, which the bundle carries). Exit 0 = none of the files is carried by the bundle (a note to print, the matrix goes on),
// 1 = at least one is (the list to print before the refusal), 2 = usage or git error. Used by scripts/drain-matrix.sh `pin_check`; the pure parts are in pin-lag-core.mjs.
import { spawnSync } from 'node:child_process';
import { classifyAhead, parseAheadLog, reportText } from './pin-lag-core.mjs';

const [repo, have, want] = process.argv.slice(2);
if (!repo || !have || !want) { console.error('usage: pin-lag-report.mjs <vault repo> <have> <want>'); process.exit(2); }
const r = spawnSync('git', ['-C', repo, 'log', '--no-renames', '--name-only', '--format=%x01%h%x09%s', `${have}..${want}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (r.status !== 0) { console.error(`pin-lag-report: git log ${have}..${want} failed in ${repo}: ${String(r.stderr).trim()}`); process.exit(2); }
const c = classifyAhead(parseAheadLog(r.stdout));
console.log(reportText(c, { have, want }));
process.exit(c.noneCarried ? 0 : 1);
