import { describe, it, expect } from 'vitest';
import { extractToc } from './toc';

describe('extractToc', () => {
  it('extracts h2 and h3 headings with ids', () => {
    const html = '<h2 id="intro">Intro</h2><p>x</p><h3 id="why">Why it matters</h3><h2 id="end">End</h2>';
    expect(extractToc(html)).toEqual([
      { id: 'intro', text: 'Intro', level: 2 },
      { id: 'why', text: 'Why it matters', level: 3 },
      { id: 'end', text: 'End', level: 2 },
    ]);
  });

  it('ignores headings without ids and h1/h4', () => {
    const html = '<h1 id="title">Title</h1><h2>No id</h2><h4 id="deep">Deep</h4><h2 id="ok">OK</h2>';
    expect(extractToc(html)).toEqual([{ id: 'ok', text: 'OK', level: 2 }]);
  });

  it('returns empty for empty input', () => {
    expect(extractToc('')).toEqual([]);
    expect(extractToc(null)).toEqual([]);
  });
});
