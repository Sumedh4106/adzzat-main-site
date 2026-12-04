// Sample Community (forum) data for the local dev mock (`npm run dev:mock`).
// Read-only: categories, tags, the thread feed (Hot / New / Top) and thread
// pages with replies. Posting, voting and replying still need the real
// backend. Authors and threads are made up for local previews only.

const HOUR = 60 * 60 * 1000;
const ago = (hours) => new Date(Date.now() - hours * HOUR).toISOString();

const CATEGORIES = [
  { id: 1, slug: 'careers', name: 'Careers & interviews', description: 'Breaking into AI training work, interviews, assessments and growing your career.' },
  { id: 2, slug: 'technical', name: 'Technical help', description: 'Code, evals, RLHF, annotation tooling and anything technical.' },
  { id: 3, slug: 'companies', name: 'Company talk', description: 'Experiences working with data labs and AI training platforms.' },
  { id: 4, slug: 'compensation', name: 'Compensation', description: 'Rates, payment schedules and how to negotiate.' },
  { id: 5, slug: 'general', name: 'General', description: 'Everything else: introductions, wins and community news.' },
];

const p = (...paras) => paras.map((t) => `<p>${t}</p>`).join('');

const THREADS = [
  {
    id: 101, slug: 'welcome-to-the-adzzat-community', categorySlug: 'general', isPinned: true,
    title: 'Welcome to the Adzzat community: start here',
    authorDisplay: 'Adzzat Team', hours: 240, votes: 48, views: 1320, tags: ['announcements', 'start-here'],
    body: p('Welcome! This is the place to talk shop with other AI trainers, domain experts and researchers.', 'Introduce yourself below, read the posting tips in the sidebar, and keep it kind and useful.'),
    posts: [
      { author: 'Meera K.', hours: 230, votes: 12, body: p('Hi all! Medical doctor doing clinical QA evals part-time. Glad this exists.') },
      { author: 'Daniel R.', hours: 200, votes: 7, body: p('Physics PhD student here, mostly writing STEM problems. Looking forward to learning from everyone.') },
    ],
  },
  {
    id: 102, slug: 'how-do-you-prepare-for-rlhf-assessments', categorySlug: 'careers', isQuestion: true,
    title: 'How do you prepare for RLHF writing assessments?',
    authorDisplay: 'Aarav P.', hours: 5, votes: 23, views: 412, tags: ['rlhf', 'assessments', 'interviews'],
    body: p('I have a writing assessment for a preference-ranking project next week. What actually gets evaluated: speed, rubric adherence, or the quality of the justification?'),
    posts: [
      { author: 'Sara L.', hours: 4, votes: 19, accepted: true, body: p('Rubric adherence first, by a lot. Reviewers check that your justification cites the specific rubric points, not just "Response A is better".', 'Practise writing 3–4 sentence justifications that name the exact failure (factual error, missed instruction, unsafe content).') },
      { author: 'Anonymous', hours: 3, votes: 6, body: p('Also: read the full guidelines twice. Most rejections I have seen came from missing one edge-case rule.') },
      { author: 'Aarav P.', hours: 2, votes: 2, body: p('This is really helpful, thank you both.') },
    ],
  },
  {
    id: 103, slug: 'python-code-review-tasks-what-does-good-look-like', categorySlug: 'technical', isQuestion: true,
    title: 'Python code-review tasks: what does a "good" review look like?',
    authorDisplay: 'Lucas M.', hours: 20, votes: 17, views: 268, tags: ['python', 'code-review', 'evals'],
    body: p('New to code-review projects for LLM training. Should I be rewriting the model\'s code or just pointing out issues? How much detail is expected per task?'),
    posts: [
      { author: 'Hannah W.', hours: 18, votes: 11, accepted: true, body: p('Point out issues with a minimal fix, not a full rewrite, unless the task asks for a reference solution. Always run the code: a review that says "looks correct" and misses a failing edge case gets flagged fast.') },
    ],
  },
  {
    id: 104, slug: 'typical-hourly-rates-for-domain-experts', categorySlug: 'compensation',
    title: 'What hourly rates are domain experts seeing in 2026?',
    authorDisplay: 'Anonymous', hours: 30, votes: 31, views: 905, tags: ['rates', 'domain-experts'],
    body: p('Trying to get a sense of the market. I\'m a lawyer and have seen anything from $45 to $120 an hour for legal-reasoning projects. What are others seeing in their fields?'),
    posts: [
      { author: 'Anonymous', hours: 28, votes: 14, body: p('Medicine: $70–110 for clinical QA, depending on specialty and whether you hold a current licence.') },
      { author: 'Ravi T.', hours: 26, votes: 9, body: p('Maths PhD: $60–90 for proof-writing and grading. Olympiad-style problem writing sometimes pays per problem instead.') },
      { author: 'Anonymous', hours: 25, votes: 4, body: p('Finance (CFA): around $65–95. Rates jumped once I had a few months of high quality scores.') },
    ],
  },
  {
    id: 105, slug: 'building-your-first-rl-environment', categorySlug: 'technical',
    title: 'Notes from building my first RL environment for a coding agent',
    authorDisplay: 'Nadia F.', hours: 2, votes: 9, views: 97, tags: ['rl-environments', 'agents', 'reward-design'],
    body: p('Sharing what I learned: keep the task specs tiny, make the reward deterministic, and log every episode. My first reward function was gamed within an hour because tests only checked the output format.'),
    posts: [
      { author: 'Omar B.', hours: 1, votes: 3, body: p('The "reward gamed within an hour" part is so real. Did you end up adding hidden tests?') },
    ],
  },
  {
    id: 106, slug: 'payment-schedules-weekly-vs-monthly', categorySlug: 'compensation', isQuestion: true,
    title: 'Weekly vs monthly payouts: which platforms pay fastest?',
    authorDisplay: 'Chloe D.', hours: 50, votes: 12, views: 344, tags: ['payments', 'freelance'],
    body: p('Freelancing across a couple of platforms and cash flow is getting tricky. How long does your first payout usually take after starting a project?'),
    posts: [
      { author: 'Anonymous', hours: 47, votes: 5, body: p('Most of mine are weekly after the first full week, but the very first payout took about 10 days because of tax-form verification.') },
    ],
  },
  {
    id: 107, slug: 'onboarding-experience-with-data-labs', categorySlug: 'companies',
    title: 'Onboarding experiences with data labs: what surprised you?',
    authorDisplay: 'Jonas K.', hours: 80, votes: 15, views: 521, tags: ['onboarding', 'data-labs'],
    body: p('For those who\'ve worked with several labs: how long did onboarding take, and was the training material any good? Trying to set expectations for friends who are just starting.'),
    posts: [
      { author: 'Priya S.', hours: 75, votes: 8, body: p('Onboarding varied from a 20-minute video to a paid two-day course. The paid courses were worth it: much clearer guidelines and fewer rejections later.') },
      { author: 'Anonymous', hours: 70, votes: 3, body: p('Biggest surprise: how often guidelines change mid-project. Check the changelog every session.') },
    ],
  },
  {
    id: 108, slug: 'hindi-english-translation-eval-tips', categorySlug: 'careers',
    title: 'Tips for Hindi–English translation evaluation projects',
    authorDisplay: 'Kavya R.', hours: 9, votes: 6, views: 88, tags: ['translation', 'hindi', 'languages'],
    body: p('Just finished my first month on a Hindi–English evaluation project. Biggest lesson: flag transliteration and code-mixing issues explicitly, reviewers care about them a lot.'),
    posts: [],
  },
];

