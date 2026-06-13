import { Router } from 'express';
import { db } from '../db';

const router = Router();

const COOLING_HOURS = 48;

router.get('/', (_req, res) => {
  const rows = db.prepare(`
    SELECT w.*, c.name as category_name, c.color as category_color
    FROM wishlist_items w
    LEFT JOIN categories c ON w.category_id = c.id
    ORDER BY w.added_at DESC
  `).all();
  res.json(rows);
});

router.post('/', (req, res) => {
  const { amount, description, category_id } = req.body;
  if (!amount || !description) {
    return res.status(400).json({ error: 'amount and description required' });
  }
  // In non-production mode, allow tests to supply a custom unlock_at (e.g. in the past)
  const unlockAt =
    process.env.NODE_ENV !== 'production' && req.body.unlock_at
      ? req.body.unlock_at
      : new Date(Date.now() + COOLING_HOURS * 60 * 60 * 1000).toISOString();
  const result = db.prepare(
    'INSERT INTO wishlist_items (amount, description, category_id, unlock_at) VALUES (?, ?, ?, ?)'
  ).run(amount, description, category_id ?? null, unlockAt);

  const row = db.prepare(`
    SELECT w.*, c.name as category_name, c.color as category_color
    FROM wishlist_items w LEFT JOIN categories c ON w.category_id = c.id
    WHERE w.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(row);
});

// Convert to a real transaction (user decided to buy it)
router.post('/:id/convert', (req, res) => {
  const item = db.prepare('SELECT * FROM wishlist_items WHERE id = ?').get(req.params.id) as any;
  if (!item) return res.status(404).json({ error: 'not found' });
  if (item.status !== 'pending') return res.status(400).json({ error: 'already resolved' });

  const now = new Date().toISOString();
  const txResult = db.prepare(
    'INSERT INTO transactions (amount, description, category_id, date, type) VALUES (?, ?, ?, date(\'now\'), \'expense\')'
  ).run(item.amount, item.description, item.category_id);

  db.prepare(
    'UPDATE wishlist_items SET status = \'converted\', resolved_at = ? WHERE id = ?'
  ).run(now, req.params.id);

  const tx = db.prepare(`
    SELECT t.*, c.name as category_name, c.color as category_color
    FROM transactions t LEFT JOIN categories c ON t.category_id = c.id
    WHERE t.id = ?
  `).get(txResult.lastInsertRowid);

  res.json({ transaction: tx });
});

// Resist the impulse — mark as resisted (money saved!)
router.post('/:id/resist', (req, res) => {
  const item = db.prepare('SELECT * FROM wishlist_items WHERE id = ?').get(req.params.id) as any;
  if (!item) return res.status(404).json({ error: 'not found' });
  if (item.status !== 'pending') return res.status(400).json({ error: 'already resolved' });

  db.prepare(
    'UPDATE wishlist_items SET status = \'resisted\', resolved_at = ? WHERE id = ?'
  ).run(new Date().toISOString(), req.params.id);

  res.json({ ok: true, saved: item.amount });
});

export default router;
