import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createTransaction, getCategories } from '../api';
import type { Category } from '../types';

interface Props {
  onClose: () => void;
}

export default function TransactionForm({ onClose }: Props) {
  const qc = useQueryClient();
  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: getCategories,
  });

  const [form, setForm] = useState({
    amount: '',
    description: '',
    category_id: '',
    date: new Date().toISOString().slice(0, 10),
    type: 'expense' as 'expense' | 'income',
  });

  const mutation = useMutation({
    mutationFn: () =>
      createTransaction({
        ...form,
        amount: parseFloat(form.amount),
        category_id: form.category_id ? parseInt(form.category_id) : undefined,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
      onClose();
    },
  });

  const set = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50"
      data-testid="transaction-modal"
    >
      <div className="card w-full max-w-md mx-4">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold">Add Transaction</h2>
          <button className="btn-ghost text-lg" onClick={onClose}>✕</button>
        </div>

        <form
          onSubmit={e => { e.preventDefault(); mutation.mutate(); }}
          className="space-y-4"
          data-testid="transaction-form"
        >
          {/* Type toggle */}
          <div className="flex rounded-lg overflow-hidden border border-slate-600/60">
            {(['expense', 'income'] as const).map(t => (
              <button
                key={t}
                type="button"
                data-testid={`type-${t}`}
                onClick={() => set('type', t)}
                className={`flex-1 py-2 text-sm font-medium capitalize transition-colors ${
                  form.type === t
                    ? t === 'expense'
                      ? 'bg-red-500/20 text-red-300'
                      : 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                {t === 'expense' ? '↓ ' : '↑ '}{t}
              </button>
            ))}
          </div>

          <div>
            <label className="label">Amount ($)</label>
            <input
              type="number"
              step="0.01"
              min="0.01"
              required
              className="input"
              placeholder="0.00"
              value={form.amount}
              onChange={e => set('amount', e.target.value)}
              data-testid="input-amount"
            />
          </div>

          <div>
            <label className="label">Description</label>
            <input
              type="text"
              required
              className="input"
              placeholder="e.g. Coffee at Starbucks"
              value={form.description}
              onChange={e => set('description', e.target.value)}
              data-testid="input-description"
            />
          </div>

          <div>
            <label className="label">Category</label>
            <select
              className="input"
              value={form.category_id}
              onChange={e => set('category_id', e.target.value)}
              data-testid="input-category"
            >
              <option value="">— No category —</option>
              {categories.map(c => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Date</label>
            <input
              type="date"
              required
              className="input"
              value={form.date}
              onChange={e => set('date', e.target.value)}
              data-testid="input-date"
            />
          </div>

          {mutation.isError && (
            <p className="text-sm text-red-400">{(mutation.error as Error).message}</p>
          )}

          <div className="flex gap-3 pt-1">
            <button type="button" className="btn-ghost flex-1" onClick={onClose}>Cancel</button>
            <button
              type="submit"
              className="btn-primary flex-1"
              disabled={mutation.isPending}
              data-testid="submit-transaction"
            >
              {mutation.isPending ? 'Adding…' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
