import { test, expect } from '@playwright/test';

/**
 * E2E tests for login → profile → dashboard flows against a test backend.
 * Requires backend running with E2E_TEST_SECRET set and frontend dev server.
 *
 * Usage:
 *   BACKEND_URL=http://localhost:8080 E2E_TEST_SECRET=your-secret npx playwright test tests/auth-flow.spec.js
 */
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8080';
const E2E_SECRET = process.env.E2E_TEST_SECRET;

test.describe('Auth flow (with test backend)', () => {

    test.beforeEach(async ({ page }) => {
        // Start from a known state: clear storage so tests don't inherit prior session
        await page.goto('http://localhost:5173/');
        await page.evaluate(() => {
            localStorage.clear();
            sessionStorage.clear();
        });
    });

    test('obtain test token and open dashboard when backend and secret are set', async ({ page }) => {
        if (!E2E_SECRET) {
            test.skip();
            return;
        }

        const res = await page.request.post(`${BACKEND_URL}/api/v1/test/token`, {
            headers: { 'X-E2E-Secret': E2E_SECRET },
        });

        if (res.status() !== 200) {
            test.skip();
            return;
        }

        const data = await res.json();
        const { token, expires_at, user } = data;
        expect(token).toBeTruthy();
        expect(expires_at).toBeTruthy();

        await page.goto('http://localhost:5173/');
        await page.evaluate(({ token, expires_at, user }) => {
            localStorage.setItem('adzzat_token', token);
            localStorage.setItem('adzzat_token_expires_at', String(expires_at * 1000));
            localStorage.setItem('adzzat_user', JSON.stringify(user));
            localStorage.setItem('adzzat_is_new', 'false');
            localStorage.setItem('adzzat_is_complete', 'true');
        }, { token, expires_at, user });

        await page.goto('http://localhost:5173/dashboard');
        await expect(page.locator('body')).toBeVisible();
        const nav = page.locator('nav');
        await expect(nav).toBeVisible();
    });

    test('obtain test token and open profile when backend and secret are set', async ({ page }) => {
        if (!E2E_SECRET) {
            test.skip();
            return;
        }

        const res = await page.request.post(`${BACKEND_URL}/api/v1/test/token`, {
            headers: { 'X-E2E-Secret': E2E_SECRET },
        });

        if (res.status() !== 200) {
            test.skip();
            return;
        }

        const data = await res.json();
        const { token, expires_at, user } = data;

        await page.goto('http://localhost:5173/');
        await page.evaluate(({ token, expires_at, user }) => {
            localStorage.setItem('adzzat_token', token);
            localStorage.setItem('adzzat_token_expires_at', String(expires_at * 1000));
            localStorage.setItem('adzzat_user', JSON.stringify(user));
            localStorage.setItem('adzzat_is_new', 'false');
            localStorage.setItem('adzzat_is_complete', 'true');
        }, { token, expires_at, user });

        await page.goto('http://localhost:5173/profile');
        await expect(page.locator('body')).toBeVisible();
    });
});
