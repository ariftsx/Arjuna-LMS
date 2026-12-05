"use client";

import React from "react";

export function Panel({
  title,
  subtitle,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  badge?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="glass-panel rounded-3xl p-5 sm:p-7">
      <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-[#0A3266] dark:text-[#FBF8F3]">{title}</h3>
          {subtitle && (
            <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-[#ebd09e]/80 max-w-3xl">
              {subtitle}
            </p>
          )}
        </div>
        {badge && (
          <span className="rounded-xl border border-[#C9A05C]/40 bg-[#C9A05C]/15 px-3 py-1 text-[11px] font-bold text-[#8c6828] dark:text-[#ebd09e]">
            {badge}
          </span>
        )}
      </header>
      {children}
    </section>
  );
}

/** Kotak tooltip yang dipakai semua grafik (teks memakai tinta teks, bukan warna seri). */
export function TooltipBox({ title, lines }: { title: string; lines: [string, string, string?][] }) {
  return (
    <div className="rounded-xl border border-black/10 dark:border-[#C9A05C]/30 bg-white/95 dark:bg-[#061a3b]/95 px-3 py-2 text-xs shadow-lg">
      <div className="mb-1 font-bold text-[#0A3266] dark:text-[#FBF8F3]">{title}</div>
      {lines.map(([label, value, color]) => (
        <div key={label} className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          {color && <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: color }} />}
          <span>{label}</span>
          <span className="ml-auto pl-3 font-semibold tabular-nums text-slate-900 dark:text-white">{value}</span>
        </div>
      ))}
    </div>
  );
}

export function LegendItem({ color, label, ring }: { color: string; label: string; ring?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
      <span
        className="inline-block h-3 w-3 rounded-full"
        style={ring ? { border: `3px solid ${color}` } : { background: color }}
      />
      {label}
    </span>
  );
}
