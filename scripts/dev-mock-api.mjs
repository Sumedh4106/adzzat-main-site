// Dev-only mock for the public jobs API and the signed-in profile page.
//
// Lets the front end render real-looking job lists without the backend
// running on :8080. Enabled only by `npm run dev:mock` (`vite --mode mock`,
// which works the same on Windows, macOS and Linux; MOCK_API=1 also still
// works), and only on the dev server (`apply: 'serve'`), so production
// builds never include it. Every other /api request still goes through the
// normal proxy. Sample Community (forum) data lives in dev-mock-forum.mjs,
// sample Journal (blog) posts in dev-mock-blog.mjs.

import { forumMockResponse } from './dev-mock-forum.mjs';
import { blogMockResponse } from './dev-mock-blog.mjs';

const SAMPLE_JOBS = [
  {
    title: 'Audio Evals: Voice Recording Experts',
    company: 'Adzzat',
    location: 'Remote, India',
    jobType: 'Contract',
    salaryRange: '$11/hour',
    requiredSkills: ['voice recording', 'english', 'audio'],
  },
  {
    title: 'Senior Terminal Systems & Infrastructure Expert',
    company: 'Adzzat',
    location: 'Remote, India',
    jobType: 'Contract',
    salaryRange: '$45–60 USD per hour',
    requiredSkills: ['linux', 'bash', 'infrastructure', 'python'],
  },
  {
    title: 'Voice Talent – Partnerships',
    company: 'Adzzat',
    location: 'Remote, India',
    jobType: 'Freelance',
    salaryRange: '$60–150 per finished audio hour',
    requiredSkills: ['voice acting', 'narration', 'languages'],
  },
  {
    title: 'Side by Side Quality Evaluator – English',
    company: 'Adzzat',
    location: 'Remote, India',
    jobType: 'Part-time',
    salaryRange: 'USD 3.00–6.00 per hour',
    requiredSkills: ['english', 'evaluation', 'writing'],
  },
  {
    title: 'Side by Side Factuality Evaluator – English',
    company: 'Adzzat',
    location: 'Remote, India',
    jobType: 'Part-time',
    salaryRange: 'USD 3.00–6.00 per hour',
    requiredSkills: ['english', 'research', 'fact checking'],
  },
  {
    title: 'Talent Assessment Specialist',
    company: 'SuperAnnotate',
    location: 'Bangladesh',
    jobType: 'Contract',
    salaryRange: 'Up to $4/hour',
    requiredSkills: ['recruiting', 'assessment', 'communication'],
  },
  {
    title: 'Python Code Reviewer for LLM Training',
    company: 'Adzzat',
    location: 'Remote',
    jobType: 'Contract',
    salaryRange: '$40–55/hour',
    requiredSkills: ['python', 'code review', 'testing'],
  },
  {
    title: 'Mathematics Reasoning Expert (PhD)',
    company: 'Adzzat',
    location: 'Remote',
    jobType: 'Contract',
    salaryRange: '$60–90/hour',
    requiredSkills: ['mathematics', 'proofs', 'research'],
  },
  {
    title: 'Hindi–English Translation Evaluator',
    company: 'Adzzat',
    location: 'Remote, India',
    jobType: 'Part-time',
    salaryRange: '$8–12/hour',
    requiredSkills: ['hindi', 'english', 'translation'],
  },
  {
    title: 'Medical Domain Expert – Clinical QA',
    company: 'Adzzat',
    location: 'Remote',
    jobType: 'Contract',
    salaryRange: '$70–110/hour',
    requiredSkills: ['medicine', 'clinical', 'evaluation'],
  },
  {
    title: 'Physics Problem Writer',
    company: 'Adzzat',
    location: 'Remote',
    jobType: 'Contract',
    salaryRange: '$35–50/hour',
    requiredSkills: ['physics', 'mathematics', 'writing'],
  },
  {
    title: 'Generalist AI Trainer',
    company: 'Adzzat',
    location: 'Remote',
    jobType: 'Freelance',
    salaryRange: '$15–25/hour',
    requiredSkills: ['writing', 'research', 'communication'],
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

const JOBS = SAMPLE_JOBS.map((job, i) => ({
  id: `mock-${i + 1}`,
  ...job,
  companyRef: { name: job.company, logoUrl: job.company === 'Adzzat' ? '/adzzat-logo.png' : undefined },
  isInternal: false,
  createdAt: new Date(Date.now() - i * DAY_MS).toISOString(),
  description:
    `## About the role\n\nThis is sample data from the local dev mock (scripts/dev-mock-api.mjs). ` +
    `You will work on ${job.title.toLowerCase()} projects that help train and evaluate frontier AI models.\n\n` +
    `## What you'll do\n\n- Review and score model outputs\n- Write clear, high-quality examples\n- Flag issues and edge cases\n\n` +
    `## Requirements\n\n- Strong skills in ${job.requiredSkills.join(', ')}\n- Reliable internet and a quiet place to work`,
}));

// Sample signed-in user data for the profile page. Fully filled by
// default; load a page with `?mock=empty` (read from the Referer) to get a
// brand-new, empty profile instead.
const SAMPLE_PROFILE = {
  displayName: 'Test Candidate',
  designation: 'ML Engineer · LLM evaluation',
  phoneNumber: '+91 9800000000',
  linkedinUrl: 'https://www.linkedin.com/in/example',
  githubUrl: 'https://github.com/example',
  skills: ['Python', 'PyTorch', 'Prompt engineering', 'Data annotation', 'SQL', 'Technical writing'],
  languages: [
    { name: 'English', proficiency: 'Fluent' },
    { name: 'Hindi', proficiency: 'Native' },
  ],
  experienceList: [
    {
      role: 'Machine Learning Engineer',
      name: 'Example Labs',
      startDate: '2023-06',
      endDate: '',
      description: 'Built evaluation pipelines for instruction-tuned models and ran human preference studies.',
    },
    {
      role: 'Data Analyst Intern',
      name: 'Sample Analytics',
      startDate: '2022-01',
      endDate: '2022-12',
      description: 'Cleaned and labelled datasets for a retail forecasting model.',
    },
  ],
  educationList: [
    { degree: 'B.Tech', major: 'Computer Science', college: 'Example Institute of Technology', startDate: '2019', graduationDate: '2023', cgpa: '8.6' },
  ],
  certifications: [],
  projects: [
    { name: 'Eval harness', description: 'Open-source toolkit for pairwise LLM comparisons.', url: 'https://github.com/example/eval-harness', skills: ['Python', 'FastAPI'] },
  ],
  publications: [],
  location: { city: 'Pune', state: 'Maharashtra', country: 'India', timezone: 'Asia/Kolkata' },
  preferences: { jobTypes: ['Contract', 'Part-time'], remotePref: 'Remote', minSalary: 25, currency: 'USD', hoursPerWeek: 20 },
  resumeUrl: 'mock://resume.pdf',
  // Lets sign-in go straight to the dashboard instead of onboarding.
  onboardingStatus: { isComplete: true },
};

// Local test account for signing in to the mock (dev server only — these
// credentials mean nothing to the real backend). Use them in the site's
// Log in pop-up with "Remember me" ticked to stay signed in.
export const MOCK_LOGIN = { email: 'test@adzzat.local', password: 'adzzat-local-test' };
const MOCK_TOKEN = 'dev-mock-token';
const SESSION_SECONDS = 365 * 24 * 60 * 60; // a year, so the local session never lapses in practice
const sessionExpiry = () => Math.floor(Date.now() / 1000) + SESSION_SECONDS;

const readJsonBody = (req) =>
  new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });

