import { ShieldAlert, ShieldCheck, AlertTriangle } from 'lucide-react';
import type { RiskLevel } from '../types';

export function getRiskTheme(level: RiskLevel) {
  if (level === 'Yüksək Risk') {
    return {
      text: 'text-rose-700 dark:text-rose-400',
      surface: 'bg-rose-50 dark:bg-rose-950/35',
      border: 'border-rose-200 dark:border-rose-800/60',
      stroke: '#E11D48',
      track: 'rgba(225, 29, 72, 0.16)',
      Icon: ShieldAlert,
    };
  }
  if (level === 'Şübhəli') {
    return {
      text: 'text-amber-700 dark:text-amber-400',
      surface: 'bg-amber-50 dark:bg-amber-950/35',
      border: 'border-amber-200 dark:border-amber-800/60',
      stroke: '#D97706',
      track: 'rgba(217, 119, 6, 0.18)',
      Icon: AlertTriangle,
    };
  }
  return {
    text: 'text-emerald-700 dark:text-emerald-400',
    surface: 'bg-emerald-50 dark:bg-emerald-950/35',
    border: 'border-emerald-200 dark:border-emerald-800/60',
    stroke: '#059669',
    track: 'rgba(5, 150, 105, 0.16)',
    Icon: ShieldCheck,
  };
}

export function RiskRing({ score, level }: { score: number; level: RiskLevel }) {
  const theme = getRiskTheme(level);
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(100, Math.max(0, score));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
      <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={theme.track}
          strokeWidth="8"
        />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={theme.stroke}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className={`font-mono tabular-nums text-xl font-bold leading-none ${theme.text}`}>
          {clamped}%
        </span>
        <span className="text-[11px] font-medium text-[var(--sq-text-muted)] mt-1">Risk</span>
      </div>
    </div>
  );
}
