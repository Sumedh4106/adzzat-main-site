export const SKILLS_OPTIONS = [
    'Python', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'Java', 'C++', 'C#', 'Go', 'Rust', 'SQL',
    'Data Analysis', 'Machine Learning', 'AI/ML', 'DevOps', 'AWS', 'Cloud Computing', 'Docker', 'Kubernetes',
    'Product Management', 'Project Management', 'UI/UX Design', 'Graphic Design', 'Digital Marketing',
    'Content Writing', 'Technical Writing', 'Communication', 'Leadership', 'Problem Solving', 'Other'
];

const LINKEDIN_URL_REGEX = /^https?:\/\/(www\.)?linkedin\.com\/in\/[\w.-]+\/?(\?.*)?$/i;
const GITHUB_URL_REGEX = /^https?:\/\/(www\.)?github\.com\/[\w.-]+\/?(\?.*)?$/i;

export function isValidLinkedInUrl(url) {
    const t = (url || '').trim();
    return t === '' || LINKEDIN_URL_REGEX.test(t);
}

export function isValidGithubUrl(url) {
    const t = (url || '').trim();
    return t === '' || GITHUB_URL_REGEX.test(t);
}

export function parsePhoneForDisplay(full) {
    if (!full || !String(full).trim()) return { countryCode: '+91', number: '' };
    const s = String(full).trim().replace(/\s/g, '');
    const plusMatch = s.match(/^(\+\d{1,4})(\d{10})$/);
    if (plusMatch) return { countryCode: plusMatch[1], number: plusMatch[2] };
    const digits = s.replace(/\D/g, '');
    if (digits.length >= 10) return { countryCode: '+91', number: digits.slice(-10) };
    return { countryCode: '+91', number: digits };
}

export function buildFullPhoneFromForm(form, fallbackPhone = '') {
    if (!form?.phoneNumber) return fallbackPhone || '';
    const digitsOnly = String(form.phoneNumber).replace(/\D/g, '');
    if (digitsOnly.length !== 10) return fallbackPhone || '';
    const cc = (form.phoneCountryCode?.trim().startsWith('+') ? form.phoneCountryCode.trim() : '+' + (String(form.phoneCountryCode || '').replace(/\D/g, '') || '91'));
    return cc + digitsOnly;
}

export const INDIAN_DEGREES = [
    'B.Tech', 'B.E.', 'B.Sc', 'B.A.', 'B.Com', 'BBA', 'BCA', 'MBBS', 'BDS', 'B.Arch',
    'M.Tech', 'M.E.', 'M.Sc', 'M.A.', 'M.Com', 'MBA', 'MCA', 'MD', 'MDS', 'M.Arch',
    'Ph.D', 'Diploma', 'Other'
];

export function validateEducationCgpa(val) {
    if (val == null || String(val).trim() === '') return 'CGPA is required.';
    const s = String(val).trim();
    if (!/^\d+(\.\d+)?$/.test(s)) return 'CGPA must be numbers or a decimal (e.g. 8.5).';
    const n = parseFloat(s);
    if (Number.isNaN(n) || n < 0 || n > 10) return 'CGPA must be between 0 and 10.';
    return '';
}

export function normalizeEducationForApi(list) {
    return (list || []).map((e) => ({ ...e, graduationDate: e.currentlyStudying ? 'Present' : e.graduationDate }));
}

export function normalizeExperienceForApi(list) {
    return (list || []).map((e) => ({ ...e, endDate: e.currentlyWorking ? 'Present' : e.endDate }));
}

export function linkedinUrlFromForm(editForm, profile) {
    if (editForm.noLinkedin) return '';
    if (editForm.linkedinUrl != null && String(editForm.linkedinUrl).trim() !== '') {
        return String(editForm.linkedinUrl).trim();
    }
    return profile?.linkedinUrl ?? '';
}

export function buildDashboardProfileUpdatePayload(editForm, profile, { educationList, experienceList, skills }) {
    return {
        educationList,
        experienceList,
        skills: skills ?? profile?.skills ?? [],
        designation: profile?.designation || '',
        referredBy: '',
        phoneNumber: buildFullPhoneFromForm(editForm, profile?.phoneNumber ?? ''),
        linkedinUrl: linkedinUrlFromForm(editForm, profile),
        noLinkedin: !!editForm.noLinkedin,
        githubUrl: profile?.githubUrl ?? '',
        displayName: profile?.displayName ?? ''
    };
}
