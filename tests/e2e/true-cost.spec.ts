import { test, expect } from '@playwright/test';
import { resetDb, seedTransaction, seedSetting } from './helpers';

test.beforeEach(async () => {
  await resetDb();
});

test('true cost badge is hidden when no hourly rate is configured', async ({ page }) => {
  const now = new Date().toISOString().slice(0, 10);
  await seedTransaction({ amount: 50, description: 'Dinner', date: now, type: 'expense' });

  await page.goto('/transactions');
  await expect(page.getByTestId('true-cost-badge')).not.toBeVisible();
});

test('true cost shows correct hours for a $50 purchase at $20/hr', async ({ page }) => {
  await seedSetting('hourly_rate', '20');
  const now = new Date().toISOString().slice(0, 10);
  await seedTransaction({ amount: 50, description: 'Concert ticket', date: now, type: 'expense' });

  await page.goto('/transactions');

  // $50 / $20 = 2.5 hours = 2h 30m
  const badge = page.getByTestId('true-cost-badge').first();
  await expect(badge).toBeVisible();
  await expect(badge).toContainText('2h 30m of work');
});

test('true cost shows only minutes when purchase is less than one hour of work', async ({ page }) => {
  await seedSetting('hourly_rate', '30');
  const now = new Date().toISOString().slice(0, 10);
  // $10 / $30 = 20 minutes
  await seedTransaction({ amount: 10, description: 'Coffee', date: now, type: 'expense' });

  await page.goto('/transactions');
  const badge = page.getByTestId('true-cost-badge').first();
  await expect(badge).toBeVisible();
  await expect(badge).toContainText('20m of work');
});

test('true cost shows exactly 1h when $20 spent at $20/hr', async ({ page }) => {
  await seedSetting('hourly_rate', '20');
  const now = new Date().toISOString().slice(0, 10);
  await seedTransaction({ amount: 20, description: 'Lunch', date: now, type: 'expense' });

  await page.goto('/transactions');
  const badge = page.getByTestId('true-cost-badge').first();
  await expect(badge).toContainText('1h of work');
});

test('settings preview shows correct hours calculation before saving', async ({ page }) => {
  await page.goto('/settings');
  await page.getByTestId('input-hourly-rate').fill('25');

  // $100 / $25 = 4 hours
  const preview = page.getByTestId('hourly-rate-preview');
  await expect(preview).toContainText('4.0 hours');
});

test('dashboard monthly spending shows true cost badge after hourly rate is set', async ({ page }) => {
  await seedSetting('hourly_rate', '15');
  const now = new Date().toISOString().slice(0, 10);
  await seedTransaction({ amount: 45, description: 'Phone bill', date: now, type: 'expense' });

  await page.goto('/');
  // Stat card for expenses should have the badge
  const expenseStat = page.getByTestId('stat-expenses');
  await expect(expenseStat.getByTestId('true-cost-badge')).toBeVisible();
});
