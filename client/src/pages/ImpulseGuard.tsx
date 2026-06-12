import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getWishlist, createWishlistItem, convertWishlistItem, resistWishlistItem, getCategories } from '../api';
import type { WishlistItem, Category } from '../types';
import { useSettings } from '../hooks/useSettings';
import TrueCostBadge from '../components/TrueCostBadge';

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function Countdown({ unlockAt }: { unlockAt: string }) {
  const [remaining, setRemaining] = useState('');
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    function update() {
      const diff = new Date(unlockAt).getTime() - Date.now();
      if (diff <= 0) {
        setUnlocked(true);
        setRemaining('Unlocked!');
        return;
      }
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1_000);
      setRemaining(`${h}h ${m}m ${s}s remaining`);
    }
    update();
    const id = setInterval(update, 1_000);
    return () => clearInterval(id);
  }, [unlockAt]);

  return (
    <span
      className={`text-xs font-medium ${unlocked ? 'text-emerald-400' : 'text-amber-400'}`}
      data-testid="countdown-timer"
    >
      {unlocked ? '✓ ' : '🔒 '}{remaining}
    </span>
  );
}

export default function ImpulseGuard() {
  const qc = useQueryClient();
  const { hourlyRate } = useSettings();
  const [form, setForm] = useState({ amount: '', description: '', category_id: '' });
  const [showForm, setShowForm] = useState(false);

  const { data: items = [] } = useQuery<WishlistItem[]>({
    queryKey: ['wishlist'],
    queryFn: getWishlist,
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: getCategories,
  });

  const addMut = useMutation({
    mutationFn: () =>
      createWishlistItem({
        ...form,
        amount: parseFloat(form.amount),
        category_id: form.category_id ? parseInt(form.category_id) : undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
      setForm({ amount: '', description: '', category_id: '' });
      setShowForm(false);
    },
  });

  const convertMut = useMutation({
    mutationFn: convertWishlistItem,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
    },
  });

  const resistMut = useMutation({
    mutationFn: resistWishlistItem,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wishlist'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
    },
  });

  const pending = items.filter(i => i.status === 'pending');
  const resolved = items.filter(i => i.status !== 'pending');
  const totalSaved = items
    .filter(i => i.status === 'resisted')
    .reduce((s, i) => s + i.amount, 0);
  const resistedCount = items.filter(i => i.status === 'resisted').length;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6" data-testid="impulse-guard-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Impulse Guard</h1>
          <p className="text-slate-400 text-sm">
            Add tempting purchases here. Wait 48 hours. Then decide.
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setShowForm(v => !v)}
          data-testid="add-impulse-btn"
        >
          + Add Item
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="card text-center" data-testid="impulse-saves-count">
          <p className="text-3xl font-bold text-emerald-400">{resistedCount}</p>
          <p className="text-xs text-slate-500 mt-1">Impulses Resisted</p>
        </div>
        <div className="card text-center" data-testid="impulse-money-saved">
          <p className="text-3xl font-bold text-emerald-400">{fmt(totalSaved)}</p>
          <p className="text-xs text-slate-500 mt-1">Money Saved</p>
        </div>
      </div>

      {/* Add form */}
      {showForm && (
        <div className="card" data-testid="add-impulse-form">
          <h3 className="font-semibold mb-4">What are you tempted to buy?</h3>
          <form
            onSubmit={e => { e.preventDefault(); addMut.mutate(); }}
            className="space-y-3"
          >
            <div>
              <label className="label">Amount ($)</label>
              <input
                type="number" step="0.01" min="0.01" required
                className="input" placeholder="0.00"
                value={form.amount}
                onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                data-testid="wishlist-amount"
              />
            </div>
            <div>
              <label className="label">What is it?</label>
              <input
                type="text" required
                className="input" placeholder="e.g. New sneakers from Nike"
                value={form.description}
                onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                data-testid="wishlist-description"
              />
            </div>
            <div>
              <label className="label">Category</label>
              <select
                className="input"
                value={form.category_id}
                onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}
                data-testid="wishlist-category"
              >
                <option value="">— No category —</option>
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="flex gap-3 pt-1">
              <button type="button" className="btn-ghost flex-1" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="btn-primary flex-1" disabled={addMut.isPending} data-testid="submit-impulse">
                {addMut.isPending ? 'Adding…' : 'Start 48-hour Guard'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Pending items */}
      {pending.length > 0 && (
        <div>
          <h2 className="font-semibold mb-3 text-slate-300">In Cooling Period</h2>
          <div className="space-y-3" data-testid="pending-impulse-items">
            {pending.map(item => {
              const isUnlocked = new Date(item.unlock_at) <= new Date();
              return (
                <div key={item.id} className="card" data-testid={`wishlist-item-${item.id}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">{item.description}</p>
                      <p className="text-slate-400 font-semibold mt-0.5">{fmt(item.amount)}</p>
                      {hourlyRate && (
                        <div className="mt-1">
                          <TrueCostBadge amount={item.amount} hourlyRate={hourlyRate} />
                        </div>
                      )}
                      <div className="mt-1.5">
                        <Countdown unlockAt={item.unlock_at} />
                      </div>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button
                        className="btn-primary text-sm"
                        onClick={() => convertMut.mutate(item.id)}
                        disabled={!isUnlocked || convertMut.isPending}
                        title={!isUnlocked ? 'Still in cooling period' : undefined}
                        data-testid={`convert-${item.id}`}
                      >
                        I bought it
                      </button>
                      <button
                        className="bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 hover:text-emerald-300 font-medium px-3 py-1.5 rounded-lg transition-colors text-sm"
                        onClick={() => resistMut.mutate(item.id)}
                        disabled={resistMut.isPending}
                        data-testid={`resist-${item.id}`}
                      >
                        I resisted!
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Resolved items */}
      {resolved.length > 0 && (
        <div>
          <h2 className="font-semibold mb-3 text-slate-400">History</h2>
          <div className="space-y-2" data-testid="resolved-impulse-items">
            {resolved.map(item => (
              <div
                key={item.id}
                className="flex items-center justify-between px-4 py-3 bg-slate-800/40 border border-slate-700/30 rounded-lg"
                data-testid={`resolved-item-${item.id}`}
              >
                <div>
                  <p className="text-sm">{item.description}</p>
                  <p className="text-xs text-slate-500">{fmt(item.amount)}</p>
                </div>
                <span
                  className={`badge ${
                    item.status === 'resisted'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-slate-500/15 text-slate-400'
                  }`}
                  data-testid={`item-status-${item.id}`}
                >
                  {item.status === 'resisted' ? '✓ Resisted' : '↗ Bought'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {items.length === 0 && (
        <div className="text-center py-12 text-slate-500">
          <p className="text-4xl mb-3">🛡</p>
          <p>Nothing in the guard yet.</p>
          <p className="text-sm mt-1">Add a tempting purchase to start your 48-hour cooling period.</p>
        </div>
      )}
    </div>
  );
}
