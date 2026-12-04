import { test, expect } from '@playwright/test';

// The landing hero carries one CTA per half of the product: "Start working"
// routes to the public jobs feed, "Browse datasets" to the datasets surface.
// (Before the datasets positioning, the secondary CTA was a second
// "Explore roles" button pointing at the same /explore route.)
// Reference: product feedback — Mercor parity for the primary CTA.

const APP_URL = process.env.APP_URL ?? 'http://localhost:5173';

test.describe('Landing CTAs (unauthenticated)', () => {
    test('Start working button navigates to /explore', async ({ page }) => {
        await page.goto(APP_URL);
        await page.getByRole('button', { name: /^Start working$/i }).click();
        await expect(page).toHaveURL(/\/explore(\?|$|#)/);
    });

    // Datasets page temporarily hidden (route commented out in App.jsx).
    test.skip('hero Browse datasets button navigates to /datasets', async ({ page }) => {
        await page.goto(APP_URL);
        await page.getByRole('button', { name: /^Browse datasets$/i }).first().click();
        await expect(page).toHaveURL(/\/datasets(\?|$|#)/);
    });

    test.skip('the two hero CTAs land on different routes', async ({ page, context }) => {
        await page.goto(APP_URL);
        await page.getByRole('button', { name: /^Start working$/i }).click();
        const jobsPath = new URL(page.url()).pathname;

        const page2 = await context.newPage();
        await page2.goto(APP_URL);
        await page2.getByRole('button', { name: /^Browse datasets$/i }).first().click();
        const datasetsPath = new URL(page2.url()).pathname;

        expect(jobsPath).toBe('/explore');
        expect(datasetsPath).toBe('/datasets');
    });
});
