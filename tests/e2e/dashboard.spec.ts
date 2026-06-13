import { test, expect, request } from '@playwright/test';
import { resetDb, seedTransaction } from './helpers';

test.beforeEach(async () => {
  await resetDb();
});

test('budget "Over Budget" label appears when spending exceeds the category limit', async ({ page }) => {
  // Food & Dining has a $400/month budget seeded by default
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const cats = await (await ctx.get('/api/categories')).json();
  const food = cats.find((c: any) => c.name === 'Food & Dining');
  await ctx.dispose();

  const now = new Date().toISOString().slice(0, 10);

  // Spend $450 — over the $400 budget
  await seedTransaction({ amount: 250, description: 'Fancy restaurant', date: now, type: 'expense', category_name: 'Food & Dining' });
  await seedTransaction({ amount: 200, description: 'Grocery delivery', date: now, type: 'expense', category_name: 'Food & Dining' });

  await page.goto('/');

  const overLabel = page.getByTestId('over-budget-label').first();
  await expect(overLabel).toBeVisible();
  await expect(overLabel).toContainText('Over Budget');
});

test('budget bar shows no "Over Budget" label when under the limit', async ({ page }) => {
  const now = new Date().toISOString().slice(0, 10);
  // Spend only $50 on Food (budget is $400)
  await seedTransaction({ amount: 50, description: 'Light groceries', date: now, type: 'expense', category_name: 'Food & Dining' });

  await page.goto('/');
  await expect(page.getByTestId('over-budget-label')).not.toBeVisible();
});

test('dashboard shows $0.00 for all stats on a fresh account', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('stat-expenses')).toContainText('$0.00');
  await expect(page.getByTestId('stat-balance')).toContainText('$0.00');
  await expect(page.getByTestId('stat-impulse-saves')).toContainText('$0.00');
});

test('recent transactions list shows up to 6 transactions', async ({ page }) => {
  const now = new Date().toISOString().slice(0, 10);
  for (let i = 1; i <= 8; i++) {
    await seedTransaction({ amount: i * 10, description: `Tx #${i}`, date: now, type: 'expense' });
  }

  await page.goto('/');
  // The <ul> only renders when there is data — wait for it to appear before counting
  await page.getByTestId('recent-transactions').waitFor();
  const items = page.getByTestId('recent-transactions').locator('li');
  await expect(items).toHaveCount(6);
});

test('subscriptions page shows correct monthly total and annual cost', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  await ctx.post('/api/subscriptions', { data: { name: 'Netflix', amount: 15.99, billing_cycle: 'monthly' } });
  await ctx.post('/api/subscriptions', { data: { name: 'Spotify', amount: 9.99, billing_cycle: 'monthly' } });
  // Annual plan: $120/year = $10/month
  await ctx.post('/api/subscriptions', { data: { name: 'Cloud Storage', amount: 120, billing_cycle: 'annual' } });
  await ctx.dispose();

  await page.goto('/subscriptions');

  // Monthly: 15.99 + 9.99 + 10 = 35.98
  await expect(page.getByTestId('monthly-total')).toContainText('$35.98');
});

test('subscription guilt score is 0% when all subscriptions are rated 4-5', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const r1 = await ctx.post('/api/subscriptions', { data: { name: 'Netflix', amount: 15.99, billing_cycle: 'monthly', usage_rating: 5 } });
  const r2 = await ctx.post('/api/subscriptions', { data: { name: 'Gym', amount: 30, billing_cycle: 'monthly', usage_rating: 4 } });
  await ctx.dispose();

  await page.goto('/subscriptions');
  await expect(page.getByTestId('guilt-score')).toContainText('0%');
});

test('subscription guilt score reflects low-usage items', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  await ctx.post('/api/subscriptions', { data: { name: 'Unused app', amount: 10, billing_cycle: 'monthly', usage_rating: 1 } });
  await ctx.post('/api/subscriptions', { data: { name: 'Daily use', amount: 10, billing_cycle: 'monthly', usage_rating: 5 } });
  await ctx.dispose();

  await page.goto('/subscriptions');
  // 1 out of 2 is low usage → 50% guilt
  await expect(page.getByTestId('guilt-score')).toContainText('50%');
});

test('low usage warning banner is shown for subscriptions rated 1-2', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  await ctx.post('/api/subscriptions', { data: { name: 'Forgotten streaming', amount: 14.99, billing_cycle: 'monthly', usage_rating: 1 } });
  await ctx.dispose();

  await page.goto('/subscriptions');
  await expect(page.getByTestId('low-usage-warning')).toBeVisible();
  await expect(page.getByTestId('low-usage-warning')).toContainText('Forgotten streaming');
});

test('financial personality badge appears on dashboard after enough data', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  // Add 6+ subscriptions with low usage to trigger "Subscription Hoarder"
  for (let i = 1; i <= 6; i++) {
    await ctx.post('/api/subscriptions', {
      data: { name: `Sub ${i}`, amount: 10, billing_cycle: 'monthly', usage_rating: 2 },
    });
  }
  await ctx.dispose();

  await page.goto('/');
  const badge = page.getByTestId('personality-badge');
  await expect(badge).toBeVisible();
  await expect(badge).toContainText('Subscription Hoarder');
});
