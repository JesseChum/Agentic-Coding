import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getTransactions, getCategories, deleteTransaction } from '../api';
import type { Transaction, Category } from '../types';
import TransactionForm from '../components/TransactionForm';
import TrueCostBadge from '../components/TrueCostBadge';
import { useSettings } from '../hooks/useSettings';

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export default function Transactions() {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const { hourlyRate } = useSettings();

  const { data: transactions = [], isLoading } = useQuery<Transaction[]>({
    queryKey: ['transactions', { month, categoryFilter, typeFilter }],
    queryFn: () => {
      const params: Record<string, string> = { month };
      if (categoryFilter) params.category_id = categoryFilter;
      if (typeFilter) params.type = typeFilter;
      return getTransactions(params);
    },
  });

  const { data: categories = [] } = useQuery<Category[]>({
    queryKey: ['categories'],
    queryFn: getCategories,
  });

  const deleteMut = useMutation({
    mutationFn: deleteTransaction,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['transactions'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
    },
  });

  const totalExpenses = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);

  return (
    <div className="p-6 max-w-4xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold">Transactions</h1>
          <p className="text-slate-400 text-sm">
            {fmt(totalExpenses)} spent · {fmt(totalIncome)} earned
          </p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setShowForm(true)}
          data-testid="add-transaction-btn"
        >
          + Add Transaction
        </button>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap" data-testid="filters">
        <input
          type="month"
          className="input w-36"
          value={month}
          onChange={e => setMonth(e.target.value)}
          data-testid="filter-month"
        />
        <select
          className="input w-44"
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          data-testid="filter-category"
        >
          <option value="">All categories</option>
          {categories.map(c => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <select
          className="input w-32"
          value={typeFilter}
          onChange={e => setTypeFilter(e.target.value)}
          data-testid="filter-type"
        >
          <option value="">All types</option>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
      </div>

      {/* Transaction list */}
      <div className="card p-0 overflow-hidden" data-testid="transaction-list">
        {isLoading && (
          <div className="p-8 text-center text-slate-500">Loading…</div>
        )}
        {!isLoading && transactions.length === 0 && (
          <div className="p-8 text-center text-slate-500">
            No transactions found.
          </div>
        )}
        {transactions.map((tx, i) => (
          <div
            key={tx.id}
            data-testid={`transaction-row-${tx.id}`}
            className={`flex items-center gap-4 px-5 py-3.5 ${
              i < transactions.length - 1 ? 'border-b border-slate-700/40' : ''
            } hover:bg-slate-700/20 transition-colors`}
          >
            {/* Color dot */}
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ background: tx.category_color ?? '#475569' }}
            />

            {/* Info */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-sm">{tx.description}</span>
                {tx.regret_rating != null && (
                  <span
                    className={`badge ${tx.regret_rating <= 2 ? 'bg-red-500/15 text-red-400' : 'bg-emerald-500/15 text-emerald-400'}`}
                    data-testid={`regret-badge-${tx.id}`}
                  >
                    {tx.regret_rating <= 2 ? '😞' : '😊'} {tx.regret_rating}/5
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="text-xs text-slate-500">{tx.date}</span>
                {tx.category_name && (
                  <span className="text-xs text-slate-500">· {tx.category_name}</span>
                )}
                {hourlyRate && tx.type === 'expense' && (
                  <TrueCostBadge amount={tx.amount} hourlyRate={hourlyRate} />
                )}
              </div>
            </div>

            {/* Amount */}
            <span
              className={`font-semibold shrink-0 ${tx.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}
              data-testid={`amount-${tx.id}`}
            >
              {tx.type === 'income' ? '+' : '-'}{fmt(tx.amount)}
            </span>

            {/* Delete */}
            <button
              className="btn-danger shrink-0"
              onClick={() => {
                if (confirm(`Delete "${tx.description}"?`)) deleteMut.mutate(tx.id);
              }}
              data-testid={`delete-${tx.id}`}
            >
              Delete
            </button>
          </div>
        ))}
      </div>

      {showForm && <TransactionForm onClose={() => setShowForm(false)} />}
    </div>
  );
}