const EMPTY_PROFILE = { displayName: '', skills: [], languages: [], experienceList: [], educationList: [] };

const SAMPLE_AVAILABILITY = {
  profile: { hoursPerWeek: 20, timezone: 'Asia/Kolkata', startAvailability: 'Immediately' },
  updatedAt: new Date().toISOString(),
};

const daysAgo = (n) => new Date(Date.now() - n * DAY_MS).toISOString();

const SAMPLE_APPLICATIONS = [
  { id: 'app-1', jobId: 'mock-2', jobTitle: 'Senior Terminal Systems & Infrastructure Expert', company: 'Adzzat', logoUrl: '/adzzat-logo.png', status: 'interview', appliedAt: daysAgo(6) },
  { id: 'app-2', jobId: 'mock-7', jobTitle: 'Python Code Reviewer for LLM Training', company: 'Adzzat', logoUrl: '/adzzat-logo.png', status: 'under_review', appliedAt: daysAgo(3) },
  { id: 'app-3', jobId: 'mock-6', jobTitle: 'Talent Assessment Specialist', company: 'SuperAnnotate', status: 'applied', appliedAt: daysAgo(1) },
  { id: 'app-4', jobId: 'mock-11', jobTitle: 'Physics Problem Writer', company: 'Adzzat', logoUrl: '/adzzat-logo.png', status: 'rejected', appliedAt: daysAgo(21) },
];

const SAVED_JOB_IDS = ['mock-8', 'mock-10'];

