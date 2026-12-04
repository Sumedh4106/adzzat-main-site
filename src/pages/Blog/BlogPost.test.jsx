import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import BlogPost from './BlogPost';
import { getBlogBySlug } from '../../api/blog';

// jsdom has no matchMedia, and GSAP's ScrollTrigger (the Journal's scroll
// motion) needs it as soon as it registers. Hoisted above the imports.
vi.hoisted(() => {
  if (typeof window !== 'undefined' && !window.matchMedia) {
    window.matchMedia = (media) => ({
      matches: false, media, onchange: null,
      addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {},
      dispatchEvent: () => false,
    });
  }
});

vi.mock('../../api/blog', () => ({
  getBlogBySlug: vi.fn(),
  // "Keep reading" strip; no other posts in these tests.
  listBlogs: vi.fn(() => Promise.resolve({ blogs: [], total: 0 })),
}));

function renderAt(slug) {
  return render(
    <MemoryRouter initialEntries={[`/blogs/${slug}`]}>
      <Routes>
        <Route path="/blogs/:slug" element={<BlogPost />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('BlogPost', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders the post title, byline, and sanitized body', async () => {
    getBlogBySlug.mockResolvedValue({
      id: 1,
      slug: 'hello-world',
      title: 'Hello World',
      summary: 'A first post',
      authorName: 'Jane Doe',
      publishedAt: '2026-06-01T00:00:00Z',
      bodyMd: '# Hi\n\nbody text here',
      bodyHtml: '<h2 id="sec">Section</h2><p>body text here</p><script>alert(1)</script>',
      tags: ['AI'],
    });

    renderAt('hello-world');

    expect(await screen.findByRole('heading', { level: 1, name: 'Hello World' })).toBeInTheDocument();
    expect(screen.getByText('Jane Doe')).toBeInTheDocument();
    expect(screen.getByText('body text here')).toBeInTheDocument();
    // The body script must be stripped by sanitizeBlogHtml (the only
    // <script> on the page should be SEO's JSON-LD, never the body's alert).
    expect(document.querySelector('.blog-prose script')).toBeNull();
    expect(document.querySelector('.blog-prose').innerHTML).not.toContain('alert(1)');
  });

  it('shows a not-found state for a missing post', async () => {
    getBlogBySlug.mockResolvedValue(null);
    renderAt('missing');
    await waitFor(() => expect(screen.getByText(/post not found/i)).toBeInTheDocument());
  });
});
