"use client";

import { useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EXPERIMENT_DATA, ExperimentKey, MODELS } from "./experimentData";
import { Panel, TooltipBox } from "./Panel";
import { VIZ } from "./types";

// Palet kategorikal 8 slot (dataviz reference palette), urutan tetap per model.
const MODEL_COLORS: Record<string, string> = {
  NB: "#257de0",
  DT: "#f47230",
  LR: "#00b894",
  CNN: "#f2a600",
  LSTM: "#ee7fac",
  BiLSTM: "#008a17",
  "E-SATNet": "#6a4ce2",
  "ARJUNA-Net": "#ec4647",
};

const VIEWS: { key: ExperimentKey; label: string; xLabel: string }[] = [
  { key: "f1", label: "F1-score", xLabel: "Fold (10-fold CV)" },
  { key: "precision", label: "Precision", xLabel: "Fold (10-fold CV)" },
  { key: "recall", label: "Recall", xLabel: "Fold (10-fold CV)" },
  { key: "batchSize", label: "Batch Size", xLabel: "Batch size" },
  { key: "dropout", label: "Dropout", xLabel: "Dropout" },
  { key: "learningRate", label: "Learning Rate", xLabel: "Learning rate" },
  { key: "filters", label: "Jumlah Filter", xLabel: "Number of filters" },
];

export function ExperimentPanel() {
  const [view, setView] = useState<ExperimentKey>("f1");
  const [model, setModel] = useState<string>("ARJUNA-Net");
  const exp = EXPERIMENT_DATA[view];
  const series = Object.keys(exp.series) as string[];
  const lineData = exp.x.map((x, i) => {
    const point: Record<string, number> = { x };
    for (const s of series) point[s] = (exp.series as Record<string, readonly number[]>)[s][i];
    return point;
  });
  const pc = EXPERIMENT_DATA.perClass;
  const barData = pc.classes.map((c, ci) => ({
    cls: c,
    Precision: (pc.data as Record<string, readonly (readonly number[])[]>)[model][ci][0],
    Recall: (pc.data as Record<string, readonly (readonly number[])[]>)[model][ci][1],
    F1: (pc.data as Record<string, readonly (readonly number[])[]>)[model][ci][2],
  }));
  const viewMeta = VIEWS.find((v) => v.key === view)!;

  return (
    <Panel
      title="Hasil Eksperimen Model (dari notebook riset)"
      subtitle="Angka statis hasil eksperimen ARJUNA-Net vs 7 baseline yang tercatat di notebook — bukan hasil olahan data live LMS."
      badge="Data statis notebook"
    >
      <div className="mb-4 flex flex-wrap gap-1.5">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            onClick={() => setView(v.key)}
            className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
              view === v.key
                ? "bg-[#C9A05C] text-[#0A3266] shadow"
                : "bg-black/5 dark:bg-white/5 text-slate-600 dark:text-[#ebd09e]/80 hover:text-[#0A3266] dark:hover:text-white"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>
      <div className="h-[340px] w-full">
        <ResponsiveContainer>
          <LineChart data={lineData} margin={{ top: 8, right: 16, bottom: 24, left: 0 }}>
            <CartesianGrid stroke={VIZ.grid} />
            <XAxis
              dataKey="x"
              tick={{ fontSize: 11, fill: VIZ.axis }}
              label={{ value: viewMeta.xLabel, position: "insideBottom", offset: -12, fontSize: 12, fill: VIZ.axis }}
            />
            <YAxis
              domain={["dataMin - 3", "dataMax + 2"]}
              tickFormatter={(v: number) => v.toFixed(0)}
              tick={{ fontSize: 11, fill: VIZ.axis }}
              label={{ value: `${exp.ylabel}`, angle: -90, position: "insideLeft", offset: 12, fontSize: 11, fill: VIZ.axis }}
            />
            <Tooltip
              content={({ active, payload, label }: any) => {
                if (!active || !payload?.length) return null;
                const rows = [...payload].sort((a: any, b: any) => b.value - a.value);
                return (
                  <TooltipBox
                    title={`${viewMeta.xLabel}: ${label}`}
                    lines={rows.map((r: any) => [r.dataKey, `${Number(r.value).toFixed(2)}%`, r.color])}
                  />
                );
              }}
            />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 18 }} />
            {series.map((s) => (
              <Line
                key={s}
                type="monotone"
                dataKey={s}
                stroke={MODEL_COLORS[s]}
                strokeWidth={s === "ARJUNA-Net" ? 3 : 2}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-bold text-[#0A3266] dark:text-[#FBF8F3]">
          Precision / Recall / F1 per kelas sentimen (EWE + SSWE + BERT)
        </h4>
        <select
          value={model}
          onChange={(e) => setModel(e.target.value)}
          className="glass-input rounded-xl px-3 py-1.5 text-xs font-semibold"
        >
          {MODELS.map((m) => (
            <option key={m} value={m} className="bg-white dark:bg-[#061a3b]">
              {m}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3 h-[280px] w-full">
        <ResponsiveContainer>
          <BarChart data={barData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }} barGap={2}>
            <CartesianGrid stroke={VIZ.grid} vertical={false} />
            <XAxis dataKey="cls" tick={{ fontSize: 12, fill: VIZ.axis }} />
            <YAxis domain={[60, 100]} tick={{ fontSize: 11, fill: VIZ.axis }} />
            <Tooltip
              cursor={{ fill: "rgba(148,163,184,0.12)" }}
              content={({ active, payload, label }: any) =>
                active && payload?.length ? (
                  <TooltipBox
                    title={`${model} · ${label}`}
                    lines={payload.map((r: any) => [r.dataKey, `${Number(r.value).toFixed(2)}%`, r.color])}
                  />
                ) : null
              }
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <Bar dataKey="Precision" fill="#0f4a96" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="Recall" fill="#338ced" radius={[4, 4, 0, 0]} isAnimationActive={false} />
            <Bar dataKey="F1" fill="#9dc8f7" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
