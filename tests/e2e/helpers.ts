import { request } from '@playwright/test';

/** Wipe all data and re-seed default categories before each test */
export async function resetDb() {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const res = await ctx.post('/api/test/reset');
  if (!res.ok()) throw new Error('DB reset failed: ' + (await res.text()));
  await ctx.dispose();
}

/** Directly seed a transaction via API, bypassing the UI */
export async function seedTransaction(data: {
  amount: number;
  description: string;
  date: string;
  type: 'expense' | 'income';
  category_name?: string;
}) {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });

  let category_id: number | undefined;
  if (data.category_name) {
    const cats = await (await ctx.get('/api/categories')).json();
    const cat = cats.find((c: any) => c.name === data.category_name);
    if (cat) category_id = cat.id;
  }

  const res = await ctx.post('/api/transactions', {
    data: {
      amount: data.amount,
      description: data.description,
      date: data.date,
      type: data.type,
      category_id,
    },
  });
  const tx = await res.json();
  await ctx.dispose();
  return tx;
}

/** Seed a settings value (e.g. hourly_rate) */
export async function seedSetting(key: string, value: string) {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  await ctx.put('/api/settings', { data: { [key]: value } });
  await ctx.dispose();
}

/** Get category id by name */
export async function getCategoryId(name: string): Promise<number> {
  const ctx = await request.newContext({ baseURL: 'http://localhost:3001' });
  const cats = await (await ctx.get('/api/categories')).json();
  await ctx.dispose();
  const cat = cats.find((c: any) => c.name === name);
  if (!cat) throw new Error(`Category "${name}" not found`);
  return cat.id;
}
