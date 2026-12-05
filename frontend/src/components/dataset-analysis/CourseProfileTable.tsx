"use client";

import { DatasetAnalytics, EMOTIONS, LEVELS, ROLE_LABEL } from "./types";
import { Panel } from "./Panel";

export function CourseProfileTable({ data }: { data: DatasetAnalytics }) {
  const rows = data.courseProfile;
  const th = "px-2 py-2 text-center font-bold";
  const td = "px-2 py-1.5 text-center tabular-nums";
  return (
    <Panel
      title="Profil Semantik–Afektif per Mata Kuliah"
      subtitle="Dosen: level similarity Jawaban→Feedback; Mahasiswa: level similarity Pertanyaan→Jawaban (Sentence-BERT multilingual). Sentimen & emosi dari label dataset."
      badge="Notebook sel [24]"
    >
      <div className="overflow-x-auto rounded-2xl border border-black/10 dark:border-[#C9A05C]/20">
        <table className="w-full min-w-[860px] text-xs text-slate-700 dark:text-slate-200">
          <thead className="bg-[#0A3266]/[0.06] dark:bg-[#0A3266]/40 text-[#0A3266] dark:text-[#ebd09e]">
            <tr>
              <th rowSpan={2} className="px-3 py-2 text-left font-bold">Mata Kuliah</th>
              <th rowSpan={2} className={th}>Pengguna</th>
              <th rowSpan={2} className={th}>N</th>
              <th colSpan={3} className={`${th} border-l border-black/10 dark:border-white/10`}>Semantic-Similarity</th>
              <th colSpan={2} className={`${th} border-l border-black/10 dark:border-white/10`}>Sentimen</th>
              <th colSpan={5} className={`${th} border-l border-black/10 dark:border-white/10`}>Emosi</th>
            </tr>
            <tr>
              {LEVELS.map((l, i) => (
                <th key={l} className={`${th} ${i === 0 ? "border-l border-black/10 dark:border-white/10" : ""}`}>{l}</th>
              ))}
              <th className={`${th} border-l border-black/10 dark:border-white/10`}>Pos (+ve)</th>
              <th className={th}>Neg (-ve)</th>
              {EMOTIONS.map((e, i) => (
                <th key={e} className={`${th} ${i === 0 ? "border-l border-black/10 dark:border-white/10" : ""}`}>{e}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.role}-${r.courseCode}`} className="border-t border-black/5 dark:border-white/5 hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
                <td className="px-3 py-1.5 font-semibold">
                  {r.courseCode} – {r.courseName}
                </td>
                <td className="px-2 py-1.5 text-center">{ROLE_LABEL[r.role]} ({r.users})</td>
                <td className={td}>{r.n}</td>
                {LEVELS.map((l, i) => (
                  <td key={l} className={`${td} ${i === 0 ? "border-l border-black/10 dark:border-white/10" : ""}`}>{r.semantic[l]}</td>
                ))}
                <td className={`${td} border-l border-black/10 dark:border-white/10`}>{r.sentiment.Positive}</td>
                <td className={td}>{r.sentiment.Negative}</td>
                {EMOTIONS.map((e, i) => (
                  <td key={e} className={`${td} ${i === 0 ? "border-l border-black/10 dark:border-white/10" : ""}`}>{r.emotion[e]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
