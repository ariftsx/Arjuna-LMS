"use client";

import {
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DatasetAnalytics, LEVELS, LEVEL_LABEL, VIZ, fmt } from "./types";
import { LegendItem, Panel, TooltipBox } from "./Panel";

export function ActualVsPredictedChart({ data }: { data: DatasetAnalytics }) {
  const a = data.actualVsPredicted;
  const byLevel = LEVELS.map((l) => ({ level: l, points: a.points.filter((p) => p.level === l) }));
  return (
    <Panel
      title="Actual vs Predicted Semantic Similarity"
      subtitle={`Actual = rata-rata similarity Q-A, A-F, F-R; Predicted = regresi linier F-R dari Q-A & A-F. Mean Q-A ${fmt(a.meanQA)} · A-F ${fmt(a.meanAF)} · F-R ${fmt(a.meanFR)} · Actual ${fmt(a.meanActual)} · Predicted ${fmt(a.meanPredicted)}.`}
      badge="Actual vs Predicted Semantic Similarity"
    >
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-2">
        {LEVELS.map((l) => (
          <LegendItem key={l} color={VIZ.level[l]} label={`${LEVEL_LABEL[l]}: ${a.classCounts[l]}`} />
        ))}
      </div>
      <div className="h-[360px] w-full">
        <ResponsiveContainer>
          <ScatterChart margin={{ top: 10, right: 16, bottom: 28, left: 4 }}>
            <CartesianGrid stroke={VIZ.grid} />
            <XAxis
              type="number"
              dataKey="actual"
              domain={[0, 1]}
              tick={{ fontSize: 11, fill: VIZ.axis }}
              label={{ value: "Actual semantic similarity", position: "insideBottom", offset: -16, fontSize: 12, fill: VIZ.axis }}
            />
            <YAxis
              type="number"
              dataKey="predicted"
              domain={[0, 1]}
              tick={{ fontSize: 11, fill: VIZ.axis }}
              label={{ value: "Predicted", angle: -90, position: "insideLeft", offset: 14, fontSize: 12, fill: VIZ.axis }}
            />
            <ReferenceLine segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]} stroke={VIZ.axis} strokeDasharray="4 4" />
            <ReferenceLine x={0.6} stroke={VIZ.grid} strokeDasharray="2 4" />
            <ReferenceLine x={0.75} stroke={VIZ.grid} strokeDasharray="2 4" />
            <Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              content={({ active, payload }: any) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload;
                return (
                  <TooltipBox
                    title={p.courseCode}
                    lines={[
                      ["Kelas", p.level, VIZ.level[p.level as keyof typeof VIZ.level]],
                      ["Actual", fmt(p.actual)],
                      ["Predicted", fmt(p.predicted)],
                    ]}
                  />
                );
              }}
            />
            {byLevel.map(({ level, points }) => (
              <Scatter
                key={level}
                data={points}
                fill={VIZ.level[level]}
                fillOpacity={0.75}
                shape="circle"
                isAnimationActive={false}
              />
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}
