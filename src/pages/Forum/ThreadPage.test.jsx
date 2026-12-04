import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router';
import { ToastProvider } from '@/components/ui/toast-provider';

const navigateMock = vi.fn();
vi.mock('react-router', async (orig) => ({ ...(await orig()), useNavigate: () => navigateMock }));
vi.mock('../../context/AuthContext', () => ({
  useAppAuth: () => ({ user: { id: 'u1' }, getToken: async () => 'tok', signup: vi.fn() }),
}));
vi.mock('../../components/SEO', () => ({ default: () => null }));
vi.mock('../../api/forum', () => ({
  getForumThread: vi.fn(),
  listForumPosts: vi.fn(),
  createForumPost: vi.fn(),
  setForumVote: vi.fn(),
  deleteForumThread: vi.fn(),
  deleteForumPost: vi.fn(),
  acceptForumAnswer: vi.fn(),
  reportForumContent: vi.fn(),
}));

import ThreadPage from './ThreadPage';
import { getForumThread, listForumPosts, reportForumContent, deleteForumThread } from '../../api/forum';

const THREAD = {
  id: 5, slug: 'my-thread', title: 'My Thread', authorId: 'u1', authorDisplay: 'Me',
  createdAt: new Date().toISOString(), viewCount: 0, replyCount: 0, voteCount: 0, userVote: 0,
  tags: [], bodyHtml: '<p>body</p>', isQuestion: false, isAnonymous: false, isLocked: false,
  categorySlug: 'general',
};

function renderThread() {
  return render(
    <ToastProvider>
      <MemoryRouter initialEntries={['/community/t/5-my-thread']}>
        <Routes><Route path="/community/t/:idSlug" element={<ThreadPage />} /></Routes>
      </MemoryRouter>
    </ToastProvider>
  );
}

describe('ThreadPage dialogs', () => {
  beforeEach(() => {
    navigateMock.mockReset();
    getForumThread.mockReset().mockResolvedValue(THREAD);
    listForumPosts.mockReset().mockResolvedValue({ posts: [] });
    reportForumContent.mockReset().mockResolvedValue({});
    deleteForumThread.mockReset().mockResolvedValue({});
  });

  it('reports a thread through an accessible dialog (no window.prompt)', async () => {
    renderThread();
    await screen.findByText('My Thread');

    fireEvent.click(screen.getByRole('button', { name: 'Report' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/report this thread/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /submit report/i }));

    await waitFor(() =>
      expect(reportForumContent).toHaveBeenCalledWith('tok', expect.objectContaining({
        targetType: 'thread', targetId: 5, reason: 'spam',
      }))
    );
    // success toast surfaces (replaces window.alert)
    expect(await screen.findByText(/a moderator will review/i)).toBeInTheDocument();
  });

  it('deletes a thread via ConfirmDialog and navigates back', async () => {
    renderThread();
    await screen.findByText('My Thread');

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/delete this thread/i)).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(deleteForumThread).toHaveBeenCalledWith('tok', 5));
    expect(navigateMock).toHaveBeenCalledWith('/community');
  });
});
