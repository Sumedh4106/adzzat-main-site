import { absoluteUrl } from './seo';

/**
 * Build Schema.org JSON-LD for a forum thread.
 *
 * Picks the schema type based on whether the category is a Q&A:
 *   - Technical-Q&A threads → QAPage with mainEntity.suggestedAnswer
 *     and (when present) mainEntity.acceptedAnswer
 *   - Everything else → DiscussionForumPosting with comment[]
 *
 * Both types are first-class Google rich-result eligible. QAPage gets
 * the most visible SERP treatment (FAQ-style expand), so we lean on
 * it for the technical-qa category specifically.
 *
 * Anonymous threads always emit author "Anonymous" — never the real
 * author identity. This mirrors the API contract (anonymous threads
 * scrub authorId server-side), but we re-check at the schema layer
 * so a future API change can't accidentally leak.
 *
 * @param {object} thread - shape from GET /api/v1/forum/threads/:id
 * @param {Array<object>} posts - shape from GET .../posts
 * @returns {object|null} JSON-LD or null if data is incomplete
 */
export function buildThreadSchema(thread, posts = []) {
    if (!thread || !thread.id || !thread.title) return null;
    if (!thread.createdAt) return null;

    const url = absoluteUrl(`/community/t/${thread.id}-${thread.slug || 'thread'}`);
    const author = buildAuthor(thread);
    const isQA = thread.isQuestion || thread.categorySlug === 'technical-qa';

    const text = (thread.bodyMd || '').slice(0, 5000);

    if (isQA) {
        // QAPage requires Question with at least one suggestedAnswer
        // OR an acceptedAnswer. We emit suggestedAnswer for every
        // visible reply and acceptedAnswer for the one flagged
        // (if any) so Google doesn't reject the schema for empty
        // answer arrays.
        const accepted = posts.find((p) => p.isAcceptedAnswer);
        const suggested = posts
            .filter((p) => !p.isAcceptedAnswer && !p.isDeleted)
            .slice(0, 20)
            .map((p) => answerSchema(p));
        const question = {
            '@type': 'Question',
            name: thread.title,
            text,
            answerCount: thread.replyCount || posts.length,
            upvoteCount: Math.max(thread.voteCount || 0, 0),
            dateCreated: thread.createdAt,
            author,
        };
        if (accepted) question.acceptedAnswer = answerSchema(accepted);
        if (suggested.length > 0) question.suggestedAnswer = suggested;
        return {
            '@context': 'https://schema.org',
            '@type': 'QAPage',
            mainEntity: question,
            url,
        };
    }

    return {
        '@context': 'https://schema.org',
        '@type': 'DiscussionForumPosting',
        '@id': url,
        url,
        headline: thread.title,
        articleBody: text,
        datePublished: thread.createdAt,
        dateModified: thread.updatedAt || thread.createdAt,
        author,
        interactionStatistic: [
            {
                '@type': 'InteractionCounter',
                interactionType: { '@type': 'LikeAction' },
                userInteractionCount: Math.max(thread.voteCount || 0, 0),
            },
            {
                '@type': 'InteractionCounter',
                interactionType: { '@type': 'CommentAction' },
                userInteractionCount: thread.replyCount || posts.length,
            },
        ],
        comment: posts
            .filter((p) => !p.isDeleted)
            .slice(0, 50)
            .map((p) => commentSchema(p)),
    };
}

function buildAuthor(thread) {
    if (thread.isAnonymous || !thread.authorDisplay || thread.authorDisplay === 'Anonymous') {
        return { '@type': 'Person', name: 'Anonymous' };
    }
    return {
        '@type': 'Person',
        name: thread.authorDisplay,
    };
}

function answerSchema(post) {
    return {
        '@type': 'Answer',
        text: (post.bodyMd || '').slice(0, 5000),
        dateCreated: post.createdAt,
        upvoteCount: Math.max(post.voteCount || 0, 0),
        url: absoluteUrl(`/community/t/${post.threadId}#post-${post.id}`),
        author: post.isAnonymous
            ? { '@type': 'Person', name: 'Anonymous' }
            : { '@type': 'Person', name: post.authorDisplay || 'Anonymous' },
    };
}

function commentSchema(post) {
    return {
        '@type': 'Comment',
        text: (post.bodyMd || '').slice(0, 5000),
        dateCreated: post.createdAt,
        upvoteCount: Math.max(post.voteCount || 0, 0),
        author: post.isAnonymous
            ? { '@type': 'Person', name: 'Anonymous' }
            : { '@type': 'Person', name: post.authorDisplay || 'Anonymous' },
    };
}

/**
 * BreadcrumbList for a forum thread page.
 *
 * @param {object} thread
 * @returns {object}
 */
export function buildThreadBreadcrumbSchema(thread) {
    if (!thread || !thread.id) return null;
    const items = [
        { '@type': 'ListItem', position: 1, name: 'Home', item: absoluteUrl('/') },
        { '@type': 'ListItem', position: 2, name: 'Community', item: absoluteUrl('/community') },
    ];
    if (thread.categorySlug) {
        items.push({
            '@type': 'ListItem',
            position: 3,
            name: thread.categorySlug,
            item: absoluteUrl(`/community/c/${thread.categorySlug}`),
        });
    }
    items.push({
        '@type': 'ListItem',
        position: items.length + 1,
        name: thread.title,
        item: absoluteUrl(`/community/t/${thread.id}-${thread.slug || 'thread'}`),
    });
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items,
    };
}

