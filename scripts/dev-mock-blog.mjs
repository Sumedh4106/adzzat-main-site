// Sample Journal (blog) posts for local development only (`npm run dev:mock`).
// Served by dev-mock-api.mjs in place of the backend's /api/v1/blogs routes so
// the blog pages can be designed and checked without the API. Never part of a
// production build. The posts are placeholder copy written for this purpose.

const p = (text) => `<p>${text}</p>`;
const h2 = (id, text) => `<h2 id="${id}">${text}</h2>`;
const quote = (text) => `<blockquote><p>${text}</p></blockquote>`;
const list = (items) => `<ul>${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

const POSTS = [
  {
    id: 101,
    slug: 'what-rlhf-raters-actually-do',
    title: 'What RLHF raters actually do all day',
    summary: 'Ranking, rewriting and arguing with a model: a plain walk through the work behind reinforcement learning from human feedback.',
    authorName: 'Adzzat Editorial',
    tags: ['RLHF', 'Careers'],
    publishedAt: '2026-11-27T09:00:00Z',
    bodyHtml: [
      p('Most people picture AI training as clicking "good" or "bad" on a chatbot reply. The real job is closer to editing: you read two or more answers to the same prompt, decide which one is better, and explain why in a way another reviewer could check.'),
      h2('comparisons', 'The comparison is the core unit'),
      p('A typical task shows a prompt and a pair of responses. You judge them on helpfulness, accuracy, safety and tone, then pick a winner and a margin. The margin matters: "slightly better" and "much better" teach the model different things.'),
      p('Good raters slow down on the close calls. When both answers are fine, the difference is usually in a detail: a missing caveat, a wrong unit, an instruction that was half followed.'),
      quote('The model learns from the reasons, not the clicks. A clear rationale is worth more than a fast one.'),
      h2('rewrites', 'Rewrites and golden answers'),
      p('Many projects also ask you to write the ideal response yourself. These "golden" answers become examples the model imitates, so they need to be correct, complete and written in the voice the project asks for.'),
      list(['Follow the style guide before your own taste.', 'Cite or verify any fact you add.', 'Say what you did not know, rather than guessing.']),
      h2('red-teaming', 'Pushing the model on purpose'),
      p('Some work is adversarial: you try to get the model to fail, then record exactly how it failed. It rewards curiosity and careful notes more than tricks.'),
      h2('who-does-well', 'Who does well'),
      p('People who are precise, patient with guidelines and comfortable defending a judgment tend to thrive. Domain experts (coders, clinicians, lawyers, mathematicians) are in particular demand because they can catch mistakes a generalist would miss.'),
    ].join(''),
  },
  {
    id: 102,
    slug: 'passing-an-ai-training-skills-assessment',
    title: 'How to pass an AI training skills assessment',
    summary: 'Most platforms test before they hire. Here is what the assessments look for, and how to prepare without gaming them.',
    authorName: 'Adzzat Team',
    tags: ['Guides', 'Careers'],
    publishedAt: '2026-11-18T09:00:00Z',
    bodyHtml: [
      p('Nearly every AI training platform screens new contributors with a short assessment. It is rarely a trick: it checks whether you can read a guideline closely and apply it consistently.'),
      h2('read-the-rubric', 'Read the rubric twice'),
      p('Assessments are graded against a rubric you are usually shown. Read it before you start and again before you submit. Most failures come from skipping a requirement, not from a lack of skill.'),
      h2('show-your-work', 'Show your reasoning'),
      p('Where a task asks for a rationale, write one a stranger could follow. Short, specific and tied to the guideline beats long and general.'),
      quote('Precision beats speed on an assessment. You will have time to get fast later.'),
      h2('domain-tests', 'Domain tests are real tests'),
      p('Coding, math and specialist assessments check genuine expertise. Prepare the way you would for an interview: practise under time, and check your own answers.'),
      list(['Use a quiet hour; most tests are timed.', 'Keep the guideline open in another tab.', 'Re-read your answers for small slips before submitting.']),
      h2('after', 'If you do not pass'),
      p('Many platforms allow a retake after a waiting period. Use the gap to re-read the guideline and practise the task type that tripped you up.'),
    ].join(''),
  },
  {
    id: 103,
    slug: 'writing-a-rubric-a-model-cant-game',
    title: "Writing a rubric a model can't game",
    summary: 'Evaluation only works when the rubric rewards the right thing. A few principles from people who write them for a living.',
    authorName: 'Adzzat Editorial',
    tags: ['Evaluation'],
    publishedAt: '2026-11-06T09:00:00Z',
    bodyHtml: [
      p('A rubric is a promise about what "good" means. If it can be satisfied without doing the task well, a model optimised against it will find that shortcut.'),
      h2('observable', 'Make every criterion observable'),
      p('"The answer is helpful" is a feeling. "The answer gives the exact command and explains each flag" is something two graders can agree on.'),
      h2('penalise', 'Say what loses points'),
      p('List the failure modes you expect (padding, confident errors, ignored constraints) and attach a cost to each. Silence on a failure mode is permission.'),
      quote('If two careful graders disagree, the rubric is the bug, not the graders.'),
      h2('pilot', 'Pilot it on real outputs'),
      p('Grade twenty real responses before you ship the rubric. Every disagreement you find is a sentence you need to add.'),
    ].join(''),
  },
  {
    id: 104,
    slug: 'a-coders-guide-to-rl-environments',
    title: "A coder's guide to RL environments",
    summary: 'Labs now buy environments, not just labels. What an RL environment is, and what building one asks of a software engineer.',
    authorName: 'Adzzat Team',
    tags: ['RL environments', 'Engineering'],
    publishedAt: '2026-10-29T09:00:00Z',
    bodyHtml: [
      p('An RL environment is a small world an agent can act in: a codebase with failing tests, a browser with a task, a spreadsheet with a question. The agent acts, the environment scores it, and the model learns from the score.'),
      h2('anatomy', 'The anatomy of an environment'),
      list(['A starting state the agent can observe.', 'Actions it can take, usually tool calls.', 'A grader that turns the end state into a reward.']),
      h2('graders', 'The grader is the product'),
      p('A grader that can be fooled teaches the model to fool it. The best environments check the outcome directly (tests pass, the file is correct) instead of trusting what the agent says it did.'),
      quote('Build the grader first. If you cannot score it, you cannot train on it.'),
      h2('realism', 'Realism over volume'),
      p('Labs value tasks that look like real work: messy repositories, ambiguous tickets, partial documentation. Ten realistic tasks often teach more than a hundred toy ones.'),
    ].join(''),
  },
  {
    id: 105,
    slug: 'inside-a-data-quality-review',
    title: 'Inside a data quality review',
    summary: 'Before a dataset ships, someone checks the checkers. How reviewers catch drift, disagreement and quiet errors.',
    authorName: 'Adzzat Editorial',
    tags: ['Data quality'],
    publishedAt: '2026-10-15T09:00:00Z',
    bodyHtml: [
      p('Every large labelling project has a second layer of people whose job is to audit the first. Their work decides whether a dataset is usable.'),
      h2('sampling', 'Sampling, not reading everything'),
      p('Reviewers pull random and targeted samples: new contributors, unusual answers, tasks finished unusually fast. Patterns in the sample point to where the problems are.'),
      h2('agreement', 'Measuring agreement'),
      p('When several people label the same item, their agreement says how clear the guideline is. Low agreement on one category usually means the guideline needs an example, not that the people are careless.'),
      h2('feedback', 'Closing the loop'),
      p('The best reviews end in feedback contributors can act on: a specific item, what was wrong, and the guideline line it broke.'),
    ].join(''),
  },
  {
    id: 106,
    slug: 'remote-ai-work-across-time-zones',
    title: 'Remote AI work across time zones',
    summary: 'Most AI training work is remote and asynchronous. Habits that help you stay reliable when your reviewer is asleep.',
    authorName: 'Adzzat Team',
    tags: ['Remote work', 'Careers'],
    publishedAt: '2026-10-02T09:00:00Z',
    bodyHtml: [
      p('AI training projects run around the clock, with contributors on every continent. That flexibility is the appeal, and it asks for a few habits.'),
      h2('notes', 'Leave notes for the next person'),
      p('If a task is ambiguous, write down how you read it. The reviewer who picks it up eight hours later will thank you, and so will your quality score.'),
      h2('rhythm', 'Keep a rhythm'),
      p('Projects open and close quickly. Checking in at the same times each day helps you catch new batches without living in the dashboard.'),
      h2('boundaries', 'Protect your focus'),
      p('Careful judgment is tiring. Short, focused sessions with breaks usually produce better work than long marathons.'),
    ].join(''),
  },
  {
    id: 107,
    slug: 'why-domain-experts-are-in-demand',
    title: 'Why domain experts are in demand',
    summary: 'As models get better, the mistakes get subtler. Why labs now look for doctors, lawyers and engineers to train them.',
    authorName: 'Adzzat Editorial',
    tags: ['RLHF', 'Industry'],
    publishedAt: '2026-09-18T09:00:00Z',
    bodyHtml: [
      p('Early models made obvious mistakes that anyone could flag. Today\'s models are fluent and mostly right, which means the remaining errors take real expertise to spot.'),
      h2('subtle', 'Subtle errors need experts'),
      p('A wrong drug interaction, a misread contract clause or an off-by-one bug can read perfectly well. Only someone who knows the field will catch it.'),
      h2('what-labs-want', 'What labs look for'),
      list(['Verified credentials or work history in the field.', 'Clear written explanations.', 'Comfort following a detailed guideline.']),
      h2('getting-started', 'Getting started'),
      p('Start with projects in your own specialty, where your judgment is strongest, and build a track record from there.'),
    ].join(''),
  },
];

// Cover photos: free-licence Unsplash images, hotlinked (placeholders for
// local design work only).
const unsplash = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1800&q=80`;
const COVERS = {
  'what-rlhf-raters-actually-do': unsplash('photo-1758876017801-f5a892ee460a'),
  'passing-an-ai-training-skills-assessment': unsplash('photo-1754548930574-6a995e5eb5a7'),
  'writing-a-rubric-a-model-cant-game': unsplash('photo-1586281380117-5a60ae2050cc'),
  'a-coders-guide-to-rl-environments': unsplash('photo-1614741118887-7a4ee193a5fa'),
  'inside-a-data-quality-review': unsplash('photo-1758873269276-9518d0cb4a0b'),
  'remote-ai-work-across-time-zones': unsplash('photo-1640094444857-d0343fd6e74b'),
  'why-domain-experts-are-in-demand': unsplash('photo-1758691463384-771db2f192b3'),
};
POSTS.forEach((post) => { post.coverImageUrl = COVERS[post.slug] || null; });

