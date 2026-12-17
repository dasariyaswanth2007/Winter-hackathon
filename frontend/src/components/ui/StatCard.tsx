import React from 'react';
import { Card } from './Card';

interface StatCardProps {
  label: string;
  value: string | number;
  detail?: string;
  icon: React.ReactNode;
  accent?: 'navy' | 'teal' | 'amber' | 'rose' | 'emerald';
}

const ACCENT_MAP = {
  navy: 'bg-ice-100 text-navy-800 dark:bg-navy-800 dark:text-ice-300',
  teal: 'bg-teal-50 text-arctic-700 dark:bg-teal-950/60 dark:text-arctic-400',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  rose: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  emerald: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  detail,
  icon,
  accent = 'navy',
}) => (
  <Card className="flex items-start justify-between gap-3">
    <div className="min-w-0">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-navy-900 dark:text-white">
        {value}
      </p>
      {detail && (
        <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">{detail}</p>
      )}
    </div>
    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${ACCENT_MAP[accent]}`}>
      {icon}
    </div>
  </Card>
);

