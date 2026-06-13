import { test, expect, request } from '@playwright/test';
import { resetDb, seedTransaction } from './helpers';

test.beforeEach(async () => {
  await resetDb();
});

test('a transaction from yesterday appears in the pending ratings list', async ({ page }) => {
  const yesterday = new Date(Date.now() - 86_400_000 * 2).toISOString().slice(0, 10);
  await seedTransaction({
    amount: 75,
    description: 'Impulse Amazon order',
    date: yesterday,
    type: 'expense',
  });

  await page.goto('/regret');
  await expect(page.getByTestId('pending-ratings')).toContainText('Impulse Amazon order');
});

test('today\'s transactions do NOT appear in pending (must wait 1 day)', async ({ page }) => {
  const today = new Date().toISOString().slice(0, 10);
  await seedTransaction({
    amount: 20,
    description: 'Coffee today',
    date: today,
    type: 'expense',
  });

  await page.goto('/regret');
  await expect(page.getByTestId('pending-ratings')).not.toContainText('Coffee today');
});

test('rating a transaction as 1 star marks it as regretted', async ({ page }) => {
  const yesterday = new Date(Date.now() - 86_400_000 * 2).toISOString().slice(0, 10);
  const tx = await seedTransaction({
    amount: 200,
    description: 'Regrettable splurge',
    date: yesterday,
    type: 'expense',
  });

  await page.goto('/regret');
  const card = page.getByTestId(`rating-card-${tx.id}`);
  await card.getByTestId('star-1').click();
  await card.getByTestId(`submit-rating-${tx.id}`).click();

  // Card should disappear from pending after rating
  await expect(card).not.toBeVisible();

  // Check history tab
  await page.getByTestId('tab-history').click();
  const history = page.getByTestId('regret-history');
  await expect(history).toContainText('Regrettable splurge');
  await expect(history).toContainText('Regretted');
});

test('rating a transaction as 5 stars marks it as worth it', async ({ page }) => {
  const past = new Date(Date.now() - 86_400_000 * 3).toISOString().slice(0, 10);
  const tx = await seedTransaction({
    amount: 50,
    description: 'Great concert',
    date: past,
    type: 'expense',
  });

  await page.goto('/regret');
  const card = page.getByTestId(`rating-card-${tx.id}`);
  await card.getByTestId('star-5').click();
  await card.getByTestId(`submit-rating-${tx.id}`).click();

  // Wait for the card to leave the pending list before switching tabs
  // (ensures the mutation + cache invalidation completed before we check history)
  await expect(card).not.toBeVisible();

  await page.getByTestId('tab-history').click();
  await expect(page.getByTestId('regret-history')).toContainText('Worth it');
});

test('category regret score shows 100% for a category where all ratings are 1 star', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });

  // Get food category id
  const cats = await (await ctx.get('/api/categories')).json();
  const food = cats.find((c: any) => c.name === 'Food & Dining');

  const past = new Date(Date.now() - 86_400_000 * 5).toISOString().slice(0, 10);

  // Two food transactions, both rated 1 star
  const r1 = await ctx.post('/api/transactions', { data: { amount: 30, description: 'Greasy takeout', date: past, type: 'expense', category_id: food.id } });
  const r2 = await ctx.post('/api/transactions', { data: { amount: 25, description: 'Bad fast food', date: past, type: 'expense', category_id: food.id } });
  const tx1 = await r1.json();
  const tx2 = await r2.json();

  await ctx.post('/api/regret', { data: { transaction_id: tx1.id, rating: 1 } });
  await ctx.post('/api/regret', { data: { transaction_id: tx2.id, rating: 1 } });
  await ctx.dispose();

  await page.goto('/regret');
  await page.getByTestId('tab-scores').click();

  const foodScore = page.getByTestId('score-Food & Dining');
  await expect(foodScore).toBeVisible();
  // 100% regret rate
  await expect(page.getByTestId('regret-pct-Food & Dining')).toContainText('100%');
});

test('category regret score shows 50% when half of ratings are 1-2 stars', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const cats = await (await ctx.get('/api/categories')).json();
  const ent = cats.find((c: any) => c.name === 'Entertainment');

  const past = new Date(Date.now() - 86_400_000 * 4).toISOString().slice(0, 10);

  const r1 = await ctx.post('/api/transactions', { data: { amount: 20, description: 'Bad movie', date: past, type: 'expense', category_id: ent.id } });
  const r2 = await ctx.post('/api/transactions', { data: { amount: 20, description: 'Great show', date: past, type: 'expense', category_id: ent.id } });
  const tx1 = await r1.json();
  const tx2 = await r2.json();

  await ctx.post('/api/regret', { data: { transaction_id: tx1.id, rating: 1 } }); // regretted
  await ctx.post('/api/regret', { data: { transaction_id: tx2.id, rating: 5 } }); // worth it
  await ctx.dispose();

  await page.goto('/regret');
  await page.getByTestId('tab-scores').click();

  await expect(page.getByTestId('regret-pct-Entertainment')).toContainText('50%');
});

test('regret score on dashboard updates after rating transactions', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const past = new Date(Date.now() - 86_400_000 * 2).toISOString().slice(0, 10);

  // 2 transactions, 1 regretted → 50% regret score
  const r1 = await ctx.post('/api/transactions', { data: { amount: 10, description: 'Waste of money', date: past, type: 'expense' } });
  const r2 = await ctx.post('/api/transactions', { data: { amount: 10, description: 'Worth every cent', date: past, type: 'expense' } });
  const tx1 = await r1.json();
  const tx2 = await r2.json();
  await ctx.post('/api/regret', { data: { transaction_id: tx1.id, rating: 2 } });
  await ctx.post('/api/regret', { data: { transaction_id: tx2.id, rating: 5 } });
  await ctx.dispose();

  await page.goto('/');
  await expect(page.getByTestId('stat-regret-score')).toContainText('50%');
});
