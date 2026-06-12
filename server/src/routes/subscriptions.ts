import { Router } from 'express';
import { db } from '../db';

const router = Router();

router.get('/', (_req, res) => {
  const rows = db.prepare(`
    SELECT s.*, c.name as category_name, c.color as category_color
    FROM subscriptions s
    LEFT JOIN categories c ON s.category_id = c.id
    WHERE s.is_active = 1
    ORDER BY s.amount DESC
  `).all();
  res.json(rows);
});

router.post('/', (req, res) => {
  const { name, amount, billing_cycle, category_id, usage_rating, next_billing_date } = req.body;
  if (!name || !amount || !billing_cycle) {
    return res.status(400).json({ error: 'name, amount, billing_cycle required' });
  }
  const result = db.prepare(`
    INSERT INTO subscriptions (name, amount, billing_cycle, category_id, usage_rating, next_billing_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(name, amount, billing_cycle, category_id ?? null, usage_rating ?? null, next_billing_date ?? null);

  const row = db.prepare(`
    SELECT s.*, c.name as category_name, c.color as category_color
    FROM subscriptions s LEFT JOIN categories c ON s.category_id = c.id
    WHERE s.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(row);
});

router.put('/:id', (req, res) => {
  const { name, amount, billing_cycle, category_id, usage_rating, next_billing_date, is_active } = req.body;
  db.prepare(`
    UPDATE subscriptions SET
      name = COALESCE(?, name),
      amount = COALESCE(?, amount),
      billing_cycle = COALESCE(?, billing_cycle),
      category_id = ?,
      usage_rating = ?,
      next_billing_date = COALESCE(?, next_billing_date),
      is_active = COALESCE(?, is_active)
    WHERE id = ?
  `).run(
    name ?? null, amount ?? null, billing_cycle ?? null,
    category_id ?? null, usage_rating ?? null,
    next_billing_date ?? null, is_active ?? null,
    req.params.id
  );
  res.json(db.prepare(`
    SELECT s.*, c.name as category_name, c.color as category_color
    FROM subscriptions s LEFT JOIN categories c ON s.category_id = c.id
    WHERE s.id = ?
  `).get(req.params.id));
});

router.delete('/:id', (req, res) => {
  db.prepare('UPDATE subscriptions SET is_active = 0 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

export default router;
