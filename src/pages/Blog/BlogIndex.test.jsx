import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import BlogIndex from './BlogIndex';
import { listBlogs } from '../../api/blog';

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
  listBlogs: vi.fn(),
}));

function renderIndex() {
  return render(
    <MemoryRouter>
      <BlogIndex />
    </MemoryRouter>,
  );
}

describe('BlogIndex', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders posts returned by the API', async () => {
    listBlogs.mockResolvedValue({
      blogs: [
        { id: 1, slug: 'a', title: 'First Post', summary: 's1', authorName: 'A', tags: ['AI'] },
        { id: 2, slug: 'b', title: 'Second Post', summary: 's2', authorName: 'B', tags: ['RLHF'] },
      ],
      total: 2,
    });

    renderIndex();

    expect(await screen.findByText('First Post')).toBeInTheDocument();
    expect(screen.getByText('Second Post')).toBeInTheDocument();
    // Links point at the slugged post URLs.
    const link = screen.getByText('First Post').closest('a');
    expect(link).toHaveAttribute('href', '/blogs/a');
  });

  it('shows an empty state when there are no posts', async () => {
    listBlogs.mockResolvedValue({ blogs: [], total: 0 });
    renderIndex();
    expect(await screen.findByText(/no posts yet/i)).toBeInTheDocument();
  });
});