const TAGS = (() => {
  const counts = new Map();
  THREADS.forEach((t) => t.tags.forEach((tag) => counts.set(tag, (counts.get(tag) || 0) + 1)));
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([slug, count]) => ({ slug, count }));
})();

const toSummary = (t) => ({
  id: t.id,
  slug: t.slug,
  title: t.title,
  categorySlug: t.categorySlug,
  authorDisplay: t.authorDisplay,
  isAnonymous: t.authorDisplay === 'Anonymous',
  isPinned: !!t.isPinned,
  isQuestion: !!t.isQuestion,
  isLocked: false,
  tags: t.tags,
  voteCount: t.votes,
  replyCount: t.posts.length,
  viewCount: t.views,
  createdAt: ago(t.hours),
});

const toDetail = (t) => ({ ...toSummary(t), authorId: null, userVote: 0, bodyMd: '', bodyHtml: t.body });

const toPosts = (t) =>
  t.posts.map((post, i) => ({
    id: t.id * 100 + i + 1,
    authorDisplay: post.author,
    authorId: null,
    isAcceptedAnswer: !!post.accepted,
    voteCount: post.votes,
    userVote: 0,
    bodyHtml: post.body,
    createdAt: ago(post.hours),
  }));

// Hot: votes and replies, decaying with age.
const hotScore = (t) => (t.votes + 2 * t.posts.length + 1) / Math.pow(t.hours + 2, 0.8);

