import { test, expect } from '@playwright/test';
import { resetDb, seedTransaction } from './helpers';

test.beforeEach(async () => {
  await resetDb();
});

test('adds an expense and it appears in the list with correct amount', async ({ page }) => {
  await page.goto('/transactions');
  await page.getByTestId('add-transaction-btn').click();
  await page.getByTestId('transaction-modal').waitFor();

  await page.getByTestId('input-amount').fill('47.50');
  await page.getByTestId('input-description').fill('Trader Joe grocery run');
  // Leave date at its default (today) so the transaction appears in the current-month filter
  await page.getByTestId('type-expense').click();
  await page.getByTestId('submit-transaction').click();

  await page.getByTestId('transaction-modal').waitFor({ state: 'hidden' });

  const list = page.getByTestId('transaction-list');
  await expect(list).toContainText('Trader Joe grocery run');
  await expect(list).toContainText('-$47.50');
});

test('adds an income transaction and it shows as positive in green', async ({ page }) => {
  await page.goto('/transactions');
  await page.getByTestId('add-transaction-btn').click();
  await page.getByTestId('transaction-modal').waitFor();

  await page.getByTestId('type-income').click();
  await page.getByTestId('input-amount').fill('2400');
  await page.getByTestId('input-description').fill('Freelance invoice #42');
  // Leave date at its default (today) so the transaction appears in the current-month filter
  await page.getByTestId('submit-transaction').click();

  await page.getByTestId('transaction-modal').waitFor({ state: 'hidden' });

  const list = page.getByTestId('transaction-list');
  await expect(list).toContainText('Freelance invoice #42');
  await expect(list).toContainText('+$2,400.00');
});

test('deletes a transaction and it is removed from the list', async ({ page }) => {
  // Use today's date so the transaction appears under the current-month default filter
  const now = new Date().toISOString().slice(0, 10);
  const tx = await seedTransaction({
    amount: 29.99,
    description: 'Monthly parking',
    date: now,
    type: 'expense',
  });

  await page.goto('/transactions');
  const row = page.getByTestId(`transaction-row-${tx.id}`);
  await expect(row).toBeVisible();

  page.on('dialog', d => d.accept());
  await page.getByTestId(`delete-${tx.id}`).click();

  await expect(row).not.toBeVisible();
});

test('header summary shows correct expense total for two transactions', async ({ page }) => {
  const now = new Date().toISOString().slice(0, 10);
  await seedTransaction({ amount: 60, description: 'A', date: now, type: 'expense' });
  await seedTransaction({ amount: 40, description: 'B', date: now, type: 'expense' });

  await page.goto('/transactions');
  // The subtitle shows "X spent · Y earned"
  await expect(page.locator('p').filter({ hasText: /\$100\.00 spent/ })).toBeVisible();
});

test('filtering by category only shows matching transactions', async ({ page }) => {
  const now = new Date().toISOString().slice(0, 10);
  const food = await seedTransaction({ amount: 30, description: 'Chipotle', date: now, type: 'expense', category_name: 'Food & Dining' });
  const transport = await seedTransaction({ amount: 15, description: 'Uber', date: now, type: 'expense', category_name: 'Transportation' });

  await page.goto('/transactions');

  // Both visible initially
  await expect(page.getByTestId(`transaction-row-${food.id}`)).toBeVisible();
  await expect(page.getByTestId(`transaction-row-${transport.id}`)).toBeVisible();

  // Filter to Transportation
  const catSelect = page.getByTestId('filter-category');
  await catSelect.selectOption({ label: 'Transportation' });

  await expect(page.getByTestId(`transaction-row-${transport.id}`)).toBeVisible();
  await expect(page.getByTestId(`transaction-row-${food.id}`)).not.toBeVisible();
});

test('net balance on dashboard reflects income minus expenses', async ({ page }) => {
  const now = new Date().toISOString().slice(0, 10);
  await seedTransaction({ amount: 3000, description: 'Salary', date: now, type: 'income' });
  await seedTransaction({ amount: 800, description: 'Rent', date: now, type: 'expense' });
  await seedTransaction({ amount: 200, description: 'Groceries', date: now, type: 'expense' });

  await page.goto('/');

  // Net = 3000 - 800 - 200 = 2000
  const balanceStat = page.getByTestId('stat-balance');
  await expect(balanceStat).toContainText('$2,000.00');
});
