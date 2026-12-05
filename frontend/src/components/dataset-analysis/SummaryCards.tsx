"use client";

import { DatasetAnalytics, fmt } from "./types";

export function SummaryCards({ data }: { data: DatasetAnalytics }) {
  const t = data.totals;
  const s = data.sus;
  const cards: { label: string; value: string; note?: string }[] = [
    {
      label: "Interaksi",
      value: t.interactions.toLocaleString("id-ID"),
      note: `${t.researchRows} dataset riset · ${t.liveRows} live`,
    },
    { label: "Mean Q-A Relevance", value: fmt(t.meanQA), note: "Pertanyaan → Jawaban" },
    { label: "Mean A-F Relevance", value: fmt(t.meanAF), note: "Jawaban → Feedback" },
    { label: "Mean F-R Relevance", value: fmt(t.meanFR), note: "Feedback → Reaksi (estimasi RF)" },
    {
      label: "Koheren penuh H→H→H",
      value: `${fmt(t.fullyCoherentPct, 2)}%`,
      note: `${t.fullyCoherentHHH.toLocaleString("id-ID")} interaksi`,
    },
    {
      label: "SUS Dosen / Mahasiswa",
      value: `${s.lecturerMean != null ? fmt(s.lecturerMean, 1) : "–"} / ${s.studentMean != null ? fmt(s.studentMean, 1) : "–"}`,
      note: `${s.lecturerN} dosen · ${s.studentN} mahasiswa`,
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      {cards.map((c) => (
        <div key={c.label} className="glass-card rounded-2xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-[#ebd09e]/70">
            {c.label}
          </div>
          <div className="mt-1.5 text-xl sm:text-2xl font-extrabold tabular-nums text-[#0A3266] dark:text-[#FBF8F3]">
            {c.value}
          </div>
          {c.note && <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{c.note}</div>}
        </div>
      ))}
    </div>
  );
}
