import React from 'react';
import type { Envelope, Transaction } from '../types';
import { sweepMonthsFor, shortMonth } from '../utils';

const money = (n: number) => `$${Math.abs(n).toFixed(2)}`;

/**
 * Month-by-month sweep history for a fund that receives leftovers ('target',
 * e.g. Travel) or covers overspending ('shortfall', e.g. Buffer). Shows which
 * monthly envelopes the money came from. Renders nothing for other envelopes.
 */
const SweepLines: React.FC<{ env: Envelope; envelopes: Envelope[]; transactions: Transaction[] }> = ({ env, envelopes, transactions }) => {
  if (env.sweep_role !== 'target' && env.sweep_role !== 'shortfall') return null;
  const isTarget = env.sweep_role === 'target';
  const months = sweepMonthsFor(env, envelopes, transactions);
  const total = months.reduce((s, m) => s + Math.abs(m.net), 0);

  return (
    <div className="text-[10px] text-slate-400 space-y-0.5">
      <div className={`flex justify-between font-bold ${isTarget ? 'text-emerald-600' : 'text-rose-600'}`}>
        <span>{isTarget ? '+ Swept in from monthly envelopes' : '− Covered monthly overspending'}</span>
        <span>{isTarget ? '+' : '−'}{money(total)}</span>
      </div>
      {months.length === 0 && (
        <div className="pl-2 italic">{isTarget ? 'Nothing swept yet — leftovers are added after each month ends.' : 'No overspending covered this year.'}</div>
      )}
      {months.map(m => {
        const parts = m.parts
          .filter(p => Math.abs(p.leftover) >= 0.005)
          .sort((a, b) => b.leftover - a.leftover)
          .map(p => `${p.name} ${p.leftover >= 0 ? '+' : '−'}${Math.abs(p.leftover).toFixed(0)}`)
          .join(', ');
        return (
          <div key={m.month} className="pl-2 flex justify-between gap-3">
            <span className="min-w-0"><span className="font-bold text-slate-500">{shortMonth(m.month)}</span> · {parts}</span>
            <span className="shrink-0 font-semibold">{isTarget ? '+' : '−'}{money(m.net)}</span>
          </div>
        );
      })}
    </div>
  );
};

export default SweepLines;