// List responses carry no body, like the real API.
const summaryOf = (post) => {
  const rest = { ...post };
  delete rest.bodyHtml;
  return rest;
};

/**
 * Answer a GET under /api/v1/blogs, or return null to fall through.
 * @returns {{ status: number, body: unknown } | null}
 */
export function blogMockResponse(pathname, searchParams) {
  if (pathname === '/api/v1/blogs' || pathname === '/api/v1/blogs/search') {
    const tag = searchParams.get('tag');
    const q = (searchParams.get('q') || '').toLowerCase();
    const limit = Number(searchParams.get('limit')) || 20;
    const offset = Number(searchParams.get('offset')) || 0;
    let hits = POSTS;
    if (tag) hits = hits.filter((post) => post.tags.includes(tag));
    if (q) hits = hits.filter((post) => `${post.title} ${post.summary}`.toLowerCase().includes(q));
    return { status: 200, body: { blogs: hits.slice(offset, offset + limit).map(summaryOf), total: hits.length } };
  }
  const m = pathname.match(/^\/api\/v1\/blogs\/([^/]+)$/);
  if (m) {
    const post = POSTS.find((x) => x.slug === decodeURIComponent(m[1]));
    return post ? { status: 200, body: post } : { status: 404, body: { error: 'Post not found' } };
  }
  return null;
}
