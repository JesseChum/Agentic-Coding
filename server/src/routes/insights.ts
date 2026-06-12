import { Router } from 'express';
import { db } from '../db';

const router = Router();

// Dashboard summary stats
router.get('/summary', (req, res) => {
  const { month } = req.query;
  const monthFilter = (month as string) || new Date().toISOString().slice(0, 7);

  const totals = db.prepare(`
    SELECT
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expenses,
      SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) as total_income
    FROM transactions
    WHERE strftime('%Y-%m', date) = ?
  `).get(monthFilter) as { total_expenses: number; total_income: number };

  const impulse = db.prepare(`
    SELECT
      COUNT(*) FILTER (WHERE status = 'resisted') as resisted_count,
      SUM(amount) FILTER (WHERE status = 'resisted') as money_saved
    FROM wishlist_items
  `).get() as { resisted_count: number; money_saved: number };

  const regretStats = db.prepare(`
    SELECT
      AVG(rating) as avg_rating,
      COUNT(*) as total_rated,
      SUM(CASE WHEN rating <= 2 THEN 1 ELSE 0 END) as regretted
    FROM regret_ratings
  `).get() as { avg_rating: number; total_rated: number; regretted: number };

  const budgetStatus = db.prepare(`
    SELECT
      c.id, c.name, c.color, c.monthly_budget,
      SUM(t.amount) as spent
    FROM categories c
    LEFT JOIN transactions t ON t.category_id = c.id
      AND t.type = 'expense'
      AND strftime('%Y-%m', t.date) = ?
    WHERE c.monthly_budget IS NOT NULL
    GROUP BY c.id
  `).all(monthFilter);

  res.json({
    month: monthFilter,
    total_expenses: totals.total_expenses || 0,
    total_income: totals.total_income || 0,
    net_balance: (totals.total_income || 0) - (totals.total_expenses || 0),
    impulse_saves_count: impulse.resisted_count || 0,
    impulse_money_saved: impulse.money_saved || 0,
    regret_avg_rating: regretStats.avg_rating || null,
    regret_score_pct: regretStats.total_rated > 0
      ? Math.round((regretStats.regretted / regretStats.total_rated) * 100)
      : null,
    budget_status: budgetStatus,
  });
});

// Spending by day of week (0=Sun ... 6=Sat)
router.get('/by-weekday', (_req, res) => {
  const rows = db.prepare(`
    SELECT
      CAST(strftime('%w', date) AS INTEGER) as weekday,
      SUM(amount) as total,
      COUNT(*) as count
    FROM transactions
    WHERE type = 'expense'
      AND date >= date('now', '-90 days')
    GROUP BY weekday
    ORDER BY weekday
  `).all();
  res.json(rows);
});

// Spending by category for a given month
router.get('/by-category', (req, res) => {
  const { month } = req.query;
  const monthFilter = (month as string) || new Date().toISOString().slice(0, 7);
  const rows = db.prepare(`
    SELECT
      c.id, c.name, c.color,
      SUM(t.amount) as total,
      COUNT(t.id) as count
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    WHERE t.type = 'expense'
      AND strftime('%Y-%m', t.date) = ?
    GROUP BY c.id
    ORDER BY total DESC
  `).all(monthFilter);
  res.json(rows);
});

// Monthly spending trend (last 6 months)
router.get('/monthly-trend', (_req, res) => {
  const rows = db.prepare(`
    SELECT
      strftime('%Y-%m', date) as month,
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expenses,
      SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END) as income
    FROM transactions
    WHERE date >= date('now', '-6 months')
    GROUP BY month
    ORDER BY month
  `).all();
  res.json(rows);
});

type PersonalityResult = {
  type: string;
  emoji: string;
  description: string;
  trait: string;
};

