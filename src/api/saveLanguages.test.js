import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockPut } = vi.hoisted(() => ({ mockPut: vi.fn() }));

vi.mock('axios', () => ({
    default: {
        create: vi.fn(() => ({
            get: vi.fn(),
            post: vi.fn(),
            put: mockPut,
            patch: vi.fn(),
            interceptors: {
                response: { use: vi.fn() },
                request: { use: vi.fn() },
            },
        })),
    },
}));

import { saveLanguages } from './adzzat';

describe('saveLanguages', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('PUTs languages array to /api/v1/user/languages with bearer token', async () => {
        mockPut.mockResolvedValueOnce({ data: { status: 'success', count: 2 } });
        const langs = [
            { name: 'English', proficiency: 'Fluent' },
            { name: 'Hindi', proficiency: 'Native' },
        ];
        const res = await saveLanguages('tok_123', langs);

        expect(mockPut).toHaveBeenCalledWith(
            '/api/v1/user/languages',
            { languages: langs },
            expect.objectContaining({
                headers: expect.objectContaining({
                    Authorization: 'Bearer tok_123',
                    'Content-Type': 'application/json',
                }),
            })
        );
        expect(res).toEqual({ status: 'success', count: 2 });
    });

    it('sends empty array when given empty input', async () => {
        mockPut.mockResolvedValueOnce({ data: { status: 'success', count: 0 } });
        await saveLanguages('tok', []);
        expect(mockPut).toHaveBeenCalledWith(
            '/api/v1/user/languages',
            { languages: [] },
            expect.any(Object)
        );
    });
});
