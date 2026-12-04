/**
 * Minimal YAML-frontmatter parser for blog .md/.mdx uploads. Deliberately
 * dependency-free (gray-matter pulls in Node's Buffer, which is awkward in the
 * browser) and scoped to the small subset blog posts actually use:
 *   - `key: value` scalars (strings, quoted strings, numbers, booleans)
 *   - inline arrays:  `tags: [a, b, c]`
 *   - block lists:    `tags:\n  - a\n  - b`
 *
 * Anything fancier is treated as a string — the editor form is still the
 * source of truth; frontmatter only prefills it.
 *
 * @param {string} raw - full file contents
 * @returns {{ data: Record<string, unknown>, content: string }}
 */
export function parseFrontmatter(raw) {
  if (typeof raw !== 'string') return { data: {}, content: '' };
  const text = raw.replace(/\r\n/g, '\n');

  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!match) return { data: {}, content: text };

  const [, fm, body] = match;
  const data = {};
  const lines = fm.split('\n');
  let pendingListKey = null;

  for (const line of lines) {
    if (line.trim() === '') continue;

    // Block-list item: "  - value" belonging to the previous key.
    const listItem = /^\s*-\s+(.*)$/.exec(line);
    if (listItem && pendingListKey) {
      data[pendingListKey].push(coerce(listItem[1]));
      continue;
    }

    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const key = kv[1];
    // Never let frontmatter keys touch the object prototype chain.
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const rawVal = kv[2].trim();

    if (rawVal === '') {
      // Likely a block list header: `tags:` then `- a` lines follow.
      data[key] = [];
      pendingListKey = key;
      continue;
    }

    pendingListKey = null;

    if (rawVal.startsWith('[') && rawVal.endsWith(']')) {
      data[key] = rawVal
        .slice(1, -1)
        .split(',')
        .map((s) => coerce(s.trim()))
        .filter((v) => v !== '');
      continue;
    }

    data[key] = coerce(rawVal);
  }

  return { data, content: body.trim() };
}

/** Unwrap quotes, coerce booleans/numbers, else return the string. */
function coerce(value) {
  const v = String(value).trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    return v.slice(1, -1);
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (v !== '' && !Number.isNaN(Number(v)) && /^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}
