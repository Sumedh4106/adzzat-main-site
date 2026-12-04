import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import ApplicationCard from './ApplicationCard';

vi.mock('react-router', async () => {
    const actual = await vi.importActual('react-router');
    return { ...actual, useNavigate: () => vi.fn() };
});

const renderCard = (overrides = {}) => render(
    <MemoryRouter>
        <ApplicationCard
            application={{
                id: 1,
                jobId: '42',
                jobTitle: 'Frontend Engineer',
                company: 'Acme',
                status: 'applied',
                ...overrides,
            }}
        />
    </MemoryRouter>
);

describe('ApplicationCard', () => {
    it('renders the company logo image when logoUrl is provided', () => {
        renderCard({ logoUrl: 'https://cdn.example.com/acme.png' });
        const img = screen.getByAltText(/Acme logo/i);
        expect(img).toBeInTheDocument();
        expect(img).toHaveAttribute('src', 'https://cdn.example.com/acme.png');
    });

    it('falls back to the initial avatar when no logoUrl is provided', () => {
        renderCard({ logoUrl: '' });
        // No <img>; initial letter is rendered instead.
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByText('A')).toBeInTheDocument();
    });

    it('falls back to the initial avatar when the logo image fails to load', () => {
        renderCard({ logoUrl: 'https://cdn.example.com/missing.png' });
        const img = screen.getByAltText(/Acme logo/i);
        fireEvent.error(img);
        // After onError, the <img> should be gone and the letter shown.
        expect(screen.queryByRole('img')).toBeNull();
        expect(screen.getByText('A')).toBeInTheDocument();
    });

    it('shows a fallback J letter when company is missing', () => {
        renderCard({ company: '' });
        expect(screen.getByText('J')).toBeInTheDocument();
    });
});
