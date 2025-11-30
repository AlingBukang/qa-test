import { test, expect } from '@playwright/test';
import { BankReconciliationPage } from '../pages/bank-reconciliation.page';

test.describe('Bank Reconciliation - Basic Testing', () => {
  
  test('should display bank transactions correctly', async ({ page }) => {
    const bankPage = new BankReconciliationPage(page);
    
    // TODO: Implement this test
    // 1. Navigate to the bank reconciliation page
    // 2. Verify the page loads correctly  
    // 3. Check that transactions are displayed
    // 4. Verify row count shows correct number
    
    // Example assertions you might use:
    // await expect(bankPage.dataGrid).toBeVisible();
    // await expect(bankPage.rowCount).toContainText('1000');
  });

  test('expert challenge - capture, search, edit, filter, virtualization', async ({ page }) => {
    const bankPage = new BankReconciliationPage(page);

    await test.step('Navigate & wait for initial rows', async () => {
      await bankPage.navigateTo();
      // Wait for at least one rendered virtualized row
      await expect(page.locator('.grid-row').first()).toBeVisible();
    });

    // Capture data from the first two distinct rows for later assertions
    const firstRow = page.locator('.grid-row').nth(0);
    const secondRow = page.locator('.grid-row').nth(1);
    const firstId = (await firstRow.locator('[data-field="id"]').innerText()).trim();
    const firstStatus = (await firstRow.locator('[data-field="status"]').innerText()).trim().toLowerCase();
    const firstCurrency = (await firstRow.locator('[data-field="currency"]').innerText()).trim();
    const secondStatus = (await secondRow.locator('[data-field="status"]').innerText()).trim().toLowerCase();

    await test.step('Search for captured first ID & validate narrowed result', async () => {
      const searchInput = page.getByTestId('search-transactions');
      await searchInput.fill(firstId);
      const row = page.locator('.grid-row', { hasText: firstId }).first();
      await expect(row).toBeVisible();
      await expect(row.locator('[data-field="status"]')).toContainText(firstStatus);
      await expect(row.locator('[data-field="currency"]')).toHaveText(firstCurrency);
    });

    await test.step('Edit amount in-place & verify persistence after virtual scroll', async () => {
      const targetRow = page.locator('.grid-row', { hasText: firstId }).first();
      const amountCell = targetRow.locator('[data-field="amount"]');
      await amountCell.dblclick();
      const input = amountCell.locator('input');
      await expect(input).toBeVisible();
      const newAmountInt = Math.floor(Math.random() * 4000) + 5000; // 5000-8999
      await input.fill(`${newAmountInt}.00`);
      await input.press('Enter');
      await expect(input).toBeHidden();
      await expect(amountCell).toContainText(newAmountInt.toString());
      // Force virtualization re-render by scrolling away & back
      const gridBody = page.locator('#grid-body');
      await gridBody.evaluate(el => { el.scrollTop = 1200; });
      await page.waitForTimeout(120);
      await gridBody.evaluate(el => { el.scrollTop = 0; });
      const refreshed = page.locator('.grid-row', { hasText: firstId }).first().locator('[data-field="amount"]');
      await expect(refreshed).toContainText(newAmountInt.toString());
    });

    await test.step('Apply filter for first row status (and include second status if different) then validate', async () => {
      // Clear search first
      await page.getByTestId('search-transactions').fill('');
      await page.getByTestId('filter-button').click();
      // Ensure menu visible
      const statuses = new Set([firstStatus, secondStatus]);
      for (const status of statuses) {
        const checkbox = page.getByTestId(`status-${status}`);
        if (await checkbox.isVisible()) {
          await checkbox.check();
        }
      }
      await page.getByTestId('apply-filter').click();
      const allowed = Array.from(statuses);
      const gridBody = page.locator('#grid-body');
      for (let i = 0; i < 3; i++) {
        const visibleRows = page.locator('.grid-row');
        const count = await visibleRows.count();
        for (let r = 0; r < count; r++) {
          const statusText = (await visibleRows.nth(r).locator('[data-field="status"]').innerText()).trim().toLowerCase();
          expect(allowed).toContain(statusText);
        }
        await gridBody.evaluate(el => { el.scrollTop += 400; });
        await page.waitForTimeout(80);
      }
    });

    await test.step('Negative search shows no data overlay', async () => {
      const searchInput = page.getByTestId('search-transactions');
      await searchInput.fill('___NO_MATCH___');
      await expect(page.locator('#no-data-overlay')).toBeVisible();
    });
  });

  test('debug me: load, count, search, edit', async ({ page }) => {
    const bankPage = new BankReconciliationPage(page);

    // LOAD STEP
    await page.goto('/bank-reconciliation');
    const firstDomRow = page.locator('.grid-row').first();
    const _initialCountPromise = bankPage.getRowCount();
    await expect(firstDomRow).toBeVisible();

    // COUNT STEP
    const visibleRowCount = await page.locator('.grid-row').count();
    await expect.poll(async () => visibleRowCount).toBeGreaterThan(50);

    // SEARCH STEP
    const capturedId = (await firstDomRow.locator('[data-field="id"]').innerText()).trim();
    await page.getByTestId('search-transactions').fill(capturedId.slice(0, 5));
    const filteredRows = page.locator('.grid-row');
    await expect(filteredRows).toHaveCount(1);

    // EDIT AMOUNT
    const rowForEdit = page.locator('.grid-row').first();
    const amountCell = rowForEdit.locator('[data-field="amount"]');
    await amountCell.dblclick();
    const input = amountCell.locator('input');
    await input.fill('7777.55');
    await input.press('Enter');
    await expect(amountCell).toContainText('7777');
  });
});
