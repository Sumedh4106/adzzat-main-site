// The site's gradients, as used on the Landing and Eshller's List pages, so
// the blog sits in the same periwinkle → teal world as the rest of Adzzat.

/** Hero wash: periwinkle fading to a hint of teal. */
export const HERO_BG =
  'linear-gradient(180deg, rgba(129,156,224,0.50) 0%, rgba(129,156,224,0.30) 55%, rgba(15,148,135,0.20) 100%)';

/** Row hover: a soft sweep of the hero gradient from the left. */
export const ROW_FILL =
  'linear-gradient(90deg, rgba(129,156,224,0.20) 0%, rgba(129,156,224,0.10) 45%, rgba(15,148,135,0.10) 80%, rgba(15,148,135,0) 100%)';

/** Accent rule (progress bar, underline, quote bar): periwinkle → teal. */
export const RAIL_FILL = 'linear-gradient(90deg, #819CE0 0%, #0F9487 100%)';

/** Closing heading: navy → teal text. */
export const CTA_TEXT_BG = 'linear-gradient(180deg, #3B4F80 0%, #0F9487 100%)';

/** Page container, the same as the other public pages. */
export const WRAP = 'mx-auto w-full max-w-6xl px-6 lg:px-8';
