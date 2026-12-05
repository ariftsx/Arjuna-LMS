"use client";

import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { DatasetAnalytics, LEVELS, LEVEL_LABEL, ROLE_LABEL, Role, VIZ } from "./types";
import { LegendItem, Panel, TooltipBox } from "./Panel";

type Point = DatasetAnalytics["scatter"][number];

function RingDot(props: any) {
  const { cx, cy, payload } = props as { cx: number; cy: number; payload: Point };
  if (cx == null || cy == null) return null;
  const fill = payload.role === "Lecturer" ? VIZ.lecturer : VIZ.student;
  return (
    <g>
      <circle cx={cx} cy={cy} r={9} fill="none" stroke={VIZ.level[payload.semanticLevel]} strokeWidth={3} />
      <circle cx={cx} cy={cy} r={5} fill={fill} stroke="var(--background, #fff)" strokeWidth={1} />
    </g>
  );
}

function PanelChart({
  points,
  x,
  y,
  xLabel,
  yLabel,
}: {
  points: Point[];
  x: keyof Point;
  y: keyof Point;
  xLabel: string;
  yLabel: string;
}) {
  return (
    <div className="h-[320px] w-full">
      <ResponsiveContainer>
        <ScatterChart margin={{ top: 10, right: 16, bottom: 28, left: 4 }}>
          <CartesianGrid stroke={VIZ.grid} />
          <XAxis
            type="number"
            dataKey={x as string}
            name={xLabel}
            allowDecimals={false}
            tick={{ fontSize: 11, fill: VIZ.axis }}
            label={{ value: xLabel, position: "insideBottom", offset: -16, fontSize: 12, fill: VIZ.axis }}
          />
          <YAxis
            type="number"
            dataKey={y as string}
            name={yLabel}
            allowDecimals={false}
            tick={{ fontSize: 11, fill: VIZ.axis }}
            label={{ value: yLabel, angle: -90, position: "insideLeft", offset: 14, fontSize: 12, fill: VIZ.axis }}
          />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }: any) => {
              if (!active || !payload?.length) return null;
              const p: Point = payload[0].payload;
              return (
                <TooltipBox
                  title={`${p.courseCode} – ${p.courseName}`}
                  lines={[
                    ["Peran", ROLE_LABEL[p.role], p.role === "Lecturer" ? VIZ.lecturer : VIZ.student],
                    ["Level semantik", p.semanticLevel, VIZ.level[p.semanticLevel]],
                    [xLabel, String(p[x])],
                    [yLabel, String(p[y])],
                  ]}
                />
              );
            }}
          />
          <Scatter data={points} shape={<RingDot />} isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SentimentEmotionScatter({ data }: { data: DatasetAnalytics }) {
  const pos = data.scatter.filter((p) => p.posCount > 0 || p.happinessCount > 0);
  const neg = data.scatter.filter((p) => p.negCount > 0 || p.negEmotionCount > 0);
  return (
    <Panel
      title="Sentimen × Emosi per Mata Kuliah, Peran, dan Level Semantik"
      subtitle="Setiap titik = satu mata kuliah × peran × level semantik. Skor semantik dosen = Jawaban→Feedback; mahasiswa = rata-rata Pertanyaan→Jawaban dan Feedback→Reaksi (Sentence-BERT)."
      badge="Notebook sel [23]"
    >
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2">
        {(["Lecturer", "Student"] as Role[]).map((r) => (
          <LegendItem key={r} color={r === "Lecturer" ? VIZ.lecturer : VIZ.student} label={ROLE_LABEL[r]} />
        ))}
        {LEVELS.map((l) => (
          <LegendItem key={l} color={VIZ.level[l]} label={`Cincin: ${LEVEL_LABEL[l]}`} ring />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div>
          <h4 className="mb-1 text-sm font-bold text-[#0A3266] dark:text-[#FBF8F3]">Analisis Sentimen Positif</h4>
          <PanelChart points={pos} x="posCount" y="happinessCount" xLabel="Jumlah sentimen positif" yLabel="Jumlah Happiness" />
        </div>
        <div>
          <h4 className="mb-1 text-sm font-bold text-[#0A3266] dark:text-[#FBF8F3]">Analisis Sentimen Negatif</h4>
          <PanelChart
            points={neg}
            x="negCount"
            y="negEmotionCount"
            xLabel="Jumlah sentimen negatif"
            yLabel="Anger + Fear + Disgust + Sadness"
          />
        </div>
      </div>
    </Panel>
  );
}
