import { test, expect, request } from '@playwright/test';
import { resetDb } from './helpers';

test.beforeEach(async () => {
  await resetDb();
});

test('newly added wishlist item appears in cooling period with a countdown timer', async ({ page }) => {
  await page.goto('/impulse-guard');
  await page.getByTestId('add-impulse-btn').click();

  await page.getByTestId('wishlist-amount').fill('129.99');
  await page.getByTestId('wishlist-description').fill('New wireless headphones');
  await page.getByTestId('submit-impulse').click();

  const items = page.getByTestId('pending-impulse-items');
  await expect(items).toContainText('New wireless headphones');
  await expect(items).toContainText('$129.99');

  // Timer should show hours remaining (item just added so ~48h left)
  const timer = items.getByTestId('countdown-timer').first();
  await expect(timer).toContainText('remaining');
});

test('resisting an impulse item moves it to history and increments money saved', async ({ page }) => {
  // Seed a wishlist item with an unlock_at in the past so it's already unlocked
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const res = await ctx.post('/api/wishlist', {
    data: { amount: 85, description: 'Impulse book haul', unlock_at: new Date(Date.now() - 1000).toISOString() },
  });
  const item = await res.json();
  // Manually set unlock_at to past by re-seeding via direct DB is not available in E2E;
  // instead we test the resist path directly since the button is always enabled
  await ctx.dispose();

  await page.goto('/impulse-guard');

  // Money saved should be $0 before resisting
  await expect(page.getByTestId('impulse-money-saved')).toContainText('$0.00');

  // Resist the item
  await page.getByTestId(`resist-${item.id}`).click();

  // Item moves to history with "Resisted" badge
  const resolved = page.getByTestId('resolved-impulse-items');
  await expect(resolved).toContainText('Impulse book haul');
  await expect(page.getByTestId(`item-status-${item.id}`)).toContainText('Resisted');

  // Stats update
  await expect(page.getByTestId('impulse-saves-count')).toContainText('1');
  await expect(page.getByTestId('impulse-money-saved')).toContainText('$85.00');
});

test('converting a wishlist item creates a transaction and moves item to history', async ({ page }) => {
  // Pass unlock_at in the past so the button is enabled immediately.
  // The wishlist API allows this override in non-production mode.
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const res = await ctx.post('/api/wishlist', {
    data: {
      amount: 60,
      description: 'Bought it anyway shoes',
      unlock_at: new Date(Date.now() - 60_000).toISOString(), // 1 minute ago
    },
  });
  const item = await res.json();
  await ctx.dispose();

  await page.goto('/impulse-guard');
  await page.getByTestId(`convert-${item.id}`).click();

  // Item should move to history as "Bought"
  const resolved = page.getByTestId('resolved-impulse-items');
  await expect(resolved).toContainText('Bought it anyway shoes');
  await expect(page.getByTestId(`item-status-${item.id}`)).toContainText('Bought');
});

test('impulse saves summary on dashboard increments after resist', async ({ page }) => {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  await ctx.post('/api/wishlist', { data: { amount: 200, description: 'Fancy watch' } });
  const res2 = await ctx.post('/api/wishlist', { data: { amount: 50, description: 'Gadget' } });
  const item2 = await res2.json();
  await ctx.post(`/api/wishlist/${item2.id}/resist`);
  await ctx.dispose();

  await page.goto('/');
  await expect(page.getByTestId('stat-impulse-saves')).toContainText('$50.00');
  await expect(page.getByTestId('stat-impulse-saves')).toContainText('1 times resisted');
});

test('a locked item cannot be converted before the cooling period ends', async ({ page }) => {
  // Item just added → unlock_at is 48h in the future
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const res = await ctx.post('/api/wishlist', {
    data: { amount: 300, description: 'Locked gaming chair' },
  });
  const item = await res.json();
  await ctx.dispose();

  await page.goto('/impulse-guard');
  const convertBtn = page.getByTestId(`convert-${item.id}`);
  await expect(convertBtn).toBeDisabled();
});
