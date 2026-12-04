import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ReferPanel } from './AdminVerifications';

vi.mock('../../api/adminVerifications', () => ({
    adminListVerifications: vi.fn(),
    adminGetVerification: vi.fn(),
    adminFetchVerificationDocument: vi.fn(),
    adminRecordVerificationDecision: vi.fn(),
    adminReferExpert: vi.fn(),
    adminRevokeReferral: vi.fn(),
    adminListReferrals: vi.fn(),
    adminCreatePartnerClient: vi.fn(),
    adminListPartnerClients: vi.fn(),
    adminRotatePartnerClientSecret: vi.fn(),
    adminDeletePartnerClient: vi.fn(),
}));

vi.mock('@/components/admin', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...actual,
        adminConfirm: vi.fn(async () => true),
        useAdminAuth: () => ({
            adminKey: 'k', isAuthenticated: true,
            setKey: vi.fn(), signOut: vi.fn(), handleApiError: vi.fn(),
        }),
    };
});

import {
    adminReferExpert, adminRevokeReferral, adminListReferrals,
} from '../../api/adminVerifications';

const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn(), info: vi.fn() });

const baseProps = {
    adminKey: 'k',
    userId: 'google|u1',
    bothPassed: true,
    toast,
    prefill: { opportunityId: 'oppo_invi_X', requirementSetId: 'ereq_invi_Y' },
};

describe('ReferPanel', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        adminListReferrals.mockResolvedValue({ referrals: [] });
    });

    it('refers an expert and shows the link + exact signup email', async () => {
        adminReferExpert.mockResolvedValue({
            link: 'https://marketplace.inv.tech/invi/opportunity/oppo_invi_X?requirementSetId=ereq_invi_Y&partnerId=adzzat',
            email: 'jane@example.com',
        });
        // After refer, refresh() re-reads the list — return the active row incl. link.
        adminListReferrals
            .mockResolvedValueOnce({ referrals: [] })
            .mockResolvedValue({
                referrals: [{ id: 1, revokedAt: null, referredAt: '2026-08-11T00:00:00Z', link: 'https://marketplace.inv.tech/invi/opportunity/oppo_invi_X?requirementSetId=ereq_invi_Y&partnerId=adzzat', email: 'jane@example.com' }],
            });

        render(<ReferPanel {...baseProps} />);
        const btn = await screen.findByRole('button', { name: /refer to meridial/i });
        fireEvent.click(btn);

        await waitFor(() => expect(adminReferExpert).toHaveBeenCalledWith('k', 'google|u1', {
            opportunityId: 'oppo_invi_X', requirementSetId: 'ereq_invi_Y',
        }));
        expect(await screen.findByText('jane@example.com')).toBeInTheDocument();
        expect(screen.getByText(/marketplace\.inv\.tech/)).toBeInTheDocument();
    });

    it('re-displays link + email for an already-referred expert on mount', async () => {
        adminListReferrals.mockResolvedValue({
            referrals: [{ id: 1, revokedAt: null, referredAt: '2026-08-10T00:00:00Z', link: 'https://marketplace.inv.tech/invi/opportunity/oppo_invi_X?requirementSetId=ereq_invi_Y&partnerId=adzzat', email: 'jane@example.com' }],
        });
        render(<ReferPanel {...baseProps} />);
        expect(await screen.findByText('jane@example.com')).toBeInTheDocument();
        expect(screen.getByText(/marketplace\.inv\.tech/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /refer to meridial/i })).not.toBeInTheDocument();
    });

    it('disables refer until both checks are PASSED', async () => {
        render(<ReferPanel {...baseProps} bothPassed={false} />);
        const btn = await screen.findByRole('button', { name: /refer to meridial/i });
        expect(btn).toBeDisabled();
    });

    it('revokes after confirmation', async () => {
        adminListReferrals.mockResolvedValue({
            referrals: [{ id: 1, revokedAt: null, referredAt: '2026-08-10T00:00:00Z', link: 'x', email: 'jane@example.com' }],
        });
        adminRevokeReferral.mockResolvedValue({ ok: true });
        render(<ReferPanel {...baseProps} />);
        const btn = await screen.findByRole('button', { name: /revoke referral/i });
        fireEvent.click(btn);
        await waitFor(() => expect(adminRevokeReferral).toHaveBeenCalledWith('k', 'google|u1'));
    });
});
