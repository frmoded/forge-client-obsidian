#!/usr/bin/env node
// 2026-12-23-1250 - Copy as note, the whole proof: 650 boards (every key, every seat, bars of 1, 2 and 4 beats mixed), each one's note written by the SHIPPED page, its Recipe read by the real parser and run by the real engine: the Score must hold the board's chords, lengths and drum hits. Then the control: the same notes with one drum hit taken out of the board's plan must all differ.
//   node scripts/dev/prove-board-notes-1250.mjs [--vault ~/projects/music-theory] [--engine assets/engine] [--python ../forge/.venv/bin/python]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pureOf } from '../../src/test-support/interval-ear-core-checks.ts';
import { boardNotes } from '../../src/test-support/board-notes-1250.ts';

const ROOT = path.resolve(import.meta.dirname, '../..'), arg = (name, dflt) => { const i = process.argv.indexOf(name); return path.resolve(ROOT, (i > 0 ? process.argv[i + 1] : dflt).replace(/^~/, os.homedir())); };
const page = fs.readFileSync(path.join(arg('--vault', '~/projects/music-theory'), 'circle_of_fifths/resources/html/circle_to_score.html'), 'utf8'), notes = boardNotes(pureOf(/<script>([\s\S]*?)<\/script>/.exec(page)[1]));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'board-notes-')), file = path.join(dir, 'notes.json');
const run = (list) => { fs.writeFileSync(file, JSON.stringify(list)); const r = spawnSync(arg('--python', '../forge/.venv/bin/python'), [path.join(ROOT, 'src/test-support/board-note-engine.py'), arg('--engine', 'assets/engine'), file], { encoding: 'utf8' }); if (r.status !== 0) throw new Error(r.stderr); return JSON.parse(r.stdout); };
const real = run(notes), control = run(notes.map((n) => ({ ...n, plan: n.plan.slice(1) }))); fs.rmSync(dir, { recursive: true });
console.log(`notes ${real.notes}, equal ${real.equal}, different ${real.notes - real.equal}; control (a hit missing from the board): equal ${control.equal} of ${control.notes}`); if (real.different.length) console.log(JSON.stringify(real.different));
process.exit(real.notes === 650 && real.equal === 650 && control.equal === 0 ? 0 : 1);
