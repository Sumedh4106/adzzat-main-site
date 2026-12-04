/**
 * Skill-overlap match scoring used by the revamped Dashboard's
 * "Recommended for you" and the match rings. This is DERIVED from real
 * data — the overlap between the user's real `profile.skills` and a real
 * job's required skills — not mock data.
 */

/**
 * Job skill lists arrive in a few shapes depending on the endpoint:
 * `listPublicJobs` returns `requiredSkills: string[]`, while saved-job
 * rows store `skills` as a JSON-encoded string. Normalise both to a
 * lowercased string array.
 * @param {object} job
 * @returns {string[]}
 */
export function jobSkills(job) {
  if (!job) return [];
  const raw = job.requiredSkills ?? job.skills ?? [];
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      list = raw.split(',');
    }
  }
  if (!Array.isArray(list)) return [];
  return list.map((s) => String(s).trim().toLowerCase()).filter(Boolean);
}

/**
 * Percentage of a job's required skills the user has, plus the matched set.
 * @param {string[]} jobSkillList - the job's (normalised) required skills
 * @param {string[]} userSkills - the user's real profile skills
 * @returns {{ score: number, matched: string[] }}
 */
export function matchScore(jobSkillList, userSkills) {
  const skills = Array.isArray(jobSkillList) ? jobSkillList : [];
  if (!skills.length) return { score: 0, matched: [] };
  const have = new Set((userSkills || []).map((s) => String(s).trim().toLowerCase()));
  const matched = skills.filter((s) => have.has(s));
  return { score: Math.round((matched.length / skills.length) * 100), matched };
}

/**
 * Rank real public jobs by match against the user's skills and return the
 * top N. Jobs with no required skills (score 0) are kept last.
 * @param {object[]} jobs
 * @param {string[]} userSkills
 * @param {number} limit
 * @returns {Array<{ job: object, score: number, matched: string[] }>}
 */
export function recommendJobs(jobs, userSkills, limit = 3) {
  return (jobs || [])
    .map((job) => ({ job, ...matchScore(jobSkills(job), userSkills) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
