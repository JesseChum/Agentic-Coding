const BASE = '/api';

async function req<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || res.statusText);
  }
  return res.json();
}

// Settings
export const getSettings = () => req<Record<string, string>>('/settings');
export const updateSettings = (data: Record<string, string | number>) =>
  req('/settings', { method: 'PUT', body: JSON.stringify(data) });

// Categories
export const getCategories = () => req<any[]>('/categories');
export const createCategory = (data: object) =>
  req('/categories', { method: 'POST', body: JSON.stringify(data) });
export const updateCategory = (id: number, data: object) =>
  req(`/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) });

// Transactions
export const getTransactions = (params?: Record<string, string>) => {
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  return req<any[]>(`/transactions${qs}`);
};
export const createTransaction = (data: object) =>
  req('/transactions', { method: 'POST', body: JSON.stringify(data) });
export const updateTransaction = (id: number, data: object) =>
  req(`/transactions/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteTransaction = (id: number) =>
  req(`/transactions/${id}`, { method: 'DELETE' });

// Wishlist / Impulse Guard
export const getWishlist = () => req<any[]>('/wishlist');
export const createWishlistItem = (data: object) =>
  req('/wishlist', { method: 'POST', body: JSON.stringify(data) });
export const convertWishlistItem = (id: number) =>
  req(`/wishlist/${id}/convert`, { method: 'POST' });
export const resistWishlistItem = (id: number) =>
  req(`/wishlist/${id}/resist`, { method: 'POST' });

// Regret
export const getPendingRegret = () => req<any[]>('/regret/pending');
export const getRegretScores = () => req<any[]>('/regret/scores');
export const getRegretHistory = () => req<any[]>('/regret');
export const rateTransaction = (data: { transaction_id: number; rating: number; note?: string }) =>
  req('/regret', { method: 'POST', body: JSON.stringify(data) });

// Subscriptions
export const getSubscriptions = () => req<any[]>('/subscriptions');
export const createSubscription = (data: object) =>
  req('/subscriptions', { method: 'POST', body: JSON.stringify(data) });
export const updateSubscription = (id: number, data: object) =>
  req(`/subscriptions/${id}`, { method: 'PUT', body: JSON.stringify(data) });
export const deleteSubscription = (id: number) =>
  req(`/subscriptions/${id}`, { method: 'DELETE' });

// Insights
export const getDashboardSummary = (month?: string) =>
  req<any>(`/insights/summary${month ? `?month=${month}` : ''}`);
export const getByWeekday = () => req<any[]>('/insights/by-weekday');
export const getByCategory = (month?: string) =>
  req<any[]>(`/insights/by-category${month ? `?month=${month}` : ''}`);
export const getMonthlyTrend = () => req<any[]>('/insights/monthly-trend');
export const getPersonality = () => req<any[]>('/insights/personality');
