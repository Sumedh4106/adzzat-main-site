import { describe, it, expect } from 'vitest';
import { readingTime } from './readingTime';

describe('readingTime', () => {
  it('returns 0 for empty/whitespace input', () => {
    expect(readingTime('')).toEqual({ words: 0, minutes: 0, text: '0 min read' });
    expect(readingTime('   \n  ')).toEqual({ words: 0, minutes: 0, text: '0 min read' });
  });

  it('counts words and rounds up at ~200 wpm', () => {
    expect(readingTime('word '.repeat(200)).minutes).toBe(1);
    expect(readingTime('word '.repeat(201)).minutes).toBe(2);
    expect(readingTime('word '.repeat(450)).minutes).toBe(3);
  });

  it('ignores markdown syntax, code fences, and link/image URLs in the count', () => {
    const md = [
      '# Heading here',
      '',
      'Some **bold** and _italic_ and `inline` text.',
      '',
      '```js',
      'const x = 1; // this code should not inflate the count a lot',
      'function reallyLongIdentifierNameThatIsOneToken() {}',
      '```',
      '',
      '![alt text](https://example.com/very/long/image/url.png)',
      '[a link](https://example.com/some/path)',
    ].join('\n');
    const r = readingTime(md);
    // "Heading here Some bold and italic and inline text a link" ≈ 11-13 words,
    // well under one minute and not dominated by the URL/code.
    expect(r.words).toBeGreaterThan(5);
    expect(r.words).toBeLessThan(40);
    expect(r.minutes).toBe(1);
    expect(r.text).toBe('1 min read');
  });
});
