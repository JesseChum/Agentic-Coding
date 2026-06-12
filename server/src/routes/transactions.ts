import { Router } from 'express';
import { db } from '../db';

const router = Router();

router.get('/', (req, res) => {
  const { month, category_id, type } = req.query;
  let sql = `
    SELECT t.*, c.name as category_name, c.color as category_color,
           r.rating as regret_rating, r.note as regret_note
    FROM transactions t
    LEFT JOIN categories c ON t.category_id = c.id
    LEFT JOIN regret_ratings r ON r.transaction_id = t.id
    WHERE 1=1
  `;
  const params: (string | number)[] = [];

  if (month) {
    sql += ' AND strftime(\'%Y-%m\', t.date) = ?';
    params.push(month as string);
  }
  if (category_id) {
    sql += ' AND t.category_id = ?';
    params.push(Number(category_id));
  }
  if (type) {
    sql += ' AND t.type = ?';
    params.push(type as string);
  }
  sql += ' ORDER BY t.date DESC, t.id DESC';

  res.json(db.prepare(sql).all(...params));
});

router.post('/', (req, res) => {
  const { amount, description, category_id, date, type } = req.body;
  if (!amount || !description || !date || !type) {
    return res.status(400).json({ error: 'amount, description, date, type required' });
  }
  const result = db.prepare(
    'INSERT INTO transactions (amount, description, category_id, date, type) VALUES (?, ?, ?, ?, ?)'
  ).run(amount, description, category_id ?? null, date, type);

  const row = db.prepare(`
    SELECT t.*, c.name as category_name, c.color as category_color
    FROM transactions t LEFT JOIN categories c ON t.category_id = c.id
    WHERE t.id = ?
  `).get(result.lastInsertRowid);
  res.status(201).json(row);
});

router.put('/:id', (req, res) => {
  const { amount, description, category_id, date, type } = req.body;
  db.prepare(`
    UPDATE transactions
    SET amount = COALESCE(?, amount),
        description = COALESCE(?, description),
        category_id = ?,
        date = COALESCE(?, date),
        type = COALESCE(?, type)
    WHERE id = ?
  `).run(
    amount ?? null,
    description ?? null,
    category_id ?? null,
    date ?? null,
    type ?? null,
    req.params.id,
  );
  res.json(db.prepare(`
    SELECT t.*, c.name as category_name, c.color as category_color,
           r.rating as regret_rating
    FROM transactions t
    LEFT JOIN categories c ON t.category_id = c.id
    LEFT JOIN regret_ratings r ON r.transaction_id = t.id
    WHERE t.id = ?
  `).get(req.params.id));
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM transactions WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

export default router;