function listThreads({ category, tag, sort, limit }) {
  let list = THREADS.filter((t) => (!category || t.categorySlug === category) && (!tag || t.tags.includes(tag)));
  const by = {
    new: (a, b) => a.hours - b.hours,
    top: (a, b) => b.votes - a.votes,
    hot: (a, b) => hotScore(b) - hotScore(a),
  }[sort] || ((a, b) => hotScore(b) - hotScore(a));
  // Pinned threads stay on top in every sort, like most forums.
  list = [...list].sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0) || by(a, b));
  return { threads: list.slice(0, limit || 25).map(toSummary), total: list.length };
}

/** Returns a JSON body for a GET /api/v1/forum/* path, or null if unhandled. */
export function forumMockResponse(pathname, searchParams) {
  if (pathname === '/api/v1/forum/categories') {
    return { status: 200, body: { categories: CATEGORIES.map((c) => ({ ...c, threadCount: THREADS.filter((t) => t.categorySlug === c.slug).length })) } };
  }
  const cat = pathname.match(/^\/api\/v1\/forum\/categories\/([^/]+)$/);
  if (cat) {
    const c = CATEGORIES.find((x) => x.slug === decodeURIComponent(cat[1]));
    return c ? { status: 200, body: c } : { status: 404, body: { error: 'Category not found' } };
  }
  if (pathname === '/api/v1/forum/tags') {
    const limit = Number(searchParams.get('limit')) || 50;
    return { status: 200, body: { tags: TAGS.slice(0, limit) } };
  }
  if (pathname === '/api/v1/forum/threads') {
    return {
      status: 200,
      body: listThreads({
        category: searchParams.get('category') || '',
        tag: searchParams.get('tag') || '',
        sort: searchParams.get('sort') || 'hot',
        limit: Number(searchParams.get('limit')) || 25,
      }),
    };
  }
  const thread = pathname.match(/^\/api\/v1\/forum\/threads\/(\d+)(\/posts)?$/);
  if (thread) {
    const t = THREADS.find((x) => x.id === Number(thread[1]));
    if (!t) return { status: 404, body: { error: 'Thread not found' } };
    return { status: 200, body: thread[2] ? { posts: toPosts(t) } : toDetail(t) };
  }
  if (pathname === '/api/v1/forum/search') {
    const q = (searchParams.get('q') || '').toLowerCase();
    const hits = THREADS.filter((t) => `${t.title} ${t.tags.join(' ')}`.toLowerCase().includes(q));
    return { status: 200, body: { threads: hits.map(toSummary), total: hits.length } };
  }
  return null;
}
