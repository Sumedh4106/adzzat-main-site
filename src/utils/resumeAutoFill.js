import { isValidLinkedInUrl, isValidGithubUrl, parsePhoneForDisplay } from "./profileForm";

/**
 * Normalizes a URL by adding https:// if missing.
 * Also tries to pick a better URL from portfolio keys if the primary is truncated.
 */
function normalizeUrl(url) {
  if (!url || typeof url !== "string") return "";
  let u = url.trim();
  if (!u) return "";
  if (!/^https?:\/\//i.test(u)) {
    u = "https://" + u;
  }
  return u;
}

/**
 * Finds the best URL for a given type from the parsed URLs map.
 * Scans all keys for matching URLs and picks the longest (most complete) one.
 */
function findBestUrl(urls, type) {
  if (!urls || typeof urls !== "object") return "";
  const domainPattern = type === "linkedin" ? /linkedin\.com\/in\// : /github\.com\//;

  let best = "";
  for (const val of Object.values(urls)) {
    const normalized = normalizeUrl(val);
    if (domainPattern.test(normalized) && normalized.length > best.length) {
      best = normalized;
    }
  }

  return best;
}

/**
 * Maps parsed resume data into onboarding form fields.
 * Only fills fields that are currently empty — never overwrites user input.
 * Returns a new object (immutable).
 */
export function mapParsedToOnboarding(parsed, onboarding) {
  if (!parsed || typeof parsed !== "object") return { ...onboarding };

  const result = { ...onboarding };

  // Name splitting
  const name = (parsed.name || "").trim();
  if (name) {
    const parts = name.split(/\s+/);
    if (!result.firstName) {
      result.firstName = parts[0];
    }
    if (!result.lastName && parts.length > 1) {
      result.lastName = parts.slice(1).join(" ");
    }
  }

  // Phone parsing
  const phone = (parsed.phone || "").trim();
  if (phone && !result.phoneNumber) {
    const phoneParsed = parsePhoneForDisplay(phone);
    result.phoneCountryCode = phoneParsed.countryCode;
    result.phoneNumber = phoneParsed.number;
  }

  // LinkedIn URL (skip if noLinkedin is checked)
  const linkedin = findBestUrl(parsed.urls, "linkedin");
  if (linkedin && !result.linkedinUrl && !result.noLinkedin) {
    if (isValidLinkedInUrl(linkedin)) {
      result.linkedinUrl = linkedin;
    }
  }

  // GitHub URL
  const github = findBestUrl(parsed.urls, "github");
  if (github && !result.githubUrl) {
    if (isValidGithubUrl(github)) {
      result.githubUrl = github;
    }
  }

  return result;
}

/**
 * Maps parsed resume data into work authorization form fields.
 * Currently a placeholder — location extraction may be added later.
 */
export function mapParsedToWorkAuth(parsed, workAuth) {
  if (!parsed || typeof parsed !== "object") return { ...workAuth };
  return { ...workAuth };
}

/**
 * Returns a Set of field names that would be auto-filled from parsed data
 * given the current onboarding state.
 */
export function getAutoFilledFields(parsed, onboarding) {
  const fields = new Set();
  if (!parsed || typeof parsed !== "object") return fields;

  const name = (parsed.name || "").trim();
  if (name) {
    const parts = name.split(/\s+/);
    if (!onboarding.firstName) {
      fields.add("firstName");
    }
    if (parts.length > 1 && !onboarding.lastName) {
      fields.add("lastName");
    }
  }

  const phone = (parsed.phone || "").trim();
  if (phone && !onboarding.phoneNumber) {
    fields.add("phoneNumber");
  }

  const linkedin = findBestUrl(parsed.urls, "linkedin");
  if (linkedin && !onboarding.linkedinUrl && !onboarding.noLinkedin) {
    if (isValidLinkedInUrl(linkedin)) {
      fields.add("linkedinUrl");
    }
  }

  const github = findBestUrl(parsed.urls, "github");
  if (github && !onboarding.githubUrl) {
    if (isValidGithubUrl(github)) {
      fields.add("githubUrl");
    }
  }

  return fields;
}
