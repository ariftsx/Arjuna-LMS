"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { datasets as datasetsApi } from "@/lib/api";
import type { DatasetAnalytics } from "./types";
import { SummaryCards } from "./SummaryCards";
import { SemanticFlowChart } from "./SemanticFlowChart";
import { CourseProfileTable } from "./CourseProfileTable";
import { SentimentEmotionScatter } from "./SentimentEmotionScatter";
import { ActualVsPredictedChart } from "./ActualVsPredictedChart";
import { SatisfactionSankey } from "./SatisfactionSankey";
import { ExperimentPanel } from "./ExperimentPanel";

export function AnalysisTab({ courseId, completeOnly }: { courseId?: string; completeOnly: boolean }) {
  const [data, setData] = useState<DatasetAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className={`space-y-6 animate-in fade-in duration-300 ${loading ? "opacity-60" : ""}`}>
      <SummaryCards data={data} />
      {data.totals.interactions === 0 ? (
        <div className="glass-panel rounded-3xl p-10 text-center text-sm text-slate-500">
          Belum ada interaksi untuk filter ini.
        </div>
      ) : (
        <>
          <SemanticFlowChart data={data} />
          <CourseProfileTable data={data} />
          <SentimentEmotionScatter data={data} />
          <ActualVsPredictedChart data={data} />
          <SatisfactionSankey data={data} />
        </>
      )}
      <ExperimentPanel />
    </div>
  );
}
