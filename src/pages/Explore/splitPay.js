/**
 * splitPay parses a free-form salary string into a big "amount" line
 * and a small "per X" cadence subtext. Admin-typed strings vary
 * wildly — examples we've seen in prod:
 *
 *   "$23 - $30 / hour"          → "$23 - $30",          "per hour"
 *   "30,000 Rs – 50,000 Rs per month" → "30,000 Rs – 50,000 Rs", "per month"
 *   "$80,000 - $110,000"        → "$80,000 - $110,000", ""
 *   "Competitive"               → "Competitive",         ""
 *
 * Falls back to the full string in the amount slot when no cadence
 * is detectable — better than guessing "per hour" and lying when
 * the job actually pays monthly (the bug this fixes).
 *
 * @param {string} pay
 * @returns {{ amount: string, unit: string }}
 */
export function splitPay(pay) {
    if (!pay) return { amount: '', unit: '' };
    const str = String(pay).trim();
    // " / unit" — the mock-data format used by the seeded examples.
    const slash = str.match(/^(.+?)\s*\/\s*(hour|month|year|annum|week|day)s?\s*$/i);
    if (slash) {
        return { amount: slash[1].trim(), unit: `per ${slash[2].toLowerCase()}` };
    }
    // " per X" — admin-typed format. Anchor at end so "$20 per page"
    // doesn't get parsed (page isn't a valid cadence).
    const per = str.match(/^(.+?)\s+per\s+(hour|month|year|annum|week|day)s?\s*$/i);
    if (per) {
        return { amount: per[1].trim(), unit: `per ${per[2].toLowerCase()}` };
    }
    // No cadence we can confidently extract — show as-is, no subtext.
    return { amount: str, unit: '' };
}
