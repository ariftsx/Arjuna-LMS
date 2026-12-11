"use client";

import { useEffect, useState, type ComponentType } from "react";
import { ChartScatter, FlaskConical, Network, RefreshCw, Smile, Table2, TrendingUp, Workflow } from "lucide-react";
import { datasets as datasetsApi } from "@/lib/api";
import type { DatasetAnalytics } from "./types";
import { SummaryCards } from "./SummaryCards";
import { SemanticFlowChart } from "./SemanticFlowChart";
import { CourseProfileTable } from "./CourseProfileTable";
import { SentimentEmotionScatter } from "./SentimentEmotionScatter";
import { ActualVsPredictedChart } from "./ActualVsPredictedChart";
import { SatisfactionSankey } from "./SatisfactionSankey";
import { ExperimentPanel } from "./ExperimentPanel";
import { NetworkGraph } from "./NetworkGraph";

export type ViewKey = "flow" | "profile" | "scatter" | "predicted" | "satisfaction" | "network" | "experiment";

export const ALL_VIEWS: ViewKey[] = ["flow", "profile", "scatter", "predicted", "satisfaction", "network", "experiment"];
/** Sub-tab yang boleh dilihat dosen & mahasiswa. */
export const MEMBER_VIEWS: ViewKey[] = ["flow", "scatter", "predicted", "satisfaction"];

const VIEWS: {
  key: ViewKey;
  label: string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
  needsData: boolean;
}[] = [
  { key: "flow", label: "Alur Semantik", hint: "Q-A → A-F → F-R", icon: Workflow, needsData: true },
  { key: "profile", label: "Profil Mata Kuliah", hint: "Semantik, sentimen & emosi", icon: Table2, needsData: true },
  { key: "scatter", label: "Sentimen × Emosi", hint: "Per mata kuliah & peran", icon: ChartScatter, needsData: true },
  { key: "predicted", label: "Actual vs Predicted", hint: "Regresi similarity", icon: TrendingUp, needsData: true },
  { key: "satisfaction", label: "Indikasi Kepuasan", hint: "Sentimen → relevansi", icon: Smile, needsData: true },
  { key: "network", label: "Network Graph", hint: "MK → sentimen → emosi", icon: Network, needsData: true },
  { key: "experiment", label: "Hasil Eksperimen", hint: "Model ARJUNA-Net", icon: FlaskConical, needsData: false },
];

const STORAGE_KEY = "arjuna.analysis.view";

function initialView(allowed: ViewKey[]): ViewKey {
  if (typeof window === "undefined") return allowed[0];
  const saved = window.localStorage.getItem(STORAGE_KEY) as ViewKey | null;
  return saved && allowed.includes(saved) ? saved : allowed[0];
}

export function AnalysisTab({
  courseId,
  completeOnly,
  allowedViews = ALL_VIEWS,
}: {
  courseId?: string;
  completeOnly: boolean;
  allowedViews?: ViewKey[];
}) {
  const [data, setData] = useState<DatasetAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<ViewKey>(() => initialView(allowedViews));
  const views = VIEWS.filter((v) => allowedViews.includes(v.key));

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    datasetsApi
      .getAnalytics({ courseId, completeOnly })
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setError(e?.message || "Gagal memuat analitik"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [courseId, completeOnly]);

  const selectView = (key: ViewKey) => {
    setView(key);
    window.localStorage.setItem(STORAGE_KEY, key);
  };

  if (loading && !data) {
    return (
      <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-16 text-sm text-slate-500">
        <RefreshCw className="h-4 w-4 animate-spin" /> Menghitung analitik dataset…
      </div>
    );
  }
  if (error) {
    return <div className="glass-panel rounded-3xl p-10 text-center text-sm text-red-600">{error}</div>;
  }
  if (!data) return null;

  const current = views.find((v) => v.key === view) ?? views[0];
  const empty = data.totals.interactions === 0;

  return (
    <div className={`space-y-6 animate-in fade-in duration-300 ${loading ? "opacity-60" : ""}`}>
      <SummaryCards data={data} />

      <div
        role="tablist"
        aria-label="Visualisasi analisis"
        className="glass-panel flex gap-1.5 overflow-x-auto rounded-2xl p-1.5"
      >
        {views.map((v) => {
          const Icon = v.icon;
          const active = v.key === current.key;
          return (
            <button
              key={v.key}
              role="tab"
              id={`analysis-tab-${v.key}`}
              aria-selected={active}
              aria-controls="analysis-panel"
              onClick={() => selectView(v.key)}
              className={`flex min-w-[150px] flex-1 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left transition-all ${
                active
                  ? "bg-[#C9A05C] text-[#0A3266] shadow-md"
                  : "text-slate-600 dark:text-[#ebd09e]/80 hover:bg-black/5 dark:hover:bg-white/5 hover:text-[#0A3266] dark:hover:text-[#FBF8F3]"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex flex-col leading-tight">
                <span className="text-xs font-bold">{v.label}</span>
                <span className={`text-[10px] ${active ? "text-[#0A3266]/75" : "text-slate-500 dark:text-slate-400"}`}>
                  {v.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id="analysis-panel" aria-labelledby={`analysis-tab-${current.key}`} key={current.key} className="animate-in fade-in duration-200">
        {current.needsData && empty ? (
          <div className="glass-panel rounded-3xl p-10 text-center text-sm text-slate-500">
            Belum ada interaksi untuk filter ini.
          </div>
        ) : (
          <>
            {current.key === "flow" && <SemanticFlowChart data={data} />}
            {current.key === "profile" && <CourseProfileTable data={data} />}
            {current.key === "scatter" && <SentimentEmotionScatter data={data} />}
            {current.key === "predicted" && <ActualVsPredictedChart data={data} />}
            {current.key === "satisfaction" && <SatisfactionSankey data={data} />}
            {current.key === "network" && <NetworkGraph courseId={courseId} completeOnly={completeOnly} />}
            {current.key === "experiment" && <ExperimentPanel />}
          </>
        )}
      </div>
    </div>
  );
}
