/**
 * Estimate reading time from a post's markdown source. Strips markup, code
 * fences, and link/image URLs so the word count reflects prose, not syntax.
 */

const WORDS_PER_MINUTE = 200;

/**
 * @param {string} markdown
 * @returns {{ words: number, minutes: number, text: string }}
 */
export function readingTime(markdown) {
  const cleaned = String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')          // fenced code blocks
    .replace(/`[^`]*`/g, ' ')                  // inline code
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1') // images/links -> keep visible text only
    .replace(/<[^>]+>/g, ' ')                  // raw HTML tags
    .replace(/[#>*_~`-]+/g, ' ')               // residual markdown punctuation
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned ? cleaned.split(' ').filter(Boolean).length : 0;
  const minutes = Math.ceil(words / WORDS_PER_MINUTE);
  return { words, minutes, text: `${minutes} min read` };
}
