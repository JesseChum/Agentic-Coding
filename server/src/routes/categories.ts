import { Router } from 'express';
import { db } from '../db';

const router = Router();

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT * FROM categories ORDER BY name').all();
  res.json(rows);
});

router.post('/', (req, res) => {
  const { name, color = '#6366f1', monthly_budget } = req.body;
  if (!name) return res.status(400).json({ error: 'name required' });
  const stmt = db.prepare(
    'INSERT INTO categories (name, color, monthly_budget) VALUES (?, ?, ?)'
  );
  const result = stmt.run(name, color, monthly_budget ?? null);
  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(row);
});

router.put('/:id', (req, res) => {
  const { name, color, monthly_budget } = req.body;
  db.prepare(
    'UPDATE categories SET name = COALESCE(?, name), color = COALESCE(?, color), monthly_budget = ? WHERE id = ?'
  ).run(name ?? null, color ?? null, monthly_budget ?? null, req.params.id);
  res.json(db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id));
});

export default router;
