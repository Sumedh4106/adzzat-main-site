import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import AdzzatList from './AdzzatList';

vi.mock('../../lib/analytics', () => ({ track: vi.fn() }));

const facets = { domain: ['Finance', 'Agents', 'Code'], modality: ['Text', 'Code'], type: ['Benchmark', 'Composite Index'], access: ['Public', 'Commercial'], region: ['US'] };

const FIXTURE = {
    snapshotDate: '2026-08-24',
    counts: { organisations: 3, datasets: 1, environments: 1, benchmarks: 4, publicSamples: 2, people: 0, verified: 0 },
    facets: { dataset: facets, environment: facets, benchmark: facets },
    organisations: [
        { id: 'org-aa', name: 'Artificial Analysis', aliases: [], website: 'https://aa.example', locations: ['SF'], regions: ['US'], status: 'Active', description: null, people: [], x: [], tags: ['Agents', 'Finance'], assetCounts: { dataset: 0, environment: 0, benchmark: 3 } },
        { id: 'org-vals', name: 'Vals AI', aliases: [], website: null, locations: [], regions: [], status: 'Active', description: null, people: [], x: [], tags: ['Finance'], assetCounts: { dataset: 1, environment: 0, benchmark: 1 } },
        { id: 'org-env', name: 'EnvCo', aliases: [], website: 'https://envco.example', locations: [], regions: [], status: 'Acquired', description: null, people: [], x: [], tags: ['Code'], assetCounts: { dataset: 0, environment: 1, benchmark: 0 } },
    ],
    assets: [
        { id: 'b1', orgId: 'org-aa', org: 'Artificial Analysis', category: 'benchmark', name: 'AA-Briefcase', description: 'Agentic office tasks.', domains: ['Agents'], modalities: ['Text'], types: ['Benchmark'], access: ['Public'], regions: ['US'], featured: ['agents'], sample: 'public', viewUrl: 'https://aa.example/briefcase', detail: {} },
        { id: 'b2', orgId: 'org-aa', org: 'Artificial Analysis', category: 'benchmark', name: 'AA-AnalystAgent', description: null, domains: ['Finance', 'Agents'], modalities: ['Text'], types: ['Benchmark'], access: ['Commercial'], regions: ['US'], featured: ['agents', 'enterprise'], sample: 'none', viewUrl: null, requestUrl: 'https://aa.example/contact', detail: {} },
        { id: 'b3', orgId: 'org-aa', org: 'Artificial Analysis', category: 'benchmark', name: 'Intelligence Index', description: null, domains: ['Agents'], modalities: ['Text'], types: ['Composite Index'], access: ['Public'], regions: ['US'], featured: [], sample: 'unknown', viewUrl: null, detail: {} },
        { id: 'b4', orgId: 'org-vals', org: 'Vals AI', category: 'benchmark', name: 'Finance Agent', description: null, domains: ['Finance'], modalities: ['Text'], types: ['Benchmark'], access: ['Commercial'], regions: [], featured: ['enterprise'], sample: 'request', viewUrl: null, detail: {} },
        { id: 'd1', orgId: 'org-vals', org: 'Vals AI', category: 'dataset', name: 'TaxEval data', description: null, domains: ['Finance'], modalities: ['Text'], types: ['Annotated'], access: ['Public'], regions: [], featured: ['enterprise'], sample: 'public', viewUrl: 'https://vals.example/tax', viewKind: 'sample', detail: { size: '2k items' } },
        { id: 'e1', orgId: 'org-env', org: 'EnvCo', category: 'environment', name: 'Coding RL Environments', description: null, domains: ['Code'], modalities: ['Code'], types: ['Custom'], access: ['Request Access'], regions: [], featured: ['coding'], sample: 'none', viewUrl: null, requestUrl: null, detail: {} },
    ],
};

function mockFetch(payload = FIXTURE, ok = true) {
    return vi.fn().mockResolvedValue({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(payload) });
}

function renderPage(initialEntries = ['/list']) {
    return render(
        <MemoryRouter initialEntries={initialEntries}>
            <AdzzatList />
        </MemoryRouter>
    );
}

beforeEach(() => vi.stubGlobal('fetch', mockFetch()));
afterEach(() => vi.unstubAllGlobals());

