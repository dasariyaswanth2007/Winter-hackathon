import React from 'react';
import { Snowflake } from 'lucide-react';

interface BrandLogoProps {
  compact?: boolean;
  lightText?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  compact = false,
  lightText = false,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 via-navy-900 to-arctic-600 text-white shadow-sm ring-1 ring-white/15">
        <Snowflake className="h-5 w-5 text-ice-200" strokeWidth={2.2} />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={`text-base font-bold tracking-tight ${
              lightText ? 'text-white' : 'text-navy-900 dark:text-white'
            }`}
          >
            BLANKET RUN
          </span>
          <span
            className={`mt-0.5 text-[10px] font-medium uppercase tracking-widest ${
              lightText ? 'text-ice-200' : 'text-arctic-600 dark:text-arctic-400'
            }`}
          >
            Winter Relief Ops
          </span>
        </div>
      )}
    </div>
  );
};

