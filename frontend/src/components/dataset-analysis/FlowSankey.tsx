"use client";

import { ResponsiveContainer, Sankey, Tooltip } from "recharts";
import { TooltipBox } from "./Panel";

export interface FlowNode {
  name: string;
  label: string;
  color: string;
}
export interface FlowLink {
  source: number;
  target: number;
  value: number;
}

/**
 * Sankey dengan node berwarna per kategori dan pita abu-abu transparan.
 * Label node: nama + jumlah, ditulis dengan tinta teks (bukan warna seri).
 */
export function FlowSankey({
  nodes,
  links,
  total,
  height = 380,
}: {
  nodes: FlowNode[];
  links: FlowLink[];
  total: number;
  height?: number;
}) {
  if (!links.length) {
    return <p className="py-10 text-center text-xs text-slate-500">Belum ada data.</p>;
  }
  const lastColumnNames = new Set(nodes.filter((_, i) => !links.some((l) => l.source === i)).map((n) => n.name));

  const renderNode = (props: any) => {
    const { x, y, width, height: h, index, payload } = props;
    const node = nodes[index];
    const isRight = lastColumnNames.has(node.name);
    const value = payload.value as number;
    return (
      <g>
        <rect x={x} y={y} width={width} height={Math.max(h, 2)} rx={3} fill={node.color} />
        <text
          x={isRight ? x - 8 : x + width + 8}
          y={y + h / 2}
          textAnchor={isRight ? "end" : "start"}
          dominantBaseline="middle"
          className="fill-slate-700 dark:fill-slate-200"
          fontSize={12}
          fontWeight={600}
        >
          {node.label} · {value.toLocaleString("id-ID")}
        </text>
      </g>
    );
  };

  const renderLink = (props: any) => {
    const { sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload } = props;
    const color = nodes[payload.source.index ?? payload.source]?.color ?? "#94a3b8";
    return (
      <path
        d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
        fill="none"
        stroke={color}
        strokeOpacity={0.28}
        strokeWidth={Math.max(linkWidth, 1)}
      />
    );
  };

  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer>
        <Sankey
          data={{ nodes: nodes.map((n) => ({ name: n.name })), links }}
          node={renderNode}
          link={renderLink}
          nodePadding={22}
          nodeWidth={14}
          iterations={0}
          margin={{ top: 10, right: 150, bottom: 10, left: 150 }}
          sort={false}
        >
          <Tooltip
            content={({ active, payload }: any) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload?.payload ?? payload[0].payload;
              if (p?.source !== undefined && p?.target !== undefined) {
                const s = nodes[p.source.index ?? p.source];
                const t = nodes[p.target.index ?? p.target];
                return (
                  <TooltipBox
                    title={`${s?.label} → ${t?.label}`}
                    lines={[["Interaksi", `${p.value} (${((p.value / total) * 100).toFixed(1)}%)`]]}
                  />
                );
              }
              const n = nodes.find((x) => x.name === p?.name);
              return (
                <TooltipBox
                  title={n?.label ?? p?.name}
                  lines={[["Interaksi", `${p?.value} (${((p?.value / total) * 100).toFixed(1)}%)`, n?.color]]}
                />
              );
            }}
          />
        </Sankey>
      </ResponsiveContainer>
    </div>
  );
}