describe("Eshller's List page", () => {
    it('renders the hero, defaults to Datasets and shows an org card with a View CTA', async () => {
        renderPage();
        expect(screen.getByRole('heading', { level: 1, name: /discover the datasets/i })).toBeInTheDocument();
        const card = await screen.findByTestId('org-org-vals');
        expect(within(card).getByText('TaxEval data')).toBeInTheDocument();
        expect(within(card).getByRole('link', { name: /view sample/i })).toHaveAttribute('href', 'https://vals.example/tax');
        expect(screen.getByText('1 organisation · 1 of 1 shown')).toBeInTheDocument();
        expect(screen.getByText(/full datasets and environments stay with the provider/i)).toBeInTheDocument();
    });

    it('groups benchmarks so each organisation appears once with only matching assets', async () => {
        const user = userEvent.setup();
        renderPage(['/list?tab=benchmark']);
        const aa = await screen.findByTestId('org-org-aa');
        expect(screen.getAllByText('Artificial Analysis')).toHaveLength(1);
        expect(within(aa).getByText('3 benchmarks')).toBeInTheDocument();
        // Filter by Finance via the Domain dropdown → only the matching asset stays under the org.
        await user.click(screen.getByRole('button', { name: /^domain/i }));
        await user.click(screen.getByRole('option', { name: 'Finance' }));
        const aaFiltered = screen.getByTestId('org-org-aa');
        expect(within(aaFiltered).getByText('1 benchmark')).toBeInTheDocument();
        expect(within(aaFiltered).getByText('AA-AnalystAgent')).toBeInTheDocument();
        expect(within(aaFiltered).queryByText('AA-Briefcase')).not.toBeInTheDocument();
        expect(screen.getByText('2 organisations · 2 of 4 shown')).toBeInTheDocument();
    });

    it('uses asset-specific CTAs and routes requests through Adzzat', async () => {
        renderPage(['/list?tab=benchmark']);
        await screen.findByTestId('org-org-aa');
        expect(screen.getByRole('link', { name: /view benchmark/i })).toHaveAttribute('href', 'https://aa.example/briefcase');
        const request = screen.getByRole('link', { name: /request access/i });
        expect(request.getAttribute('href')).toMatch(/^mailto:contact@adzzat\.com/);
        expect(decodeURIComponent(request.getAttribute('href'))).toContain('AA-AnalystAgent');
        expect(screen.getByRole('link', { name: /request sample/i })).toBeInTheDocument();
        // Unknown sample status → no CTA, just a marker.
        expect(screen.getByText(/access unverified/i)).toBeInTheDocument();
    });

    it('featured quick filters narrow results and survive a category switch', async () => {
        const user = userEvent.setup();
        renderPage(['/list?tab=benchmark']);
        await screen.findByTestId('org-org-aa');
        await user.click(screen.getByRole('button', { name: 'Enterprise', pressed: false }));
        expect(screen.getByText('2 organisations · 2 of 4 shown')).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: /^RL environments/i }));
        expect(await screen.findByText(/nothing matches/i)).toBeInTheDocument();
        await user.click(screen.getByRole('button', { name: 'All', pressed: false }));
        expect(await screen.findByText('Coding RL Environments')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /request environment/i })).toBeInTheDocument();
        expect(screen.getByText('Acquired')).toBeInTheDocument();
    });

    it('search narrows across name and organisation', async () => {
        const user = userEvent.setup();
        renderPage(['/list?tab=benchmark']);
        await screen.findByTestId('org-org-aa');
        await user.type(screen.getByRole('searchbox'), 'vals');
        expect(screen.queryByTestId('org-org-aa')).not.toBeInTheDocument();
        expect(screen.getByTestId('org-org-vals')).toBeInTheDocument();
    });

    it('offers custom sourcing and provider claim CTAs with category-specific wording', async () => {
        renderPage(['/list?tab=environment']);
        await screen.findByTestId('org-org-env');
        expect(screen.getByRole('link', { name: /request a custom environment/i }).getAttribute('href')).toMatch(/^mailto:/);
        expect(screen.getByRole('link', { name: /claim your listing/i })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /claim this listing/i }).getAttribute('href')).toContain('EnvCo');
    });

    it('shows the error state when the snapshot fails to load', async () => {
        vi.stubGlobal('fetch', mockFetch(null, false));
        renderPage();
        expect(await screen.findByText(/failed to load/i)).toBeInTheDocument();
    });
});
