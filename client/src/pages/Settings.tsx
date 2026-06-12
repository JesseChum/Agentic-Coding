import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateSettings } from '../api';
import { useSettings } from '../hooks/useSettings';

export default function Settings() {
  const qc = useQueryClient();
  const { settings } = useSettings();
  const [hourlyRate, setHourlyRate] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setHourlyRate(settings.hourly_rate ?? '');
    setDisplayName(settings.display_name ?? '');
  }, [settings]);

  const mut = useMutation({
    mutationFn: () =>
      updateSettings({
        ...(hourlyRate ? { hourly_rate: hourlyRate } : {}),
        ...(displayName ? { display_name: displayName } : {}),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  return (
    <div className="p-6 max-w-lg mx-auto space-y-6" data-testid="settings-page">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-slate-400 text-sm">Configure your preferences</p>
      </div>

      <form onSubmit={e => { e.preventDefault(); mut.mutate(); }} className="card space-y-5">
        <div>
          <label className="label" htmlFor="display-name">Display Name</label>
          <input
            id="display-name"
            type="text"
            className="input"
            placeholder="Your name"
            value={displayName}
            onChange={e => setDisplayName(e.target.value)}
            data-testid="input-display-name"
          />
        </div>

        <div>
          <label className="label" htmlFor="hourly-rate">
            Hourly Rate (post-tax)
          </label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
            <input
              id="hourly-rate"
              type="number"
              step="0.01"
              min="0"
              className="input pl-7"
              placeholder="e.g. 22.50"
              value={hourlyRate}
              onChange={e => setHourlyRate(e.target.value)}
              data-testid="input-hourly-rate"
            />
          </div>
          <p className="text-xs text-slate-500 mt-1.5">
            When set, every purchase shows its cost in hours worked — a powerful reality check.
          </p>
          {hourlyRate && !isNaN(parseFloat(hourlyRate)) && parseFloat(hourlyRate) > 0 && (
            <p className="text-xs text-indigo-400 mt-1" data-testid="hourly-rate-preview">
              A $100 purchase = {(100 / parseFloat(hourlyRate)).toFixed(1)} hours of work
            </p>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary w-full"
          disabled={mut.isPending}
          data-testid="save-settings"
        >
          {mut.isPending ? 'Saving…' : saved ? '✓ Saved!' : 'Save Settings'}
        </button>
      </form>

      <div className="card space-y-3 border-slate-700/30">
        <h2 className="font-semibold text-slate-300">About Unique Features</h2>
        <ul className="space-y-2 text-sm text-slate-400">
          <li className="flex gap-2"><span>⏱</span><span><strong className="text-slate-300">True Cost</strong> — sees every expense as hours of your life spent</span></li>
          <li className="flex gap-2"><span>🛡</span><span><strong className="text-slate-300">Impulse Guard</strong> — 48-hour cooling period before any impulse buy</span></li>
          <li className="flex gap-2"><span>★</span><span><strong className="text-slate-300">Regret Meter</strong> — rates past purchases to find patterns of regret</span></li>
          <li className="flex gap-2"><span>↻</span><span><strong className="text-slate-300">Subscription Radar</strong> — tracks usage guilt on recurring charges</span></li>
          <li className="flex gap-2"><span>◎</span><span><strong className="text-slate-300">Financial Personality</strong> — data-driven badge from your real spending patterns</span></li>
        </ul>
      </div>
    </div>
  );
}
