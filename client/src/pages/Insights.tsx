import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
  LineChart, Line,
} from 'recharts';
import { getByCategory, getByWeekday, getMonthlyTrend, getPersonality } from '../api';
import type { Personality } from '../types';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

export default function Insights() {
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));

  const { data: byCategory = [] } = useQuery({
    queryKey: ['by-category', month],
    queryFn: () => getByCategory(month),
  });

  const { data: byWeekday = [] } = useQuery({
    queryKey: ['by-weekday'],
    queryFn: getByWeekday,
  });

  const { data: monthlyTrend = [] } = useQuery({
    queryKey: ['monthly-trend'],
    queryFn: getMonthlyTrend,
  });

  const { data: personalities = [] } = useQuery<Personality[]>({
    queryKey: ['personality'],
    queryFn: getPersonality,
  });

  const weekdayData = DAYS.map((name, i) => {
    const found = (byWeekday as any[]).find((d: any) => d.weekday === i);
    return { name, total: found?.total ?? 0, count: found?.count ?? 0 };
  });

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-7" data-testid="insights-page">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Insights</h1>
          <p className="text-slate-400 text-sm">Patterns in your spending behavior</p>
        </div>
        <input type="month" className="input w-36" value={month}
          onChange={e => setMonth(e.target.value)} data-testid="insights-month" />
      </div>

      {/* All personality traits */}
      {personalities.length > 0 && (
        <div data-testid="personalities-list">
          <h2 className="font-semibold mb-3">Your Financial Personality</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {personalities.map((p, i) => (
              <div
                key={i}
                className={`card border ${i === 0 ? 'border-indigo-500/40 bg-indigo-900/20' : 'border-slate-700/40'}`}
                data-testid={`personality-${i}`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">{p.emoji}</span>
                  <div>
                    <p className="font-semibold">{p.type}</p>
                    <p className="text-sm text-slate-400 mt-0.5">{p.description}</p>
                    <p className="text-xs text-slate-500 mt-1 italic">{p.trait}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by category pie */}
        {byCategory.length > 0 && (
          <div className="card" data-testid="category-pie">
            <h2 className="font-semibold mb-4">Spending by Category — {month}</h2>
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={byCategory}
                  dataKey="total"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={({ name, percent }) => `${name} ${Math.round(percent * 100)}%`}
                  labelLine={false}
                >
                  {(byCategory as any[]).map((entry: any, i: number) => (
                    <Cell key={i} fill={entry.color ?? '#6366f1'} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: any) => fmt(v)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Spending by day of week */}
        <div className="card" data-testid="weekday-bar">
          <h2 className="font-semibold mb-4">Spending by Day of Week (90 days)</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={weekdayData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 12 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={v => `$${v}`} />
              <Tooltip formatter={(v: any) => fmt(v)} contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} />
              <Bar dataKey="total" fill="#6366f1" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly trend */}
      {monthlyTrend.length > 1 && (
        <div className="card" data-testid="monthly-trend">
          <h2 className="font-semibold mb-4">6-Month Trend</h2>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={monthlyTrend} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="month" tick={{ fill: '#94a3b8', fontSize: 12 }} />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={v => `$${v}`} />
              <Tooltip formatter={(v: any) => fmt(v)} contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} />
              <Legend />
              <Line type="monotone" dataKey="expenses" stroke="#f87171" strokeWidth={2} dot={{ fill: '#f87171' }} />
              <Line type="monotone" dataKey="income" stroke="#34d399" strokeWidth={2} dot={{ fill: '#34d399' }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
