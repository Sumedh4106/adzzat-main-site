import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockPost, mockGet } = vi.hoisted(() => ({ mockPost: vi.fn(), mockGet: vi.fn() }));

vi.mock('./client', () => ({
    api: {
        get: mockGet,
        post: mockPost,
        put: vi.fn(),
        delete: vi.fn(),
    },
}));

import { adminParseTestResume, adminPromoteResume, adminReparseUserResume, adminSearchUsers } from './adminJobs';

describe('adminParseTestResume', () => {
    beforeEach(() => {
        mockPost.mockReset();
    });

    it('POSTs multipart with file + mode and X-Admin-Key header', async () => {
        mockPost.mockResolvedValueOnce({ data: { regex: { email: 'a@b.c' }, textLength: 10 } });

        const file = new File(['%PDF-1.4'], 'r.pdf', { type: 'application/pdf' });
        const result = await adminParseTestResume('secret-key', file, { mode: 'regex' });

        expect(mockPost).toHaveBeenCalledTimes(1);
        const [url, body, opts] = mockPost.mock.calls[0];
        expect(url).toBe('/api/v1/admin/resume/parse-test');
        expect(body).toBeInstanceOf(FormData);
        expect(body.get('mode')).toBe('regex');
        expect(body.get('resume')).toBe(file);
        expect(opts.headers['X-Admin-Key']).toBe('secret-key');
        // Must NOT set Content-Type — browser fills it with the boundary.
        expect(opts.headers['Content-Type']).toBeUndefined();
        // Rich/both calls take >30s; client must extend the default timeout.
        expect(opts.timeout).toBeGreaterThanOrEqual(180_000);
        expect(result.regex.email).toBe('a@b.c');
    });

    it('defaults mode to regex when omitted', async () => {
        mockPost.mockResolvedValueOnce({ data: { regex: {}, textLength: 0 } });
        const file = new File(['%PDF'], 'r.pdf');
        await adminParseTestResume('k', file);
        const [, body] = mockPost.mock.calls[0];
        expect(body.get('mode')).toBe('regex');
    });

    it('passes mode=both through unchanged', async () => {
        mockPost.mockResolvedValueOnce({ data: { regex: {}, rich: {}, textLength: 0 } });
        const file = new File(['%PDF'], 'r.pdf');
        await adminParseTestResume('k', file, { mode: 'both' });
        const [, body] = mockPost.mock.calls[0];
        expect(body.get('mode')).toBe('both');
    });

    it('propagates server errors', async () => {
        mockPost.mockRejectedValueOnce(new Error('boom'));
        const file = new File(['%PDF'], 'r.pdf');
        await expect(adminParseTestResume('k', file)).rejects.toThrow('boom');
    });

    it('forwards score=true as a multipart field', async () => {
        mockPost.mockResolvedValueOnce({ data: { rich: {}, scores: [], topDomain: 'coding', topScore: 50 } });
        const file = new File(['%PDF'], 'r.pdf');
        await adminParseTestResume('k', file, { mode: 'rich', score: true });
        const [, body] = mockPost.mock.calls[0];
        expect(body.get('score')).toBe('true');
    });

    it('omits the score field when not requested', async () => {
        mockPost.mockResolvedValueOnce({ data: { rich: {} } });
        const file = new File(['%PDF'], 'r.pdf');
        await adminParseTestResume('k', file, { mode: 'rich' });
        const [, body] = mockPost.mock.calls[0];
        expect(body.has('score')).toBe(false);
    });
});

