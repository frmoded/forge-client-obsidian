// Pure helpers for reading the body of a hand-authored data snippet.
//
// Mirrors forge.core.executor.extract_body so the plugin can render the
// payload locally without a /compute round-trip. Backend remains the
// source of truth at compute time; this is a read-only preview path.

import { extractPythonSection, extractRecipeSection } from './v2-note-core.ts';

const BODY_HEADING = /^#{1,6}\s+body\s*$/i;

export function extractDataBody(fileContent: string): string {
  return stripCodeFence(payloadOf(stripFrontmatter(fileContent)).trim());
}

/** What stands under `# Body`, or all of it. */
function payloadOf(body: string): string {
  const lines = body.split('\n');
  const headingIdx = lines.findIndex(l => BODY_HEADING.test(l.trim()));
  return headingIdx >= 0 ? lines.slice(headingIdx + 1).join('\n') : body;
}

function stripFrontmatter(content: string): string {
  if (!content.startsWith('---')) return content;
  // Closing fence is a line that's exactly `---`. Find the first such line
  // after the opening one (which is at offset 0).
  const re = /\n---[ \t]*(\r?\n|$)/;
  const m = re.exec(content);
  if (!m || m.index === undefined) return content;
  const after = m.index + m[0].length;
  return content.slice(after);
}

function stripCodeFence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed.startsWith('```')) return trimmed;
  const lines = trimmed.split('\n');
  let end = lines.length;
  if (end > 1 && lines[end - 1].trim() === '```') end -= 1;
  return lines.slice(1, end).join('\n');
}

const HEADING = /^#{1,6}[ \t]+\S/;
const parses = (text: string): boolean => { try { JSON.parse(text); return true; } catch { return false; } };

/** Is the body of this note JSON a person wrote down, to preview (right or broken)? 2026-12-30-1336-1: a note WITH a Recipe or a Python section is a recipe that gives data (a phrase, an arrangement, a kit, a notebook cell). 2026-12-31-1345: nor is a
 *  note of headings (`# Cache` over its block, a heading alone, words under one); only `# Body` names the body. JSON that is broken under a heading still counts: its red line stays. */
export function isPlainDataBody(fileContent: string): boolean {
  const body = stripFrontmatter(fileContent);
  if (extractRecipeSection(body) !== null || extractPythonSection(body) !== null) return false;
  const blocks: string[] = [], loose: string[] = []; let block: string[] | null = null, other = false, headed = false;
  for (const line of payloadOf(body).split('\n')) {
    const fence = /^\s*```\s*(\w*)/.exec(line);
    if (fence) { if (block) { if (!other) blocks.push(block.join('\n')); block = null; } else { block = []; other = !/^(json)?$/i.test(fence[1]!); } continue; }          // a block of another language is no JSON
    if (block) block.push(line); else if (HEADING.test(line)) headed = true; else loose.push(line);
  }
  if (!headed) return true;
  if (block && !other) return true;                              // a block that never ends
  const rest = loose.join('\n').trim();
  return blocks.some((b) => !parses(b)) || (/^[[{]/.test(rest) && !parses(rest));
}
