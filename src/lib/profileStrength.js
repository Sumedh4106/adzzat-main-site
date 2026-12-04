/**
 * Profile-strength checklist derived from the real profile object. Mirrors the
 * completeness checks used by the dashboard's TaskCards, in one place so the
 * Dashboard strength panel and the Profile-page strength dial stay in sync.
 *
 * @param {object} profile
 * @returns {{ items: Array<{label: string, done: boolean}>, strength: number }}
 */
export function profileChecklist(profile) {
  const items = [
    { label: 'Basic info', done: Boolean(profile?.displayName) },
    { label: 'Add a headline', done: Boolean(profile?.designation) },
    { label: 'Add phone number', done: Boolean(profile?.phoneNumber) },
    { label: 'Connect LinkedIn', done: Boolean(profile?.linkedinUrl || profile?.noLinkedin) },
    { label: 'Add education', done: Boolean(profile?.educationList?.length) },
    { label: 'Add work experience', done: Boolean(profile?.experienceList?.length) },
    { label: 'Add 3+ skills', done: Boolean(profile?.skills?.length >= 3) },
    { label: 'Upload resume', done: Boolean(profile?.resumeUrl) },
  ];
  const strength = Math.round((items.filter((i) => i.done).length / items.length) * 100);
  return { items, strength };
}
