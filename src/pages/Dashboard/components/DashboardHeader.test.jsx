import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import DashboardHeader from './DashboardHeader';
import { useTour } from '../../../context/TourContext';

vi.mock('../../../context/TourContext', () => ({
    useTour: vi.fn(),
}));

function renderHeader(props = {}) {
    return render(
        <MemoryRouter>
            <DashboardHeader unreadCount={0} onNotificationsClick={() => { }} {...props} />
        </MemoryRouter>
    );
}

describe('DashboardHeader — tour visibility', () => {
    const startTour = vi.fn();

    beforeEach(() => {
        startTour.mockReset();
        useTour.mockReturnValue({ tourActive: false, runId: 0, startTour, dismissTour: vi.fn() });
    });

    it('renders a visible "Take the tour" button with an accessible label', () => {
        renderHeader();
        const btn = screen.getByRole('button', { name: /take the tour|product tour|start tour/i });
        expect(btn).toBeInTheDocument();
    });

    it('calls startTour() when the tour button is clicked', () => {
        renderHeader();
        const btn = screen.getByRole('button', { name: /take the tour|product tour|start tour/i });
        fireEvent.click(btn);
        expect(startTour).toHaveBeenCalledTimes(1);
    });

    it('renders the notifications button for a11y (sanity check)', () => {
        renderHeader();
        expect(screen.getByRole('button', { name: /notifications/i })).toBeInTheDocument();
    });
});
