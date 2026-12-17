import React from 'react';

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center dark:border-slate-700 dark:bg-navy-950/40">
    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-ice-100 text-navy-800 dark:bg-navy-800 dark:text-ice-300">
      {icon}
    </div>
    <h4 className="text-sm font-semibold text-navy-900 dark:text-white">{title}</h4>
    <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

