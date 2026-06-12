import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getSubscriptions, createSubscription, updateSubscription, deleteSubscription, getCategories } from '../api';
import type { Subscription, Category } from '../types';

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function toMonthly(amount: number, cycle: string) {
  if (cycle === 'annual') return amount / 12;
  if (cycle === 'weekly') return amount * 4.33;
  return amount;
}

function UsageStars({ subId, current }: { subId: number; current: number | null }) {
  const qc = useQueryClient();
  const mut = useMutation({
    mutationFn: (rating: number) => updateSubscription(subId, { usage_rating: rating }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subscriptions'] }),
  });

  return (
    <div className="flex gap-0.5" data-testid={`usage-rating-${subId}`}>
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          onClick={() => mut.mutate(n)}
          data-testid={`usage-star-${subId}-${n}`}
          title={`Rate usage: ${n}/5`}
          className={`text-base transition-transform hover:scale-110 ${
            current != null && n <= current ? 'text-indigo-400' : 'text-slate-700'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

export default function Subscriptions() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: '', amount: '', billing_cycle: 'monthly' as 'monthly' | 'annual' | 'weekly',
    category_id: '', usage_rating: '', next_billing_date: '',
  });

  const { data: subs = [] } = useQuery<Subscription[]>({
    queryKey: ['subscriptions'],
    queryFn: getSubscriptions,
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: getCategories,
  });

  const addMut = useMutation({
    mutationFn: () =>
      createSubscription({
        ...form,
        amount: parseFloat(form.amount),
        category_id: form.category_id ? parseInt(form.category_id) : undefined,
        usage_rating: form.usage_rating ? parseInt(form.usage_rating) : undefined,
        next_billing_date: form.next_billing_date || undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['subscriptions'] });
      setForm({ name: '', amount: '', billing_cycle: 'monthly', category_id: '', usage_rating: '', next_billing_date: '' });
      setShowForm(false);
    },
  });

  const deleteMut = useMutation({
    mutationFn: deleteSubscription,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['subscriptions'] }),
  });

  const monthlyTotal = subs.reduce((s, sub) => s + toMonthly(sub.amount, sub.billing_cycle), 0);
  const annualTotal = monthlyTotal * 12;

  const lowUsage = subs.filter(s => s.usage_rating != null && s.usage_rating <= 2);
  const guiltScore = subs.length > 0
    ? Math.round((lowUsage.length / subs.length) * 100)
    : 0;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5" data-testid="subscriptions-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Subscription Radar</h1>
          <p className="text-slate-400 text-sm">Track what you're paying for — and what you actually use.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowForm(v => !v)} data-testid="add-sub-btn">
          + Add Subscription
        </button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="card text-center" data-testid="monthly-total">
          <p className="text-2xl font-bold text-indigo-400">{fmt(monthlyTotal)}</p>
          <p className="text-xs text-slate-500 mt-1">Monthly Cost</p>
        </div>
        <div className="card text-center" data-testid="annual-total">
          <p className="text-2xl font-bold text-purple-400">{fmt(annualTotal)}</p>
          <p className="text-xs text-slate-500 mt-1">Annual Cost</p>
        </div>
        <div className="card text-center" data-testid="guilt-score">
          <p className={`text-2xl font-bold ${guiltScore > 40 ? 'text-red-400' : 'text-emerald-400'}`}>
            {guiltScore}%
          </p>
          <p className="text-xs text-slate-500 mt-1">Subscription Guilt</p>
        </div>
      </div>

      {/* Low usage warning */}
      {lowUsage.length > 0 && (
        <div className="card border-red-500/30 bg-red-500/10" data-testid="low-usage-warning">
          <p className="text-red-300 font-medium text-sm">
            ⚠ {lowUsage.length} subscription{lowUsage.length > 1 ? 's' : ''} with low usage rating:
            {' '}<span className="font-normal">{lowUsage.map(s => s.name).join(', ')}</span>
          </p>
        </div>
      )}

      {/* Add form */}
      {showForm && (
        <div className="card" data-testid="add-sub-form">
          <h3 className="font-semibold mb-4">Add Subscription</h3>
          <form
            onSubmit={e => { e.preventDefault(); addMut.mutate(); }}
            className="grid grid-cols-2 gap-3"
          >
            <div className="col-span-2">
              <label className="label">Service Name</label>
              <input type="text" required className="input" placeholder="Netflix, Spotify…"
                value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                data-testid="sub-name" />
            </div>
            <div>
              <label className="label">Amount ($)</label>
              <input type="number" step="0.01" min="0.01" required className="input" placeholder="0.00"
                value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                data-testid="sub-amount" />
            </div>
            <div>
              <label className="label">Billing Cycle</label>
              <select className="input" value={form.billing_cycle}
                onChange={e => setForm(f => ({ ...f, billing_cycle: e.target.value as any }))}
                data-testid="sub-cycle">
                <option value="monthly">Monthly</option>
                <option value="annual">Annual</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div>
              <label className="label">Category</label>
              <select className="input" value={form.category_id}
                onChange={e => setForm(f => ({ ...f, category_id: e.target.value }))}
                data-testid="sub-category">
                <option value="">— None —</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Usage Rating (1–5)</label>
              <select className="input" value={form.usage_rating}
                onChange={e => setForm(f => ({ ...f, usage_rating: e.target.value }))}
                data-testid="sub-usage">
                <option value="">— Not set —</option>
                {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} — {['Never','Rarely','Sometimes','Often','Daily'][n-1]}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="label">Next Billing Date</label>
              <input type="date" className="input"
                value={form.next_billing_date}
                onChange={e => setForm(f => ({ ...f, next_billing_date: e.target.value }))}
                data-testid="sub-next-billing" />
            </div>
            <div className="col-span-2 flex gap-3">
              <button type="button" className="btn-ghost flex-1" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="btn-primary flex-1" disabled={addMut.isPending} data-testid="submit-sub">
                {addMut.isPending ? 'Adding…' : 'Add Subscription'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Subscription list */}
      <div className="space-y-3" data-testid="subscription-list">
        {subs.length === 0 && (
          <div className="text-center py-10 text-slate-500">
            <p className="text-3xl mb-2">↻</p>
            <p>No subscriptions tracked yet.</p>
          </div>
        )}
        {subs.map(sub => (
          <div key={sub.id} className="card" data-testid={`sub-${sub.id}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  {sub.category_color && (
                    <span className="w-2 h-2 rounded-full" style={{ background: sub.category_color }} />
                  )}
                  <p className="font-medium">{sub.name}</p>
                  <span className="badge bg-slate-700/60 text-slate-400 text-xs">
                    {sub.billing_cycle}
                  </span>
                </div>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-indigo-400 font-semibold">{fmt(sub.amount)}</span>
                  <span className="text-xs text-slate-500">
                    (~{fmt(toMonthly(sub.amount, sub.billing_cycle))}/mo)
                  </span>
                  {sub.next_billing_date && (
                    <span className="text-xs text-slate-500">Next: {sub.next_billing_date}</span>
                  )}
                </div>
                <div className="mt-2">
                  <p className="text-xs text-slate-500 mb-1">Usage:</p>
                  <UsageStars subId={sub.id} current={sub.usage_rating} />
                </div>
              </div>
              <button
                className="btn-danger shrink-0"
                onClick={() => {
                  if (confirm(`Cancel "${sub.name}"?`)) deleteMut.mutate(sub.id);
                }}
                data-testid={`delete-sub-${sub.id}`}
              >
                Cancel
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
