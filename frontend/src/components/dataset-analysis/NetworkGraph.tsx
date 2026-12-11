"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ImageOff, Minus, Plus, RefreshCw, RotateCcw } from "lucide-react";
import { datasets as datasetsApi } from "@/lib/api";
import {
  type DatasetNetwork,
  type Emotion,
  type EmotionCounts,
  type Perspective,
  type Sentiment,
  type SusBucket,
} from "./types";
import { LegendItem, Panel, TooltipBox } from "./Panel";
import { EmotionWindow, type EmotionWindowData } from "./EmotionWindow";

// ─── Warna & label ────────────────────────────────────────────────────────────
const SENTIMENT_COLOR: Record<Sentiment, string> = { Positive: "#1757ac", Negative: "#f47230" };
const SENTIMENT_LABEL: Record<Sentiment, string> = { Positive: "Positif", Negative: "Negatif" };
const COURSE_COLOR = "#0A3266";
const SUS_COLOR: Record<SusBucket, string> = { high: "#2f9e6e", low: "#c98a12", none: "#94a3b8" };
const susLabel = (b: SusBucket, t: number) => (b === "high" ? `SUS ≥ ${t}` : b === "low" ? `SUS < ${t}` : "Tanpa SUS");
const susShort = (b: SusBucket, t: number) => (b === "high" ? `≥${t}` : b === "low" ? `<${t}` : "–");
const fmtSus = (v: number | null) => (v == null ? "–" : v.toFixed(1));
const SUS_BADGE: Record<SusBucket, string> = { high: "SUS tinggi", low: "SUS rendah", none: "Tanpa SUS" };

// ─── Model graf: Sentimen (pusat) -> Mata Kuliah -> kelompok SUS ─────────────────
type Kind = "sentiment" | "course" | "sus";
interface GNode {
  id: string;
  kind: Kind;
  title: string;
  subtitle: string;
  count: number;
  meanSus: number | null;
  emotions: EmotionCounts;
  color: string;
  inner: string;
  outer?: string;
  x: number;
  y: number;
  angle: number;
  r: number;
  parent?: GNode;
  bucket?: SusBucket;
}

const R_COURSE = 170;
const R_SUS = 300;

function buildGraph(net: DatasetNetwork, sentiment: Sentiment) {
  const s = net.sentiments.find((x) => x.sentiment === sentiment);
  if (!s) return { nodes: [] as GNode[], root: null as GNode | null, extent: 300 };
  const t = net.susThreshold;
  const root: GNode = {
    id: "root",
    kind: "sentiment",
    title: `Sentimen ${SENTIMENT_LABEL[sentiment]}`,
    subtitle: `${s.courses.length} mata kuliah`,
    count: s.count,
    meanSus: s.meanSus,
    emotions: s.emotions,
    color: SENTIMENT_COLOR[sentiment],
    inner: SENTIMENT_LABEL[sentiment],
    x: 0,
    y: 0,
    angle: 0,
    r: 40,
  };
  const nodes: GNode[] = [root];
  const n = s.courses.length;
  const maxCourse = Math.max(1, ...s.courses.map((c) => c.count));
  const maxSus = Math.max(1, ...s.courses.flatMap((c) => c.sus.map((g) => g.count)));
  const slice = (Math.PI * 2) / Math.max(n, 1);
  const spread = Math.min(slice * 0.3, 0.32);

  s.courses.forEach((c, i) => {
    const a = (i + 0.5) * slice;
    const cn: GNode = {
      id: `c:${c.courseCode}`,
      kind: "course",
      title: `${c.courseCode} · ${c.courseName}`,
      subtitle: `Sentimen ${SENTIMENT_LABEL[sentiment]}`,
      count: c.count,
      meanSus: c.meanSus,
      emotions: c.emotions,
      color: COURSE_COLOR,
      inner: c.courseCode,
      outer: c.courseName,
      angle: a,
      x: R_COURSE * Math.sin(a),
      y: -R_COURSE * Math.cos(a),
      r: 20 + 10 * Math.sqrt(c.count / maxCourse),
      parent: root,
    };
    nodes.push(cn);
    const k = c.sus.length;
    c.sus.forEach((g, j) => {
      const ga = a + (k > 1 ? (j / (k - 1) - 0.5) * 2 * spread : 0);
      nodes.push({
        id: `${cn.id}|${g.bucket}`,
        kind: "sus",
        title: `${c.courseCode} · ${susLabel(g.bucket, t)}`,
        subtitle: `${c.courseName} · Sentimen ${SENTIMENT_LABEL[sentiment]}`,
        count: g.count,
        meanSus: g.meanSus,
        emotions: g.emotions,
        color: SUS_COLOR[g.bucket],
        inner: susShort(g.bucket, t),
        outer: `${g.count} baris`,
        bucket: g.bucket,
        angle: ga,
        x: R_SUS * Math.sin(ga),
        y: -R_SUS * Math.cos(ga),
        r: g.count === 0 ? 12 : 13 + 9 * Math.sqrt(g.count / maxSus),
        parent: cn,
      });
    });
  });
  return { nodes, root, extent: R_SUS + 85 };
}

