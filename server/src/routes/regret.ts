import { Router } from 'express';
import { db } from '../db';

const router = Router();

// Transactions that are expenses, older than 1 day, and not yet rated
router.get('/pending', (_req, res) => {
  const rows = db.prepare(`
    SELECT t.*, c.name as category_name, c.color as category_color
    FROM transactions t
    LEFT JOIN categories c ON t.category_id = c.id
    LEFT JOIN regret_ratings r ON r.transaction_id = t.id
    WHERE t.type = 'expense'
      AND r.id IS NULL
      AND t.date <= date('now', '-1 day')
    ORDER BY t.date DESC
    LIMIT 50
  `).all();
  res.json(rows);
});

// Regret score per category: % of rated transactions with rating <= 2
router.get('/scores', (_req, res) => {
  const rows = db.prepare(`
    SELECT
      c.id,
      c.name,
      c.color,
      COUNT(r.id) as rated_count,
      AVG(r.rating) as avg_rating,
      SUM(CASE WHEN r.rating <= 2 THEN 1 ELSE 0 END) as regretted_count,
      SUM(t.amount) as total_spent
    FROM regret_ratings r
    JOIN transactions t ON r.transaction_id = t.id
    LEFT JOIN categories c ON t.category_id = c.id
    GROUP BY c.id
    ORDER BY avg_rating ASC
  `).all();
  res.json(rows);
});

router.get('/', (_req, res) => {
  const rows = db.prepare(`
    SELECT r.*, t.description, t.amount, t.date,
           c.name as category_name, c.color as category_color
    FROM regret_ratings r
    JOIN transactions t ON r.transaction_id = t.id
    LEFT JOIN categories c ON t.category_id = c.id
    ORDER BY r.rated_at DESC
  `).all();
  res.json(rows);
});

router.post('/', (req, res) => {
  const { transaction_id, rating, note } = req.body;
  if (!transaction_id || !rating) {
    return res.status(400).json({ error: 'transaction_id and rating required' });
  }
  db.prepare(`
    INSERT INTO regret_ratings (transaction_id, rating, note)
    VALUES (?, ?, ?)
    ON CONFLICT(transaction_id) DO UPDATE SET rating = excluded.rating, note = excluded.note, rated_at = CURRENT_TIMESTAMP
  `).run(transaction_id, rating, note ?? null);

  res.json(db.prepare('SELECT * FROM regret_ratings WHERE transaction_id = ?').get(transaction_id));
});

export default router;
