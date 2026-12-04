/**
 * Build Schema.org JobPosting JSON-LD from an Adzzat job object.
 *
 * Why this matters: a well-formed JobPosting block is the entry ticket
 * to Google's "Jobs" rich result (the dedicated card stack at the top
 * of relevant SERPs). Required fields per Google's spec:
 *   - title, description, datePosted, hiringOrganization, jobLocation
 *     (or applicantLocationRequirements for fully remote)
 * Recommended:
 *   - employmentType, validThrough, baseSalary, directApply
 *
 * The schema is best-effort: we drop fields when we don't have clean
 * data rather than emit nulls or guess (Google rejects malformed
 * postings outright).
 *
 * Spec: https://schema.org/JobPosting
 *       https://developers.google.com/search/docs/appearance/structured-data/job-posting
 */

import { absoluteUrl, SITE } from './seo';

// Map our internal jobType strings → Schema.org employmentType enum.
// Anything we don't recognise is dropped, never coerced — Google rejects
// invalid enum values for the whole posting.
const EMPLOYMENT_TYPE_MAP = {
  'full-time': 'FULL_TIME',
  'fulltime': 'FULL_TIME',
  'full time': 'FULL_TIME',
  'part-time': 'PART_TIME',
  'parttime': 'PART_TIME',
  'part time': 'PART_TIME',
  'contract': 'CONTRACTOR',
  'contractor': 'CONTRACTOR',
  'freelance': 'CONTRACTOR',
  'internship': 'INTERN',
  'intern': 'INTERN',
  'temporary': 'TEMPORARY',
  'volunteer': 'VOLUNTEER',
  'per-diem': 'PER_DIEM',
};

function normalizeEmploymentType(jobType) {
  if (!jobType) return undefined;
  return EMPLOYMENT_TYPE_MAP[String(jobType).trim().toLowerCase()];
}

// Strip HTML tags + collapse whitespace for the description field.
// Google specifically requests an HTML-formatted description, BUT we
// also publish the same data in <meta name="description"> where HTML is
// invalid. We keep raw HTML for the schema and let consumers strip when
// they need plain text.
function asHtmlDescription(raw) {
  if (!raw) return '';
  // Already HTML? (markdown-ish content stays as-is — Google accepts it)
  return String(raw).trim();
}

// Posted dates: BE returns ISO strings like "2026-04-30T12:00:00Z".
// Schema.org accepts ISO 8601, so we just validate and pass through.
function isoOrNull(value) {
  if (!value) return null;
  const t = Date.parse(value);
  if (Number.isNaN(t)) return null;
  return new Date(t).toISOString();
}

// Heuristic remote detection — Adzzat curates remote roles; the
// `location` string usually contains "Remote" or a city. We treat any
// "remote"-flavored location as a worldwide-eligible posting (no
// jobLocation, applicantLocationRequirements set instead).
function isRemoteLocation(location) {
  if (!location) return true; // default to remote for AI talent platform
  return /remote|anywhere|worldwide/i.test(String(location));
}

/**
 * @param {object} job - shape returned by GET /api/v1/public/jobs/:id
 * @returns {object|null} JobPosting JSON-LD, or null when required data is missing
 */
export function buildJobPostingSchema(job) {
  if (!job || !job.id || !job.title) return null;

  const company = job.companyRef?.name || job.company || SITE.name;
  const companyLogo = job.companyRef?.logoUrl || job.logoUrl;
  const datePosted = isoOrNull(job.createdAt) || isoOrNull(job.updatedAt);
  if (!datePosted) return null; // Google rejects without datePosted

  // Default validity window: 30 days from posted. Real expirations should
  // come from the BE; this fallback keeps the posting from being flagged
  // as "expired forever" by crawlers when no expiry is set.
  const validThrough = isoOrNull(job.expiresAt) || (() => {
    const d = new Date(datePosted);
    d.setDate(d.getDate() + 30);
    return d.toISOString();
  })();

  const employmentType = normalizeEmploymentType(job.jobType);
  const remote = isRemoteLocation(job.location);
  const description = asHtmlDescription(job.description) || `${job.title} at ${company}.`;
  const directUrl = absoluteUrl(`/jobs/${job.id}`);

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'JobPosting',
    title: job.title,
    description,
    datePosted,
    validThrough,
    url: directUrl,
    hiringOrganization: {
      '@type': 'Organization',
      name: company,
      ...(companyLogo ? { logo: companyLogo } : {}),
      ...(job.companyRef?.website ? { sameAs: job.companyRef.website } : {}),
    },
    // directApply=true tells Google the user can apply on Adzzat without
    // bouncing off-platform — improves Google Jobs ranking.
    directApply: Boolean(job.isInternal),
    identifier: {
      '@type': 'PropertyValue',
      name: company,
      value: String(job.id),
    },
  };

  if (employmentType) schema.employmentType = employmentType;

  if (remote) {
    schema.jobLocationType = 'TELECOMMUTE';
    // Adzzat is global; if the BE later marks country eligibility we
    // can narrow this to specific ISO codes.
    schema.applicantLocationRequirements = {
      '@type': 'Country',
      name: 'Worldwide',
    };
  } else if (job.location) {
    // Best-effort jobLocation when we have a non-remote string. We don't
    // try to parse "City, State, Country" — the BE doesn't guarantee
    // structure, and Google prefers a partial address over a wrong one.
    schema.jobLocation = {
      '@type': 'Place',
      address: {
        '@type': 'PostalAddress',
        addressLocality: job.location,
      },
    };
  }

  // baseSalary is optional but powers the salary chip in Google Jobs.
  // We only emit it when the BE has structured min/max — the freeform
  // salaryRange string ("$100k-$150k", "Competitive", "$50/hr") is too
  // ambiguous to reliably parse, and a wrong number is worse than none.
  if (job.salaryMin && job.salaryMax && job.salaryCurrency) {
    schema.baseSalary = {
      '@type': 'MonetaryAmount',
      currency: job.salaryCurrency,
      value: {
        '@type': 'QuantitativeValue',
        minValue: job.salaryMin,
        maxValue: job.salaryMax,
        unitText: job.salaryUnit || 'YEAR',
      },
    };
  }

  return schema;
}

/**
 * Build a BreadcrumbList for /jobs/:id pages — drives the "Adzzat ›
 * Explore › {Job title}" breadcrumb in Google SERPs.
 *
 * @param {object} job
 * @returns {object}
 */
export function buildJobBreadcrumbSchema(job) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
      { '@type': 'ListItem', position: 2, name: 'Explore', item: absoluteUrl('/explore') },
      { '@type': 'ListItem', position: 3, name: job.title, item: absoluteUrl(`/jobs/${job.id}`) },
    ],
  };
}
