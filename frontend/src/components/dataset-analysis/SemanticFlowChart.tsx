"use client";

import { DatasetAnalytics, LEVELS, VIZ, fmt } from "./types";
import { Panel } from "./Panel";
import { FlowSankey, FlowNode, FlowLink } from "./FlowSankey";

const STAGES = [
  { key: "qa", code: "QA", label: "Q-A" },
  { key: "af", code: "AF", label: "A-F" },
  { key: "fr", code: "FR", label: "F-R" },
] as const;

export function SemanticFlowChart({ data }: { data: DatasetAnalytics }) {
  const { levels, transitions, topPatterns } = data.semanticFlow;
  const nodes: FlowNode[] = [];
  const index = new Map<string, number>();
  for (const st of STAGES) {
    for (const l of LEVELS) {
      if (!levels[st.key][l]) continue;
      index.set(`${st.code}:${l}`, nodes.length);
      nodes.push({ name: `${st.code}:${l}`, label: `${st.label} ${l}`, color: VIZ.level[l] });
    }
  }
  const links: FlowLink[] = transitions
    .filter((t) => index.has(t.from) && index.has(t.to))
    .map((t) => ({ source: index.get(t.from)!, target: index.get(t.to)!, value: t.value }));

  return (
    <Panel
      title="Alur Semantik Interaksi: Q-A → A-F → F-R"
      subtitle="Pertanyaan Dosen → Jawaban Mahasiswa → Feedback Dosen → Reaksi Mahasiswa. Q-A & A-F dari dataset; F-R diestimasi model RandomForest (TF-IDF) seperti di notebook. High ≥ 0,75 · Moderate 0,60–0,75 · Low < 0,60."
      badge="Alur Semantik Interaksi"
    >
      <FlowSankey nodes={nodes} links={links} total={data.totals.interactions} />
      <div className="mt-5 overflow-x-auto rounded-2xl border border-black/10 dark:border-[#C9A05C]/20">
        <table className="w-full min-w-[420px] text-xs text-slate-700 dark:text-slate-200">
          <thead className="bg-[#0A3266]/[0.06] dark:bg-[#0A3266]/40 text-[#0A3266] dark:text-[#ebd09e]">
            <tr>
              <th className="px-3 py-2 text-left font-bold">Pola kontinuitas semantik (Q-A → A-F → F-R)</th>
              <th className="px-3 py-2 text-right font-bold">Jumlah</th>
              <th className="px-3 py-2 text-right font-bold">%</th>
            </tr>
          </thead>
          <tbody>
            {topPatterns.map((p) => (
              <tr key={p.pattern} className="border-t border-black/5 dark:border-white/5">
                <td className="px-3 py-1.5 font-medium">{p.pattern}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{p.count}</td>
                <td className="px-3 py-1.5 text-right tabular-nums">{fmt(p.pct, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
