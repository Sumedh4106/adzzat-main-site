import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';

const navigateMock = vi.fn();
vi.mock('react-router', async (orig) => ({ ...(await orig()), useNavigate: () => navigateMock }));
vi.mock('../../../api/jobs', () => ({ listPublicJobs: vi.fn() }));
vi.mock('../../../api/forum', () => ({ searchForum: vi.fn() }));

import GlobalSearch from './GlobalSearch';
import { listPublicJobs } from '../../../api/jobs';
import { searchForum } from '../../../api/forum';

function renderSearch() {
  return render(<MemoryRouter><GlobalSearch /></MemoryRouter>);
}

describe('GlobalSearch', () => {
  beforeEach(() => {
    navigateMock.mockReset();
    listPublicJobs.mockReset();
    searchForum.mockReset();
  });

  it('exposes a combobox input', () => {
    renderSearch();
    expect(screen.getByRole('combobox', { name: /search roles and discussions/i })).toBeInTheDocument();
  });

  it('does not query the backend below the min length', async () => {
    renderSearch();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'a' } });
    await new Promise((r) => setTimeout(r, 350));
    expect(listPublicJobs).not.toHaveBeenCalled();
    expect(searchForum).not.toHaveBeenCalled();
  });

  it('shows grouped role + discussion results and navigates on click', async () => {
    listPublicJobs.mockResolvedValue({ jobs: [{ id: 1, title: 'ML Engineer', company: 'Acme' }] });
    searchForum.mockResolvedValue({ threads: [{ id: 7, slug: 'train', title: 'How to train', replyCount: 2 }] });
    renderSearch();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'ml' } });

    const jobOption = await screen.findByText('ML Engineer');
    expect(screen.getByText('How to train')).toBeInTheDocument();
    expect(listPublicJobs).toHaveBeenCalledWith({ q: 'ml', limit: 5, audience: 'external' });
    expect(searchForum).toHaveBeenCalledWith('ml', { limit: 5 });

    fireEvent.click(jobOption);
    expect(navigateMock).toHaveBeenCalledWith('/jobs/1');
  });

  it('navigates to the thread route when a discussion result is clicked', async () => {
    listPublicJobs.mockResolvedValue({ jobs: [] });
    searchForum.mockResolvedValue({ threads: [{ id: 7, slug: 'train', title: 'How to train', replyCount: 0 }] });
    renderSearch();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'train' } });
    const thread = await screen.findByText('How to train');
    fireEvent.click(thread);
    expect(navigateMock).toHaveBeenCalledWith('/community/t/7-train');
  });

  it('shows an empty state when nothing matches', async () => {
    listPublicJobs.mockResolvedValue({ jobs: [] });
    searchForum.mockResolvedValue({ threads: [] });
    renderSearch();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    expect(await screen.findByText(/no results for/i)).toBeInTheDocument();
  });
});
