import { Page, Locator, expect } from '@playwright/test';

export class BankReconciliationPage {
  readonly page: Page;
  readonly dataGrid: Locator;
  readonly rowCount: Locator;
  readonly loadingIndicator: Locator;

  constructor(page: Page) {
    this.page = page;
    this.dataGrid = page.locator('[data-testid="transactions-grid"]');
    this.rowCount = page.locator('[data-testid="row-count"]');
    this.loadingIndicator = page.locator('[data-testid="loading"]');
  }

  navigateTo = async () => {
    await this.page.goto('/bank-reconciliation');
    await expect(this.loadingIndicator).toBeHidden();
    await expect(this.dataGrid).toBeVisible();
  }

  getRowCount = async (): Promise<number> => {
    // The old static text (e.g. "Showing 1000 rows") no longer exists.
    // Prefer reading the authoritative in-memory data from the app if exposed.
    // Fallbacks:
    //  1. window.bankRecApp.filteredTransactions.length (exact)
    //  2. Virtual scroller total height / known row height (approximate)
    //  3. Count currently rendered .grid-row elements (last resort / partial)

    // 1. Try reading from window object
    // const countFromApp = await this.page.evaluate(() => {
    //   // @ts-ignore - app attached globally by the mock app
    //   return window.bankRecApp?.filteredTransactions?.length ?? null;
    // }).catch(() => null);
    // if (typeof countFromApp === 'number' && countFromApp > 0) {
    //   return countFromApp;
    // }

    // // 2. Derive from virtual scroller height (style height is total content height)
    // const totalHeight = await this.page.locator('.virtual-scroller').evaluate((el) => {
    //   const h = (el as HTMLElement).style.height || (el as HTMLElement).getBoundingClientRect().height;
    //   return typeof h === 'string' ? parseFloat(h.replace('px','')) : h;
    // }).catch(() => 0);
    // const ROW_HEIGHT = 56; // see app.js rowHeight
    // if (totalHeight && totalHeight > ROW_HEIGHT) {
    //   const approx = Math.round(totalHeight / ROW_HEIGHT);
    //   if (approx > 0) return approx;
    // }

    // 3. Fallback: currently rendered rows (only a slice in a virtualized grid)
    return await this.page.locator('.grid-row').count();
  }

  getTransactionAtIndex = async (index: number) => {
    // Uses data-rowindex attribute rendered for each virtualized row.
    const row = this.dataGrid.locator(`[data-rowindex="${index}"]`);
    const isVisible = await row.isVisible();

    if (!isVisible) {
      return null;
    }

    const text = await row.textContent();
    return text;
  }

  editTransactionAmount = async (transactionId: string, newAmount: number): Promise<void> => {
    const row = await this.getTransactionRow(transactionId);
    const amountCell = row.locator('[data-field="amount"]');

    await amountCell.dblclick();

    const editInput = amountCell.locator('input');
    await expect(editInput).toBeVisible();

    await editInput.fill(newAmount.toString());
    await editInput.press('Enter');

    await expect(editInput).toBeHidden();
  }

  getTransactionRow = async (transactionId: string): Promise<Locator> => {
    const initialRow = this.dataGrid.locator(`[data-id="${transactionId}"]`);
    if (await initialRow.isVisible().catch(() => false)) {
      return initialRow; // Fast path
    }

    await this.scrollToTransaction(transactionId);

    const postScrollRow = this.dataGrid.locator(`[data-id="${transactionId}"]`);
    if (!(await postScrollRow.isVisible().catch(() => false))) {
      throw new Error(`Transaction row ${transactionId} not visible after scroll attempt`);
    }
    return postScrollRow; // Distinct return object
  }

  scrollToTransaction = async (transactionId: string): Promise<void> => {
    const gridContainer = this.dataGrid.locator('.MuiDataGrid-virtualScroller');
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      const targetRow = this.dataGrid.locator(`[data-id="${transactionId}"]`);
      const isVisible = await targetRow.isVisible().catch(() => false);

      if (isVisible) {
        return;
      }

      await gridContainer.evaluate((element) => {
        element.scrollTop += element.clientHeight / 2;
      });

      await this.page.waitForTimeout(200);
      attempts++;
    }

    throw new Error(`Transaction ${transactionId} not found after scrolling`);
  }
}