// Financial personality — derived from real data
router.get('/personality', (_req, res) => {
  const subCount = (db.prepare(
    'SELECT COUNT(*) as c FROM subscriptions WHERE is_active = 1'
  ).get() as { c: number }).c;

  const avgUsage = (db.prepare(
    'SELECT AVG(usage_rating) as avg FROM subscriptions WHERE is_active = 1 AND usage_rating IS NOT NULL'
  ).get() as { avg: number | null }).avg;

  const weekendSpend = db.prepare(`
    SELECT
      SUM(CASE WHEN strftime('%w', date) IN ('0','6') THEN amount ELSE 0 END) as weekend,
      SUM(amount) as total
    FROM transactions
    WHERE type = 'expense' AND date >= date('now', '-90 days')
  `).get() as { weekend: number; total: number };

  const impulseStats = db.prepare(`
    SELECT
      COUNT(*) FILTER (WHERE status = 'resisted') as resisted,
      COUNT(*) FILTER (WHERE status IN ('resisted','converted')) as resolved
    FROM wishlist_items
  `).get() as { resisted: number; resolved: number };

  const txStats = db.prepare(`
    SELECT
      AVG(amount) as avg_amount,
      COUNT(*) as count
    FROM transactions
    WHERE type = 'expense' AND date >= date('now', '-30 days')
  `).get() as { avg_amount: number; count: number };

  const topCat = db.prepare(`
    SELECT c.name, SUM(t.amount) as total
    FROM transactions t JOIN categories c ON t.category_id = c.id
    WHERE t.type = 'expense' AND t.date >= date('now', '-90 days')
    GROUP BY c.id
    ORDER BY total DESC
    LIMIT 1
  `).get() as { name: string; total: number } | undefined;

  const allCatTotal = (db.prepare(`
    SELECT SUM(amount) as total FROM transactions
    WHERE type = 'expense' AND date >= date('now', '-90 days')
  `).get() as { total: number }).total || 1;

  const personalities: PersonalityResult[] = [];

  if (subCount >= 5 && (avgUsage === null || avgUsage < 3)) {
    personalities.push({
      type: 'Subscription Hoarder',
      emoji: '📦',
      description: `You have ${subCount} active subscriptions, many of which go unused.`,
      trait: 'High subscription count with low usage scores',
    });
  }

  if (weekendSpend.total > 0 && weekendSpend.weekend / weekendSpend.total > 0.55) {
    personalities.push({
      type: 'Weekend Splurger',
      emoji: '🎉',
      description: 'More than half your spending happens on weekends.',
      trait: `${Math.round((weekendSpend.weekend / weekendSpend.total) * 100)}% of spending is on weekends`,
    });
  }

  if (impulseStats.resolved >= 3 && impulseStats.resisted / impulseStats.resolved > 0.6) {
    personalities.push({
      type: 'Impulse Fighter',
      emoji: '🛡️',
      description: 'You resist impulse purchases more often than not — impressive willpower.',
      trait: `${Math.round((impulseStats.resisted / impulseStats.resolved) * 100)}% impulse resistance rate`,
    });
  }

  if (txStats.count >= 10 && txStats.avg_amount < 25) {
    personalities.push({
      type: 'Daily Drip Addict',
      emoji: '☕',
      description: 'Lots of small purchases add up — the daily coffee effect is real.',
      trait: `Avg transaction $${txStats.avg_amount?.toFixed(2)}, ${txStats.count} transactions this month`,
    });
  }

  if (topCat && topCat.total / allCatTotal > 0.5) {
    personalities.push({
      type: 'Creature of Habit',
      emoji: '🔄',
      description: `Over half your spending goes to one place: ${topCat.name}.`,
      trait: `${Math.round((topCat.total / allCatTotal) * 100)}% of spending in ${topCat.name}`,
    });
  }

  if (personalities.length === 0) {
    personalities.push({
      type: 'Financial Explorer',
      emoji: '🧭',
      description: 'Keep adding transactions to unlock your financial personality type.',
      trait: 'Not enough data yet — keep tracking!',
    });
  }

  res.json(personalities);
});

export default router;