function linkPath(p: GNode, c: GNode): string {
  if (p.kind === "sentiment") return `M${p.x.toFixed(1)},${p.y.toFixed(1)}L${c.x.toFixed(1)},${c.y.toFixed(1)}`;
  // MK -> SUS: lengkung halus mengikuti arah cincin
  const rm = (Math.hypot(p.x, p.y) + Math.hypot(c.x, c.y)) / 2;
  const cx = rm * Math.sin(c.angle);
  const cy = -rm * Math.cos(c.angle);
  return `M${p.x.toFixed(1)},${p.y.toFixed(1)}Q${cx.toFixed(1)},${cy.toFixed(1)} ${c.x.toFixed(1)},${c.y.toFixed(1)}`;
}

// ─── Komponen ─────────────────────────────────────────────────────────────────
export function NetworkGraph({ courseId, completeOnly }: { courseId?: string; completeOnly: boolean }) {
  const [perspective, setPerspective] = useState<Perspective>("student");
  const [sentiment, setSentiment] = useState<Sentiment>("Positive");
  const [net, setNet] = useState<DatasetNetwork | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [windowId, setWindowId] = useState<string | null>(null);
  const [hover, setHover] = useState<{ node: GNode; x: number; y: number; w: number } | null>(null);
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });

  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    datasetsApi
      .getNetwork({ courseId, completeOnly, perspective })
      .then((res) => !cancelled && setNet(res))
      .catch((e) => !cancelled && setError(e?.message || "Gagal memuat network graph"))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [courseId, completeOnly, perspective]);

  const { nodes, root, extent } = useMemo(
    () => (net ? buildGraph(net, sentiment) : { nodes: [] as GNode[], root: null, extent: 300 }),
    [net, sentiment],
  );
  const windowNode = nodes.find((n) => n.id === windowId && n.kind === "sus") ?? null;
  const windowData: EmotionWindowData | null = windowNode && {
    title: windowNode.title,
    subtitle: windowNode.subtitle,
    badge: SUS_BADGE[windowNode.bucket!],
    badgeColor: windowNode.color,
    count: windowNode.count,
    meanSus: windowNode.meanSus,
    emotions: windowNode.emotions,
  };
  const closeWindow = useCallback(() => setWindowId(null), []);

  const pickSentiment = (s: Sentiment) => {
    setSentiment(s);
    setWindowId(null);
    setView({ k: 1, x: 0, y: 0 });
  };

  // Zoom roda mouse di sekitar kursor (listener non-pasif agar halaman tidak ikut tergulir).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const pt = svg.createSVGPoint();
      pt.x = e.clientX;
      pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM()!.inverse());
      setView((v) => {
        const k = Math.min(4, Math.max(0.5, v.k * Math.exp(-e.deltaY * 0.0015)));
        return { k, x: p.x - ((p.x - v.x) * k) / v.k, y: p.y - ((p.y - v.y) * k) / v.k };
      });
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, [net, root]);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if ((e.target as Element).closest("[data-node]")) return;
    drag.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d || !svgRef.current) return;
    const scale = (extent * 2) / svgRef.current.clientWidth;
    setView((v) => ({ ...v, x: d.vx + (e.clientX - d.x) * scale, y: d.vy + (e.clientY - d.y) * scale }));
  };
  const endDrag = () => {
    drag.current = null;
  };
  const zoomBy = (f: number) => setView((v) => ({ k: Math.min(4, Math.max(0.5, v.k * f)), x: v.x * f, y: v.y * f }));

  if (loading && !net) {
    return (
      <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-16 text-sm text-slate-500">
        <RefreshCw className="h-4 w-4 animate-spin" /> Menyusun network graph…
      </div>
    );
  }
  if (error) return <div className="glass-panel rounded-3xl p-10 text-center text-sm text-red-600">{error}</div>;
  if (!net) return null;

  const t = net.susThreshold;
  const who = perspective === "student" ? "mahasiswa" : "dosen";
  const sentCount = (s: Sentiment) => net.sentiments.find((x) => x.sentiment === s)?.count ?? 0;
  const imgUrl = (e: Emotion) => {
    const img = net.emotionImages[e];
    return img ? datasetsApi.emotionImageUrl(img) : null;
  };
  const total = root?.count || 1;

  const segBtn = (active: boolean) =>
    `rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
      active
        ? "bg-[#C9A05C] text-[#0A3266] shadow"
        : "text-slate-600 dark:text-slate-300 hover:text-[#0A3266] dark:hover:text-white"
    }`;

  return (
    <Panel
      title="Network Graph"
      subtitle={`Sentimen → mata kuliah → kelompok SUS (≥ ${t} / < ${t}), sudut pandang ${who}. Klik node SUS untuk membuka jendela berisi 5 label emosi, masing-masing diwakili satu gambar dari dataset gambar berlabel emosi.`}
      badge={`${net.total} baris`}
    >
      {/* Kontrol */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div role="radiogroup" aria-label="Sentimen" className="flex rounded-xl bg-black/5 dark:bg-white/5 p-1">
          {(["Positive", "Negative"] as Sentiment[]).map((s) => (
            <button
              key={s}
              role="radio"
              aria-checked={sentiment === s}
              onClick={() => pickSentiment(s)}
              className={segBtn(sentiment === s)}
            >
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full align-middle" style={{ background: SENTIMENT_COLOR[s] }} />
              {SENTIMENT_LABEL[s]} <span className="font-semibold opacity-70">({sentCount(s)})</span>
            </button>
          ))}
        </div>
        <div role="radiogroup" aria-label="Sudut pandang" className="flex rounded-xl bg-black/5 dark:bg-white/5 p-1">
          {(["student", "lecturer"] as Perspective[]).map((p) => (
            <button
              key={p}
              role="radio"
              aria-checked={perspective === p}
              onClick={() => {
                setPerspective(p);
                setWindowId(null);
              }}
              className={segBtn(perspective === p)}
            >
              {p === "student" ? "Mahasiswa" : "Dosen"}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1">
          {[
            { label: "Perbesar", icon: Plus, fn: () => zoomBy(1.25) },
            { label: "Perkecil", icon: Minus, fn: () => zoomBy(1 / 1.25) },
            { label: "Atur ulang tampilan", icon: RotateCcw, fn: () => setView({ k: 1, x: 0, y: 0 }) },
          ].map(({ label, icon: Icon, fn }) => (
            <button
              key={label}
              onClick={fn}
              aria-label={label}
              title={label}
              className="rounded-lg border border-black/10 dark:border-white/10 p-2 text-slate-600 dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Icon className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>
      </div>

      {!net.imagesAvailable && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          <ImageOff className="h-4 w-4 shrink-0" />
          Folder gambar emosi belum tersedia di server (EMOTION_IMAGES_DIR); emosi ditampilkan tanpa gambar.
        </div>
      )}

      {!root ? (
        <div className="rounded-2xl p-10 text-center text-sm text-slate-500">
          Belum ada baris bersentimen {SENTIMENT_LABEL[sentiment].toLowerCase()} untuk filter ini.
        </div>
      ) : (
        <div className="space-y-3">
          <div
            ref={wrapRef}
            className={`relative overflow-hidden rounded-2xl border border-black/5 dark:border-white/10 bg-white/40 dark:bg-black/10 ${loading ? "opacity-60" : ""}`}
          >
            <svg
              ref={svgRef}
              viewBox={`${-extent} ${-extent} ${extent * 2} ${extent * 2}`}
              className="block h-[520px] sm:h-[620px] w-full cursor-grab touch-none select-none active:cursor-grabbing"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerLeave={endDrag}
              role="img"
              aria-label={`Network graph sentimen ${SENTIMENT_LABEL[sentiment]}`}
            >
              <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
                <g fill="none" strokeLinecap="round">
                  {nodes.slice(1).map((n) => (
                    <path
                      key={`l-${n.id}`}
                      d={linkPath(n.parent!, n)}
                      stroke={n.kind === "course" ? SENTIMENT_COLOR[sentiment] : SUS_COLOR[n.bucket!]}
                      strokeOpacity={n.count === 0 ? 0.2 : 0.5}
                      strokeWidth={1.5 + 9 * Math.sqrt(n.count / total)}
                    />
                  ))}
                </g>
                {nodes.map((n) => {
                  const isSus = n.kind === "sus";
                  const isOpen = windowId === n.id;
                  const d = n.r + 7;
                  const lx = n.x + Math.sin(n.angle) * d;
                  const ly = n.y - Math.cos(n.angle) * d;
                  const anchor =
                    Math.abs(Math.sin(n.angle)) < 0.25 ? "middle" : Math.sin(n.angle) > 0 ? "start" : "end";
                  return (
                    <g
                      key={n.id}
                      data-node
                      role={isSus ? "button" : undefined}
                      tabIndex={isSus ? 0 : undefined}
                      aria-haspopup={isSus ? "dialog" : undefined}
                      aria-label={`${n.title}, ${n.count} baris, rata-rata SUS ${fmtSus(n.meanSus)}${isSus ? ", buka jendela emosi" : ""}`}
                      className={isSus ? "cursor-pointer outline-none" : undefined}
                      onClick={() => isSus && setWindowId(n.id)}
                      onKeyDown={(e) => {
                        if (isSus && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          setWindowId(n.id);
                        }
                      }}
                      onMouseMove={(e) => {
                        const box = wrapRef.current?.getBoundingClientRect();
                        if (box) setHover({ node: n, x: e.clientX - box.left, y: e.clientY - box.top, w: box.width });
                      }}
                      onMouseLeave={() => setHover(null)}
                    >
                      {isOpen && <circle cx={n.x} cy={n.y} r={n.r + 6} fill="none" stroke="#C9A05C" strokeWidth={3} />}
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={n.r}
                        fill={n.color}
                        fillOpacity={n.count === 0 ? 0.3 : 1}
                        stroke="#fff"
                        strokeOpacity={0.9}
                        strokeWidth={2}
                        strokeDasharray={n.count === 0 ? "4 3" : undefined}
                      />
                      <text
                        x={n.x}
                        y={n.y}
                        dy="0.35em"
                        textAnchor="middle"
                        className="pointer-events-none font-bold"
                        fill="#fff"
                        fontSize={n.kind === "sentiment" ? 13 : 10}
                      >
                        {n.inner}
                      </text>
                      {n.kind === "sus" && n.outer && (
                        <text
                          x={lx}
                          y={ly}
                          dy="0.35em"
                          textAnchor={anchor}
                          className="pointer-events-none fill-slate-700 dark:fill-slate-200 font-semibold"
                          fontSize={9.5}
                        >
                          {n.outer}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            </svg>

            {hover && (
              <div
                className="pointer-events-none absolute z-10"
                style={{ left: Math.max(4, Math.min(hover.x + 14, hover.w - 220)), top: hover.y + 14 }}
              >
                <TooltipBox
                  title={hover.node.title}
                  lines={[
                    ["Baris", String(hover.node.count)],
                    ["Rata-rata SUS", fmtSus(hover.node.meanSus)],
                    ...(hover.node.kind === "sus" ? [["Klik", "buka jendela emosi"] as [string, string]] : []),
                  ]}
                />
              </div>
            )}
            <p className="pointer-events-none absolute bottom-2 left-3 text-[10px] text-slate-500 dark:text-slate-400">
              Gulir untuk zoom · seret untuk menggeser
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1">
            <LegendItem color={SENTIMENT_COLOR[sentiment]} label={`Sentimen ${SENTIMENT_LABEL[sentiment]} (pusat)`} />
            <LegendItem color={COURSE_COLOR} label="Mata kuliah" />
            <LegendItem color={SUS_COLOR.high} label={susLabel("high", t)} />
            <LegendItem color={SUS_COLOR.low} label={susLabel("low", t)} />
            <span className="text-[11px] text-slate-500 dark:text-slate-400">· klik node SUS untuk membuka jendela emosi</span>
            {net.unlabeled > 0 && (
              <span className="text-[11px] text-slate-500">
                · {net.unlabeled} baris tanpa label sentimen/emosi tidak ditampilkan
              </span>
            )}
          </div>
        </div>
      )}
      <EmotionWindow data={windowData} imageUrl={imgUrl} onClose={closeWindow} />
    </Panel>
  );
}
