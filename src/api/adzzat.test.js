import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mockGet, mockPost, interceptorCapture } = vi.hoisted(() => ({
    mockGet: vi.fn(),
    mockPost: vi.fn(),
    interceptorCapture: { errorHandler: null }
}));

vi.mock('axios', () => {
    return {
        default: {
            create: vi.fn(() => ({
                get: mockGet,
                post: mockPost,
                put: vi.fn(),
                patch: vi.fn(),
                delete: vi.fn(),
                interceptors: {
                    response: {
                        use: vi.fn((_success, errorFn) => {
                            interceptorCapture.errorHandler = errorFn;
                        }),
                    },
                },
            }))
        }
    };
});

import { checkUser, healthCheck, setUnauthorizedHandler } from './adzzat';

describe('adzzat api', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('healthCheck calls GET /health', async () => {
        mockGet.mockResolvedValueOnce({ data: { status: 'ok' } });
        const res = await healthCheck();
        expect(mockGet).toHaveBeenCalledWith('/health');
        expect(res).toEqual({ status: 'ok' });
    });

    it('checkUser calls POST /api/v1/user/check with auth header', async () => {
        mockPost.mockResolvedValueOnce({ data: { isExisting: true, token: 'jwt-abc', api_token: 'jwt-abc', expires_at: 1234567890 } });
        const res = await checkUser('test-token');
        expect(mockPost).toHaveBeenCalledWith('/api/v1/user/check', expect.any(Object), {
            headers: expect.objectContaining({
                Authorization: 'Bearer test-token',
                'Content-Type': 'application/json'
            })
        });
        expect(res).toEqual({ isExisting: true, api_token: 'jwt-abc', expires_at: 1234567890 });
    });

    it('checkUser maps backend isExisting and token (new user)', async () => {
        mockPost.mockResolvedValueOnce({ data: { isExisting: false, token: 'new-jwt', api_token: 'new-jwt', expires_at: 1234567890 } });
        const res = await checkUser('test-token');
        expect(res).toEqual({ isExisting: false, api_token: 'new-jwt', expires_at: 1234567890 });
    });

    describe('401 response interceptor', () => {
        const makeError = (status, url) => ({
            response: { status },
            config: { url },
        });

        beforeEach(() => {
            setUnauthorizedHandler(null);
        });

        it('fires onUnauthorized for a 401 on a user-auth route', async () => {
            const onUnauth = vi.fn();
            setUnauthorizedHandler(onUnauth);

            const err = makeError(401, '/api/v1/user/profile');
            await expect(interceptorCapture.errorHandler(err)).rejects.toBe(err);

            expect(onUnauth).toHaveBeenCalledTimes(1);
        });

        it('does NOT fire onUnauthorized for a 401 on an admin route', async () => {
            // Regression test: wrong admin passcode used to kick the user out
            // of the whole app because admin 401s hit the same global handler
            // as expired JWTs. Admin login screen handles its own 401 via
            // local setError('Invalid passcode').
            const onUnauth = vi.fn();
            setUnauthorizedHandler(onUnauth);

            const err = makeError(401, '/api/v1/admin/jobs?limit=1');
            await expect(interceptorCapture.errorHandler(err)).rejects.toBe(err);

            expect(onUnauth).not.toHaveBeenCalled();
        });

        it('does NOT fire onUnauthorized for a 403 on admin logo upload', async () => {
            const onUnauth = vi.fn();
            setUnauthorizedHandler(onUnauth);

            const err = makeError(403, '/api/v1/admin/jobs/logos');
            await expect(interceptorCapture.errorHandler(err)).rejects.toBe(err);

            expect(onUnauth).not.toHaveBeenCalled();
        });

        it('still rejects so local try/catch blocks receive the error', async () => {
            setUnauthorizedHandler(vi.fn());
            const err = makeError(401, '/api/v1/admin/jobs');
            await expect(interceptorCapture.errorHandler(err)).rejects.toBe(err);
        });
    });

    it('checkUser retries on ECONNABORTED', async () => {
        vi.useFakeTimers();
        const networkErr = new Error('timeout');
        networkErr.code = 'ECONNABORTED';

        mockPost
            .mockRejectedValueOnce(networkErr)
            .mockResolvedValueOnce({ data: { isExisting: true, token: 'jwt-xyz', api_token: 'jwt-xyz', expires_at: 1234567890 } });

        const promise = checkUser('test-token');
        await vi.advanceTimersByTimeAsync(1000);
        const res = await promise;
        vi.useRealTimers();

        expect(mockPost).toHaveBeenCalledTimes(2);
        expect(res).toEqual({ isExisting: true, api_token: 'jwt-xyz', expires_at: 1234567890 });
    });
});
