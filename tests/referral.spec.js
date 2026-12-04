import { test, expect } from '@playwright/test';

test.describe('Referral System Flow', () => {

    test('should capture referral code from URL and store in localStorage', async ({ page }) => {
        const testCode = 'TEST_REF_123';
        await page.goto(`http://localhost:5173/?ref=${testCode}`);

        // Verify the referral code was saved to localStorage by App.jsx interception
        const storedCode = await page.evaluate(() => localStorage.getItem('referral_code'));
        expect(storedCode).toBe(testCode);
    });

    test('landing page should load successfully', async ({ page }) => {
        await page.goto('http://localhost:5173/');

        // Verify page title exists and an h1 is rendered
        await expect(page).toHaveTitle(/.+/);
        const heading = page.locator('h1').first();
        await expect(heading).toBeVisible();
    });

    test('referral code should persist across navigation on same session', async ({ page }) => {
        const testCode = 'PERSIST_TEST';

        // Land with ?ref= param
        await page.goto(`http://localhost:5173/?ref=${testCode}`);

        // Navigate away
        await page.goto('http://localhost:5173/');

        // Code should still be in localStorage
        const storedCode = await page.evaluate(() => localStorage.getItem('referral_code'));
        expect(storedCode).toBe(testCode);
    });

    test('page without ?ref param should not overwrite existing code', async ({ page }) => {
        // First set a code
        await page.goto('http://localhost:5173/?ref=ORIGINAL_CODE');
        const first = await page.evaluate(() => localStorage.getItem('referral_code'));
        expect(first).toBe('ORIGINAL_CODE');

        // Navigate to the same page WITHOUT a ref param —
        // the existing code in localStorage must NOT be cleared
        await page.goto('http://localhost:5173/');
        const second = await page.evaluate(() => localStorage.getItem('referral_code'));
        expect(second).toBe('ORIGINAL_CODE');
    });

});
