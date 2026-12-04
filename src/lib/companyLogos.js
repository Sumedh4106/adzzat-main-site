/**
 * Bundled company-logo fallbacks, keyed by a normalised company name.
 * Mirrors the map the Explore page uses so surfaces that render saved /
 * recommended jobs (whose API rows often lack a `logoUrl`) can still show
 * a real brand mark instead of an initials tile.
 *
 * Add a logo by dropping the asset in src/assets and mapping its
 * normalised company name here.
 */
import afterQueryLogo from '../assets/afterquery-logo.png';
import micro1Logo from '../assets/micro1-logo.svg';

const COMPANY_LOGOS = {
  afterquery: afterQueryLogo,
  micro1: micro1Logo,
};

function normalizeCompanyKey(companyName) {
  return String(companyName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * @param {string} companyName
 * @returns {string|null} bundled logo URL or null when none is mapped
 */
export function getCompanyLogo(companyName) {
  return COMPANY_LOGOS[normalizeCompanyKey(companyName)] ?? null;
}
