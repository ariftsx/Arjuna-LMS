"use client";

import { DatasetAnalytics } from "./types";
import { Panel } from "./Panel";
import { FlowSankey, FlowNode } from "./FlowSankey";

const LABELS: Record<string, string> = {
  "S+ / L+": "Mhs + / Dosen +",
  "S+ / L-": "Mhs + / Dosen −",
  "S- / L+": "Mhs − / Dosen +",
  "S- / L-": "Mhs − / Dosen −",
  "Both high": "Q-A & A-F tinggi",
  "One high": "Salah satu tinggi",
  "Neither high": "Keduanya tidak tinggi",
  "Positive indication": "Indikasi positif",
  "Negative indication": "Indikasi negatif",
};

// Warna mengikuti kolom: sentimen (ramp biru), pola relevansi (ramp biru), indikasi (biru/oranye).
const COLORS: Record<string, string> = {
  "S+ / L+": "#1757ac",
  "S+ / L-": "#519ced",
  "S- / L+": "#9dc8f7",
  "S- / L-": "#f47230",
  "Both high": "#1757ac",
  "One high": "#519ced",
  "Neither high": "#9dc8f7",
  "Positive indication": "#1757ac",
  "Negative indication": "#f47230",
};

export function SatisfactionSankey({ data }: { data: DatasetAnalytics }) {
  const { nodes, links, indication } = data.sankey;
  const flowNodes: FlowNode[] = nodes.map((n) => ({
    name: n.name,
    label: LABELS[n.name] ?? n.name,
    color: COLORS[n.name] ?? "#94a3b8",
  }));
  const total = indication.positive + indication.negative;
  return (
    <Panel
      title="Pasangan Sentimen → Pola Relevansi → Indikasi Kepuasan"
      subtitle={`Indikasi positif jika ≥ 4 dari 6 sinyal terpenuhi (sentimen mhs & dosen positif, emosi mhs & dosen Happiness, Q-A ≥ 0,75, A-F ≥ 0,75). Positif ${indication.positive} · Negatif ${indication.negative}. Label eksploratif berbasis aturan — bukan ukuran kepuasan tervalidasi.`}
      badge="Notebook sel [34] · eksploratif"
    >
      <FlowSankey nodes={flowNodes} links={links} total={total} height={340} />
    </Panel>
  );
}
