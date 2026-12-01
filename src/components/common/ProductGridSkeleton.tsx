import React from 'react';

export const ProductGridSkeleton: React.FC<{ count?: number; dark?: boolean }> = ({
  count = 4,
  dark = false
}) => {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 w-full py-6 animate-pulse">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`rounded-2xl border overflow-hidden p-3 space-y-3 ${
            dark
              ? 'bg-slate-900/70 border-slate-800'
              : 'bg-white border-slate-200/80 shadow-xs'
          }`}
        >
          <div
            className={`w-full aspect-square rounded-xl ${
              dark ? 'bg-slate-800' : 'bg-slate-200/80'
            }`}
          />
          <div className="space-y-2">
            <div className={`h-3.5 w-3/4 rounded-full ${dark ? 'bg-slate-800' : 'bg-slate-200'}`} />
            <div className={`h-3 w-1/2 rounded-full ${dark ? 'bg-slate-800' : 'bg-slate-200'}`} />
          </div>
          <div className="flex items-center justify-between pt-1">
            <div className={`h-4 w-20 rounded-full ${dark ? 'bg-slate-700' : 'bg-slate-300/80'}`} />
            <div className={`h-8 w-24 rounded-xl ${dark ? 'bg-slate-800' : 'bg-slate-200'}`} />
          </div>
        </div>
      ))}
    </div>
  );
};
