import { test, expect } from '@playwright/test';

test('has title and landing page content', async ({ page }) => {
    await page.goto('http://localhost:5173');

    // Page must have a non-empty title
    const title = await page.title();
    expect(title.length).toBeGreaterThan(0);

    // An h1 must be visible on the landing page
    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible();
});

test('navbar renders and shows auth or logo', async ({ page }) => {
    await page.goto('http://localhost:5173');

    const authArea = page.locator('nav').last();
    await expect(authArea).toBeVisible();

    await expect(page.locator('nav img[alt="Adzzat Logo"]')).toBeVisible();
});
