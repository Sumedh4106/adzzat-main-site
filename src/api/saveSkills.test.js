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

import { saveSkills } from './adzzat';

describe('saveSkills', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('PUTs skills array to /api/v1/user/skills with bearer token', async () => {
        mockPut.mockResolvedValueOnce({ data: { status: 'success', count: 3 } });
        const skills = ['Python', 'React', 'Docker'];
        const res = await saveSkills('tok_123', skills);

        expect(mockPut).toHaveBeenCalledWith(
            '/api/v1/user/skills',
            { skills },
            expect.objectContaining({
                headers: expect.objectContaining({
                    Authorization: 'Bearer tok_123',
                    'Content-Type': 'application/json',
                }),
            })
        );
        expect(res).toEqual({ status: 'success', count: 3 });
    });

    it('sends empty array when given empty/nullish input', async () => {
        mockPut.mockResolvedValueOnce({ data: { status: 'success', count: 0 } });
        await saveSkills('tok', null);
        expect(mockPut).toHaveBeenCalledWith(
            '/api/v1/user/skills',
            { skills: [] },
            expect.any(Object)
        );
    });
});
