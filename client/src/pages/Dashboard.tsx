import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getDashboardSummary, getTransactions, getPersonality } from '../api';
import type { DashboardSummary, Transaction, Personality } from '../types';
import { useSettings } from '../hooks/useSettings';
import TrueCostBadge from '../components/TrueCostBadge';

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export default function Dashboard() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const { hourlyRate } = useSettings();

  const { data: summary } = useQuery<DashboardSummary>({
    queryKey: ['summary', month],
    queryFn: () => getDashboardSummary(month),
  });

  const { data: recent = [] } = useQuery<Transaction[]>({
    queryKey: ['transactions', { month }],
    queryFn: () => getTransactions({ month }),
    select: rows => rows.slice(0, 6),
  });

  const { data: personalities = [] } = useQuery<Personality[]>({
    queryKey: ['personality'],
    queryFn: getPersonality,
  });

  const primary = personalities[0];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6" data-testid="dashboard">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-slate-400 text-sm mt-0.5">Your financial snapshot</p>
        </div>
        <input
          type="month"
          className="input w-36"
          value={month}
          onChange={e => setMonth(e.target.value)}
          data-testid="month-picker"
        />
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Monthly Spending"
          value={fmt(summary?.total_expenses ?? 0)}
          sub={hourlyRate ? <TrueCostBadge amount={summary?.total_expenses ?? 0} hourlyRate={hourlyRate} /> : undefined}
          color="red"
          testId="stat-expenses"
        />
        <StatCard
          label="Net Balance"
          value={fmt(summary?.net_balance ?? 0)}
          color={(summary?.net_balance ?? 0) >= 0 ? 'green' : 'red'}
          testId="stat-balance"
        />
        <StatCard
          label="Impulse Saves"
          value={fmt(summary?.impulse_money_saved ?? 0)}
          sub={<span className="text-xs text-slate-500">{summary?.impulse_saves_count ?? 0} times resisted</span>}
          color="amber"
          testId="stat-impulse-saves"
        />
        <StatCard
          label="Regret Score"
          value={summary?.regret_score_pct != null ? `${summary.regret_score_pct}%` : '—'}
          sub={<span className="text-xs text-slate-500">purchases you regretted</span>}
          color="purple"
          testId="stat-regret-score"
        />
      </div>

      {/* Personality badge */}
      {primary && (
        <div
          className="card flex items-start gap-4 bg-gradient-to-r from-indigo-900/40 to-purple-900/20 border-indigo-500/30"
          data-testid="personality-badge"
        >
          <span className="text-3xl">{primary.emoji}</span>
          <div>
            <p className="text-xs text-indigo-400 font-medium uppercase tracking-widest mb-0.5">Your Financial Personality</p>
            <h3 className="font-bold text-lg text-indigo-200">{primary.type}</h3>
            <p className="text-slate-400 text-sm mt-0.5">{primary.description}</p>
            <p className="text-xs text-slate-500 mt-1 italic">{primary.trait}</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Budget progress */}
        {summary?.budget_status && summary.budget_status.length > 0 && (
          <div className="card">
            <h2 className="font-semibold mb-4">Budget Progress</h2>
            <div className="space-y-3" data-testid="budget-progress">
              {summary.budget_status.map(b => {
                const spent = b.spent ?? 0;
                const pct = Math.min((spent / b.monthly_budget) * 100, 100);
                const over = spent > b.monthly_budget;
                return (
                  <div key={b.id}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full" style={{ background: b.color }} />
                        {b.name}
                      </span>
                      <span className={over ? 'text-red-400 font-medium' : 'text-slate-400'}>
                        {fmt(spent)} / {fmt(b.monthly_budget)}
                        {over && (
                          <span className="ml-2 text-xs bg-red-500/20 text-red-400 px-1.5 py-0.5 rounded" data-testid="over-budget-label">
                            Over Budget
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${over ? 'bg-red-500' : 'bg-indigo-500'}`}
                        style={{ width: `${pct}%` }}
                        data-testid={`budget-bar-${b.name.toLowerCase().replace(/\s+/g, '-')}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent transactions */}
        <div className="card">
          <h2 className="font-semibold mb-4">Recent Transactions</h2>
          {recent.length === 0 ? (
            <p className="text-slate-500 text-sm">No transactions this month.</p>
          ) : (
            <ul className="space-y-2" data-testid="recent-transactions">
              {recent.map(tx => (
                <li key={tx.id} className="flex items-center justify-between py-1.5 border-b border-slate-700/40 last:border-0">
                  <div className="flex items-center gap-2 min-w-0">
                    {tx.category_color && (
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: tx.category_color }} />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm truncate">{tx.description}</p>
                      <p className="text-xs text-slate-500">{tx.category_name ?? 'Uncategorized'} · {tx.date}</p>
                    </div>
                  </div>
                  <span className={`ml-3 font-medium text-sm shrink-0 ${tx.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {tx.type === 'income' ? '+' : '-'}{fmt(tx.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label, value, sub, color, testId,
}: {
  label: string;
  value: string;
  sub?: React.ReactNode;
  color: 'red' | 'green' | 'amber' | 'purple';
  testId: string;
}) {
  const colors = {
    red:    'text-red-400',
    green:  'text-emerald-400',
    amber:  'text-amber-400',
    purple: 'text-purple-400',
  };
  return (
    <div className="card" data-testid={testId}>
      <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1.5">{label}</p>
      <p className={`text-2xl font-bold ${colors[color]}`}>{value}</p>
      {sub && <div className="mt-1.5">{sub}</div>}
    </div>
  );
}
