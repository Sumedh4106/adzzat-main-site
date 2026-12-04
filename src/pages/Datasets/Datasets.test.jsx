import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import Datasets from './Datasets';
import { DATASET_MODALITIES } from '../../lib/datasets';
import { track } from '../../lib/analytics';
import { EVENTS } from '../../lib/analytics-events';

vi.mock('../../lib/analytics', () => ({
    track: vi.fn(),
}));

function renderDatasets() {
    return render(
        <MemoryRouter initialEntries={['/datasets']}>
            <Datasets />
        </MemoryRouter>,
    );
}

describe('Datasets', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('lists every modality the shared copy module declares', () => {
        renderDatasets();

        for (const modality of DATASET_MODALITIES) {
            expect(screen.getByRole('heading', { name: modality })).toBeInTheDocument();
        }
    });

    // The third-party-provider line is a disclosure, not decoration — Adzzat
    // aggregates other providers' data and must say so on this page.
    it('discloses third-party provenance and links custom-data demand to Adzzat Labs', () => {
        renderDatasets();

        expect(screen.getByText(/Data provided by third-party providers/i)).toBeInTheDocument();

        const labsLink = screen.getByRole('link', { name: /adzzatlabs\.com/i });
        expect(labsLink).toHaveAttribute('href', 'https://adzzatlabs.com');
        expect(labsLink).toHaveAttribute('rel', 'noreferrer');
    });

    it('offers a working request path instead of a dead browse grid', () => {
        renderDatasets();

        expect(screen.getByRole('link', { name: /Request a dataset/i }))
            .toHaveAttribute('href', 'mailto:contact@adzzat.com?subject=Dataset%20request');
        expect(screen.getByRole('link', { name: /Explore remote AI roles/i })).toBeInTheDocument();
    });

    it('reports the page view once', () => {
        renderDatasets();

        expect(track).toHaveBeenCalledTimes(1);
        expect(track).toHaveBeenCalledWith(EVENTS.DATASETS_PAGE_VIEWED, {});
    });
});
