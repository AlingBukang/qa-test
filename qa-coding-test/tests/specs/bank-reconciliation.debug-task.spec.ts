import { test, expect } from '@playwright/test';
import { BankReconciliationPage } from '../pages/bank-reconciliation.page';

/**
 * Debugging Mini-Challenge (Target: ~10 minutes)
 * ---------------------------------------------
 * This test contains a handful of SMALL, INTENTIONAL ISSUES a candidate should spot & fix:
 *  1. Redundant navigation / missing proper wait semantics.
 *  2. Wrong way of validating total rows in a virtualized grid (using visible DOM rows).
 *  3. Partial search + strict single-row expectation (flaky / wrong).
 *  4. Editing cell then asserting immediately (race with async re-render/formatting).
 *  5. Re-finding a row using a non-unique substring.
 *
 * Goal for candidate: Stabilize it so it passes consistently WITHOUT removing meaningful assertions.
 * (Bonus) Add defensive waits & better selectors; use provided page object helpers.
 */

test.describe('Bank Reconciliation - Debug Task', () => {
  test('debug me: load, count, search, edit', async ({ page }) => {
  const bankPage = new BankReconciliationPage(page); // (Used below for an unused helper call intentionally)

  // INTENTIONAL: navigateTo would be cleaner; here we do raw goto + rely on implicit loading.
  await page.goto('/bank-reconciliation');

    // POTENTIAL FLAKE: We assume grid rows exist immediately after goto.
  const firstDomRow = page.locator('.grid-row').first();
  // Touch helper so variable isn't flagged as unused (candidate can refactor):
  const _initialCountPromise = bankPage.getRowCount(); // not awaited intentionally
    // This might time out sporadically if virtualization not yet rendered.
    await expect(firstDomRow).toBeVisible();

  // INTENTIONAL ISSUE: Counting DOM rows in a virtualized grid only gives the visible slice.
  // Better approach: use bankPage.getRowCount() (candidate task).
    const visibleRowCount = await page.locator('.grid-row').count();
    // Weak expectation: expecting at least 50 visible rows (often false because only ~10).
    await expect.poll(async () => visibleRowCount).toBeGreaterThan(50); // <-- Should fail / be fixed.

    // SEARCH STEP
    // Grab ID text from first row (risky if row reused / virtualization re-renders).
    const capturedId = (await firstDomRow.locator('[data-field="id"]').innerText()).trim();
  // INTENTIONAL: Partial ID search below likely matches more than one row.
  await page.getByTestId('search-transactions').fill(capturedId.slice(0, 5)); // Partial search (may match multiple)
  // INTENTIONAL FLAKE: Expects exactly one, but partial search can yield >1.
    const filteredRows = page.locator('.grid-row');
    await expect(filteredRows).toHaveCount(1); // <-- Likely fails; candidate should refine search or assertion.

    // EDIT AMOUNT
    // Pick first (filtered?) row again.
    const rowForEdit = page.locator('.grid-row').first();
    const amountCell = rowForEdit.locator('[data-field="amount"]');
    await amountCell.dblclick();
    const input = amountCell.locator('input');
    await input.fill('7777.55');
    await input.press('Enter');

  // INTENTIONAL RACE: Immediately asserting text without waiting for async formatting/blur handling.
    await expect(amountCell).toContainText('7777'); // Could intermittently miss if formatting not applied yet.

    // SCROLL AWAY & BACK to check persistence (virtualization re-mount risk)
    const scroller = page.locator('#grid-body');
    await scroller.evaluate(el => { el.scrollTop = 1200; });
    await page.waitForTimeout(60);
    await scroller.evaluate(el => { el.scrollTop = 0; });

  // RE-LOCATE row via ID SUBSTRING (non-unique risk introduced by earlier partial search & scroll).
  const possiblyDifferentRow = page.locator('.grid-row', { hasText: capturedId }).first();
  // INTENTIONAL: Could match wrong row if substring not unique.
    await expect(possiblyDifferentRow.locator('[data-field="amount"]')).toContainText('7777');

  // CLEANUP: Clear search so subsequent tests (if any) are not affected.
    await page.getByTestId('search-transactions').fill('');
  });
});