describe('adminPromoteResume', () => {
    beforeEach(() => {
        mockPost.mockReset();
    });

    it('POSTs JSON with rich+regex payload and admin key', async () => {
        mockPost.mockResolvedValueOnce({ data: { userId: 'u1', email: 'a@b.c', displayName: 'Alice', created: true } });
        const out = await adminPromoteResume('secret', {
            rich: { name: 'Alice', email: 'a@b.c' },
            regex: { Email: 'a@b.c' },
            displayName: 'Alice',
        });
        expect(mockPost).toHaveBeenCalledTimes(1);
        const [url, body, opts] = mockPost.mock.calls[0];
        expect(url).toBe('/api/v1/admin/resume/promote');
        expect(body.rich.email).toBe('a@b.c');
        expect(body.regex.Email).toBe('a@b.c');
        expect(body.displayName).toBe('Alice');
        expect(opts.headers['X-Admin-Key']).toBe('secret');
        expect(opts.headers['Content-Type']).toBe('application/json');
        expect(out).toEqual({ userId: 'u1', email: 'a@b.c', displayName: 'Alice', created: true });
    });

    it('omits rich/regex/displayName when not provided', async () => {
        mockPost.mockResolvedValueOnce({ data: { userId: 'u1', created: false } });
        await adminPromoteResume('k', { rich: { email: 'x@y.z' } });
        const [, body] = mockPost.mock.calls[0];
        expect(body.rich).toBeDefined();
        expect(body.regex).toBeUndefined();
        expect(body.displayName).toBeUndefined();
    });

    it('propagates server errors', async () => {
        mockPost.mockRejectedValueOnce(Object.assign(new Error('rejected'), { response: { status: 503 } }));
        await expect(adminPromoteResume('k', { regex: { Email: 'a@b.c' } })).rejects.toThrow('rejected');
    });
});

describe('adminReparseUserResume', () => {
    beforeEach(() => {
        mockPost.mockReset();
    });

    it('POSTs to the per-user reparse endpoint with X-Admin-Key', async () => {
        mockPost.mockResolvedValueOnce({ data: { written: 5, skipped: 1, errors: 0 } });
        const result = await adminReparseUserResume('secret-key', 'user_42', { force: false });

        expect(mockPost).toHaveBeenCalledTimes(1);
        const [url, body, opts] = mockPost.mock.calls[0];
        expect(url).toBe('/api/v1/admin/users/user_42/reparse-resume');
        expect(opts.params).toEqual({ force: false });
        expect(body).toBeUndefined();
        expect(opts.headers['X-Admin-Key']).toBe('secret-key');
        expect(result.written).toBe(5);
    });

    it('passes force=true through to the query', async () => {
        mockPost.mockResolvedValueOnce({ data: { written: 0, skipped: 0, errors: 0 } });
        await adminReparseUserResume('k', 'user_42', { force: true });
        const [, , opts] = mockPost.mock.calls[0];
        expect(opts.params.force).toBe(true);
    });

    it('URL-encodes the userId', async () => {
        mockPost.mockResolvedValueOnce({ data: {} });
        await adminReparseUserResume('k', 'user/42 weird');
        const [url] = mockPost.mock.calls[0];
        expect(url).toBe('/api/v1/admin/users/user%2F42%20weird/reparse-resume');
    });
});

describe('adminSearchUsers', () => {
    beforeEach(() => {
        mockGet.mockReset();
    });

    it('GETs the search endpoint with q + limit + admin key', async () => {
        mockGet.mockResolvedValueOnce({ data: { users: [{ userId: 'u1', displayName: 'Alice', email: 'a@x.com', hasResume: true }] } });

        const out = await adminSearchUsers('secret', 'ali', { limit: 10 });

        expect(mockGet).toHaveBeenCalledTimes(1);
        const [url, opts] = mockGet.mock.calls[0];
        expect(url).toBe('/api/v1/admin/users/search');
        expect(opts.headers['X-Admin-Key']).toBe('secret');
        expect(opts.params).toEqual({ q: 'ali', limit: 10 });
        expect(out).toEqual([{ userId: 'u1', displayName: 'Alice', email: 'a@x.com', hasResume: true }]);
    });

    it('defaults limit when omitted', async () => {
        mockGet.mockResolvedValueOnce({ data: { users: [] } });
        await adminSearchUsers('k', 'ali');
        const [, opts] = mockGet.mock.calls[0];
        expect(opts.params.limit).toBe(20);
    });

    it('returns [] when the BE returns nothing', async () => {
        mockGet.mockResolvedValueOnce({ data: {} });
        const out = await adminSearchUsers('k', 'ali');
        expect(out).toEqual([]);
    });
});
