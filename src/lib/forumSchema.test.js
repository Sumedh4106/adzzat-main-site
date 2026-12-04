import { describe, it, expect } from 'vitest';
import { buildThreadSchema, buildThreadBreadcrumbSchema } from './forumSchema';

const baseThread = {
    id: 42,
    slug: 'how-to-fine-tune',
    title: 'How to fine-tune Llama-3?',
    bodyMd: 'I want to fine-tune Llama-3 on a custom dataset.',
    categorySlug: 'technical-qa',
    authorDisplay: 'eshu',
    authorId: 'google|123',
    isAnonymous: false,
    isQuestion: true,
    voteCount: 12,
    replyCount: 3,
    createdAt: '2026-05-08T12:00:00Z',
    updatedAt: '2026-05-08T13:00:00Z',
};

const samplePosts = [
    {
        id: 100,
        threadId: 42,
        bodyMd: 'Use LoRA + axolotl.',
        authorDisplay: 'expert',
        isAnonymous: false,
        isAcceptedAnswer: true,
        isDeleted: false,
        voteCount: 8,
        createdAt: '2026-05-08T12:30:00Z',
    },
    {
        id: 101,
        threadId: 42,
        bodyMd: 'Just use full fine-tune.',
        authorDisplay: 'someone',
        isAnonymous: false,
        isAcceptedAnswer: false,
        isDeleted: false,
        voteCount: 2,
        createdAt: '2026-05-08T12:45:00Z',
    },
];

describe('buildThreadSchema', () => {
    it('returns null when required fields are missing', () => {
        expect(buildThreadSchema(null, [])).toBeNull();
        expect(buildThreadSchema({}, [])).toBeNull();
        expect(buildThreadSchema({ id: 1, title: 'x' }, [])).toBeNull(); // missing createdAt
    });

    it('emits QAPage for technical-qa threads', () => {
        const schema = buildThreadSchema(baseThread, samplePosts);
        expect(schema['@type']).toBe('QAPage');
        expect(schema.mainEntity['@type']).toBe('Question');
        expect(schema.mainEntity.name).toBe(baseThread.title);
        expect(schema.mainEntity.upvoteCount).toBe(12);
        expect(schema.mainEntity.acceptedAnswer).toBeDefined();
        expect(schema.mainEntity.acceptedAnswer.text).toBe('Use LoRA + axolotl.');
        expect(schema.mainEntity.suggestedAnswer).toHaveLength(1);
        expect(schema.mainEntity.suggestedAnswer[0].text).toBe('Just use full fine-tune.');
    });

    it('omits acceptedAnswer when none flagged', () => {
        const schema = buildThreadSchema(baseThread, [samplePosts[1]]);
        expect(schema.mainEntity.acceptedAnswer).toBeUndefined();
        expect(schema.mainEntity.suggestedAnswer).toHaveLength(1);
    });

    it('emits DiscussionForumPosting for non-Q&A threads', () => {
        const t = { ...baseThread, isQuestion: false, categorySlug: 'career-advice' };
        const schema = buildThreadSchema(t, samplePosts);
        expect(schema['@type']).toBe('DiscussionForumPosting');
        expect(schema.headline).toBe(t.title);
        expect(schema.author.name).toBe('eshu');
        expect(schema.comment).toHaveLength(2);
        expect(schema.interactionStatistic).toHaveLength(2);
        // LikeAction count
        expect(schema.interactionStatistic[0].userInteractionCount).toBe(12);
        // CommentAction count
        expect(schema.interactionStatistic[1].userInteractionCount).toBe(3);
    });

    it('always emits Anonymous for anonymous threads', () => {
        const t = { ...baseThread, isAnonymous: true, authorDisplay: 'Anonymous', authorId: '' };
        const schema = buildThreadSchema(t, []);
        expect(schema.mainEntity.author.name).toBe('Anonymous');
    });

    it('clamps negative vote counts to 0', () => {
        const t = { ...baseThread, voteCount: -3 };
        const schema = buildThreadSchema(t, []);
        expect(schema.mainEntity.upvoteCount).toBe(0);
    });

    it('truncates very long bodies to 5000 chars to stay under crawler limits', () => {
        const longBody = 'a'.repeat(10000);
        const t = { ...baseThread, bodyMd: longBody };
        const schema = buildThreadSchema(t, []);
        expect(schema.mainEntity.text.length).toBeLessThanOrEqual(5000);
    });

    it('limits comment array to 50 entries', () => {
        const manyPosts = Array.from({ length: 100 }, (_, i) => ({
            ...samplePosts[1], id: 200 + i,
        }));
        const t = { ...baseThread, isQuestion: false, categorySlug: 'show-and-tell' };
        const schema = buildThreadSchema(t, manyPosts);
        expect(schema.comment.length).toBeLessThanOrEqual(50);
    });
});

describe('buildThreadBreadcrumbSchema', () => {
    it('returns null when thread has no id', () => {
        expect(buildThreadBreadcrumbSchema(null)).toBeNull();
        expect(buildThreadBreadcrumbSchema({})).toBeNull();
    });

    it('builds Home → Community → Category → Title for categorized threads', () => {
        const schema = buildThreadBreadcrumbSchema(baseThread);
        expect(schema['@type']).toBe('BreadcrumbList');
        expect(schema.itemListElement).toHaveLength(4);
        expect(schema.itemListElement[0].name).toBe('Home');
        expect(schema.itemListElement[1].name).toBe('Community');
        expect(schema.itemListElement[2].name).toBe('technical-qa');
        expect(schema.itemListElement[3].name).toBe(baseThread.title);
    });

    it('drops the category step when categorySlug is missing', () => {
        const t = { ...baseThread, categorySlug: '' };
        const schema = buildThreadBreadcrumbSchema(t);
        expect(schema.itemListElement).toHaveLength(3);
        expect(schema.itemListElement[2].name).toBe(baseThread.title);
    });
});