const SAMPLE_REFERRAL_STATS = { confirmCount: 3, pendingCount: 1 };

const wantsEmpty = (req) => /[?&]mock=empty\b/.test(req.headers.referer || '');

const sendJson = (res, status, body) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

export default function devMockApi() {
  return {
    name: 'adzzat-dev-mock-api',
    apply: 'serve',
    configureServer(server) {
      if (server.config.mode !== 'mock' && process.env.MOCK_API !== '1') return;
      server.config.logger.info('  ➜  Mock API: serving sample jobs and profile data');

      server.middlewares.use(async (req, res, next) => {
        // Email + password sign-in for the local test account.
        if (req.method === 'POST' && req.url?.startsWith('/api/v1/auth/login')) {
          const { email, password } = await readJsonBody(req);
          if (String(email || '').trim().toLowerCase() === MOCK_LOGIN.email && password === MOCK_LOGIN.password) {
            return sendJson(res, 200, { token: MOCK_TOKEN, expires_at: sessionExpiry() });
          }
          // 400, not 401: the app's global 401 handler would log out and
          // reload the page instead of showing this message in the pop-up.
          return sendJson(res, 400, { error: `Invalid email or password. (Mock mode: use the test account in scripts/dev-mock-api.mjs.)` });
        }
        // Token refresh keeps a remembered session alive indefinitely.
        if (req.method === 'POST' && req.url?.startsWith('/api/v1/auth/refresh')) {
          return sendJson(res, 200, { token: MOCK_TOKEN, expires_at: sessionExpiry() });
        }
        // Journal: sample blog posts (read-only).
        if (req.method === 'GET' && req.url?.startsWith('/api/v1/blogs')) {
          const { pathname, searchParams } = new URL(req.url, 'http://localhost');
          const hit = blogMockResponse(pathname, searchParams);
          if (hit) return sendJson(res, hit.status, hit.body);
          return next();
        }
        // Community: sample categories, tags, threads and replies (read-only).
        if (req.method === 'GET' && req.url?.startsWith('/api/v1/forum/')) {
          const { pathname, searchParams } = new URL(req.url, 'http://localhost');
          const hit = forumMockResponse(pathname, searchParams);
          if (hit) return sendJson(res, hit.status, hit.body);
          return next();
        }
        if (req.method === 'GET' && req.url?.startsWith('/api/v1/user/')) {
          const { pathname } = new URL(req.url, 'http://localhost');
          const empty = wantsEmpty(req);
          if (pathname === '/api/v1/user/profile') return sendJson(res, 200, empty ? EMPTY_PROFILE : SAMPLE_PROFILE);
          if (pathname === '/api/v1/user/availability') return sendJson(res, 200, empty ? { profile: null, updatedAt: null } : SAMPLE_AVAILABILITY);
          if (pathname === '/api/v1/user/work-auth') return sendJson(res, 200, { profile: null, updatedAt: null });
          if (pathname === '/api/v1/user/applications') return sendJson(res, 200, empty ? [] : SAMPLE_APPLICATIONS);
          if (pathname === '/api/v1/user/saved-jobs/ids') return sendJson(res, 200, empty ? [] : SAVED_JOB_IDS);
          if (pathname === '/api/v1/user/saved-jobs') return sendJson(res, 200, empty ? [] : JOBS.filter((j) => SAVED_JOB_IDS.includes(j.id)));
          if (pathname === '/api/v1/user/referrals') return sendJson(res, 200, empty ? { confirmCount: 0 } : SAMPLE_REFERRAL_STATS);
          return next();
        }
        if (req.method !== 'GET' || !req.url?.startsWith('/api/v1/public/jobs')) return next();
        const url = new URL(req.url, 'http://localhost');

        const detail = url.pathname.match(/^\/api\/v1\/public\/jobs\/([^/]+)$/);
        if (detail) {
          const job = JOBS.find((j) => j.id === decodeURIComponent(detail[1]));
          return job ? sendJson(res, 200, job) : sendJson(res, 404, { error: 'Job not found' });
        }

        if (url.pathname !== '/api/v1/public/jobs') return next();
        const q = (url.searchParams.get('q') || '').toLowerCase();
        const limit = Number(url.searchParams.get('limit')) || 20;
        const offset = Number(url.searchParams.get('offset')) || 0;
        const matches = q
          ? JOBS.filter((j) => `${j.title} ${j.company} ${j.requiredSkills.join(' ')}`.toLowerCase().includes(q))
          : JOBS;
        return sendJson(res, 200, { jobs: matches.slice(offset, offset + limit), total: matches.length });
      });
    },
  };
}
