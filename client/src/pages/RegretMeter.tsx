import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getPendingRegret, getRegretScores, getRegretHistory, rateTransaction } from '../api';
import type { Transaction, RegretScore, RegretRating } from '../types';

function fmt(n: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function StarRating({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex gap-1" data-testid="star-rating">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          data-testid={`star-${n}`}
          className={`text-xl transition-transform hover:scale-110 ${
            n <= value ? 'text-amber-400' : 'text-slate-600'
          }`}
        >
          ★
        </button>
      ))}
    </div>
  );
}

function RatingCard({ tx }: { tx: Transaction }) {
  const qc = useQueryClient();
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState('');

  const mut = useMutation({
    mutationFn: () => rateTransaction({ transaction_id: tx.id, rating, note }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['regret-pending'] });
      qc.invalidateQueries({ queryKey: ['regret-scores'] });
      qc.invalidateQueries({ queryKey: ['regret-history'] });
      qc.invalidateQueries({ queryKey: ['summary'] });
    },
  });

  return (
    <div className="card" data-testid={`rating-card-${tx.id}`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="font-medium">{tx.description}</p>
          <p className="text-sm text-slate-400">{fmt(tx.amount)} · {tx.date} · {(tx as any).category_name ?? 'Uncategorized'}</p>
        </div>
        <span className="text-red-400 font-semibold shrink-0">{fmt(tx.amount)}</span>
      </div>
      <p className="text-sm text-slate-400 mb-2">Was this purchase worth it?</p>
      <StarRating value={rating} onChange={setRating} />
      <div className="mt-2 flex items-center gap-2">
        {rating > 0 && (
          <span className="text-xs text-slate-500">
            {rating <= 2 ? '😞 Regretted' : rating === 3 ? '😐 Neutral' : '😊 Worth it'}
          </span>
        )}
      </div>
      <input
        type="text"
        className="input mt-3 text-sm"
        placeholder="Optional note (why or why not?)"
        value={note}
        onChange={e => setNote(e.target.value)}
        data-testid={`regret-note-${tx.id}`}
      />
      <button
        className="btn-primary mt-3 w-full"
        disabled={rating === 0 || mut.isPending}
        onClick={() => mut.mutate()}
        data-testid={`submit-rating-${tx.id}`}
      >
        {mut.isPending ? 'Saving…' : 'Submit Rating'}
      </button>
    </div>
  );
}

export default function RegretMeter() {
  const [tab, setTab] = useState<'pending' | 'scores' | 'history'>('pending');

  const { data: pending = [] } = useQuery<Transaction[]>({
    queryKey: ['regret-pending'],
    queryFn: getPendingRegret,
  });

  const { data: scores = [] } = useQuery<RegretScore[]>({
    queryKey: ['regret-scores'],
    queryFn: getRegretScores,
  });

  const { data: history = [] } = useQuery<RegretRating[]>({
    queryKey: ['regret-history'],
    queryFn: getRegretHistory,
  });

  const tabs = [
    { id: 'pending', label: `Pending (${pending.length})` },
    { id: 'scores',  label: 'Category Scores' },
    { id: 'history', label: 'History' },
  ] as const;

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-5" data-testid="regret-meter-page">
      <div>
        <h1 className="text-2xl font-bold">Regret Meter</h1>
        <p className="text-slate-400 text-sm">Rate your past purchases. Learn what spending you actually value.</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-700/50" data-testid="regret-tabs">
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            data-testid={`tab-${t.id}`}
            className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t.id
                ? 'border-indigo-500 text-indigo-300'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Pending ratings */}
      {tab === 'pending' && (
        <div data-testid="pending-ratings">
          {pending.length === 0 ? (
            <div className="text-center py-10 text-slate-500">
              <p className="text-3xl mb-2">✓</p>
              <p>All caught up! No pending ratings.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {pending.map(tx => <RatingCard key={tx.id} tx={tx} />)}
            </div>
          )}
        </div>
      )}

      {/* Category scores */}
      {tab === 'scores' && (
        <div data-testid="category-scores">
          {scores.length === 0 ? (
            <p className="text-slate-500 py-6 text-center">Rate some purchases to see category scores.</p>
          ) : (
            <div className="space-y-3">
              {scores.map(s => {
                const regretPct = s.rated_count > 0
                  ? Math.round((s.regretted_count / s.rated_count) * 100)
                  : 0;
                return (
                  <div key={s.id} className="card" data-testid={`score-${s.name}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: s.color }} />
                        <span className="font-medium">{s.name}</span>
                      </span>
                      <span className="text-sm text-slate-400">{s.rated_count} rated</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div>
                        <p className="text-2xl font-bold text-amber-400">
                          {s.avg_rating?.toFixed(1) ?? '—'}
                          <span className="text-sm font-normal text-slate-500">/5</span>
                        </p>
                        <p className="text-xs text-slate-500">avg rating</p>
                      </div>
                      <div>
                        <p
                          className={`text-2xl font-bold ${regretPct > 40 ? 'text-red-400' : 'text-emerald-400'}`}
                          data-testid={`regret-pct-${s.name}`}
                        >
                          {regretPct}%
                        </p>
                        <p className="text-xs text-slate-500">regret rate</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-slate-300">{fmt(s.total_spent)}</p>
                        <p className="text-xs text-slate-500">total spent (rated)</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* History */}
      {tab === 'history' && (
        <div data-testid="regret-history">
          {history.length === 0 ? (
            <p className="text-slate-500 py-6 text-center">No ratings yet.</p>
          ) : (
            <div className="space-y-2">
              {history.map(r => (
                <div
                  key={r.id}
                  className="flex items-center justify-between px-4 py-3 bg-slate-800/40 border border-slate-700/30 rounded-lg"
                  data-testid={`history-${r.id}`}
                >
                  <div>
                    <p className="text-sm font-medium">{r.description}</p>
                    <p className="text-xs text-slate-500">{r.date} · {fmt(r.amount)}</p>
                    {r.note && <p className="text-xs text-slate-500 italic mt-0.5">"{r.note}"</p>}
                  </div>
                  <div className="text-right">
                    <div className="flex">
                      {[1, 2, 3, 4, 5].map(n => (
                        <span key={n} className={n <= r.rating ? 'text-amber-400' : 'text-slate-700'}>★</span>
                      ))}
                    </div>
                    <p className={`text-xs mt-0.5 ${r.rating <= 2 ? 'text-red-400' : 'text-emerald-400'}`}>
                      {r.rating <= 2 ? 'Regretted' : r.rating === 3 ? 'Neutral' : 'Worth it'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
