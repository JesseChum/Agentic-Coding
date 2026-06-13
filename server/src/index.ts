import express from 'express';
import cors from 'cors';
import { db, seedDefaultCategories } from './db';
import transactionsRouter from './routes/transactions';
import categoriesRouter from './routes/categories';
import wishlistRouter from './routes/wishlist';
import regretRouter from './routes/regret';
import subscriptionsRouter from './routes/subscriptions';
import settingsRouter from './routes/settings';
import insightsRouter from './routes/insights';

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.use('/api/transactions',  transactionsRouter);
app.use('/api/categories',    categoriesRouter);
app.use('/api/wishlist',      wishlistRouter);
app.use('/api/regret',        regretRouter);
app.use('/api/subscriptions', subscriptionsRouter);
app.use('/api/settings',      settingsRouter);
app.use('/api/insights',      insightsRouter);

// Test-only endpoint: wipe all data and re-seed default categories
if (process.env.NODE_ENV !== 'production') {
  app.post('/api/test/reset', (_req, res) => {
    db.exec(`
      DELETE FROM regret_ratings;
      DELETE FROM wishlist_items;
      DELETE FROM subscriptions;
      DELETE FROM transactions;
      DELETE FROM categories;
      DELETE FROM settings;
      DELETE FROM sqlite_sequence;
    `);
    seedDefaultCategories();
    res.json({ ok: true });
  });
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`Finance Tracker API running on http://localhost:${PORT}`);
});
