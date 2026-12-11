"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ImageOff, Smile, X } from "lucide-react";
import { EMOTIONS, type Emotion, type EmotionCounts } from "./types";

export const EMOTION_COLOR: Record<Emotion, string> = {
  Happiness: "#e3a92b",
  Anger: "#d64545",
  Fear: "#7c5cc4",
  Disgust: "#3f8f4f",
  Sadness: "#2a9d8f",
};
const EMOTION_ID: Record<Emotion, string> = {
  Happiness: "Senang",
  Anger: "Marah",
  Fear: "Takut",
  Disgust: "Jijik",
  Sadness: "Sedih",
};

export interface EmotionWindowData {
  title: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
  count: number;
  meanSus: number | null;
  emotions: EmotionCounts;
}

/**
 * Jendela (modal) emosi untuk node SUS di Network Graph: 5 label emosi, masing-masing
 * diwakili satu gambar dari dataset gambar berlabel emosi.
 */
export function EmotionWindow({
  data,
  imageUrl,
  onClose,
}: {
  data: EmotionWindowData | null;
  imageUrl: (e: Emotion) => string | null;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!data) return;
    const prevFocus = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prevFocus?.focus?.();
    };
  }, [data, onClose]);

  if (!data || typeof document === "undefined") return null;

  const dominant = EMOTIONS.reduce<Emotion | null>(
    (best, e) => (data.emotions[e] > 0 && (!best || data.emotions[e] > data.emotions[best]) ? e : best),
    null,
  );

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md animate-in fade-in duration-200">
      <div className="fixed inset-0 -z-10" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="emotion-window-title"
        className="glass-panel relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-[#C9A05C]/30 p-5 shadow-2xl sm:p-7 animate-in zoom-in-95 duration-200"
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Tutup jendela emosi"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-black/5 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Header */}
        <div className="flex items-start gap-4 pr-8">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#C9A05C]/40 bg-[#C9A05C]/15 text-[#8c6828] dark:text-[#ebd09e]">
            <Smile className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 id="emotion-window-title" className="text-base font-extrabold text-[#0A3266] dark:text-white sm:text-lg">
                {data.title}
              </h3>
              <span
                className="rounded-lg px-2 py-0.5 text-[11px] font-bold text-white"
                style={{ background: data.badgeColor }}
              >
                {data.badge}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{data.subtitle}</p>
          </div>
        </div>

        {/* Ringkasan */}
        <div className="mt-5 grid grid-cols-3 gap-2 text-center sm:gap-3">
          {[
            { v: String(data.count), l: "baris dataset" },
            { v: data.meanSus == null ? "–" : data.meanSus.toFixed(1), l: "rata-rata SUS" },
            { v: dominant ?? "–", l: "emosi dominan", c: dominant ? EMOTION_COLOR[dominant] : undefined },
          ].map((s) => (
            <div key={s.l} className="rounded-2xl bg-black/5 py-3 dark:bg-white/5">
              <div className="text-lg font-extrabold tabular-nums text-[#0A3266] dark:text-white sm:text-xl" style={s.c ? { color: s.c } : undefined}>
                {s.v}
              </div>
              <div className="text-[10px] text-slate-500 sm:text-[11px]">{s.l}</div>
            </div>
          ))}
        </div>

        {/* Label emosi + gambar wakil */}
        <h4 className="mb-3 mt-6 text-[11px] font-bold uppercase tracking-wide text-[#8c6828] dark:text-[#ebd09e]">
          Label emosi
        </h4>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {EMOTIONS.map((e) => {
            const c = data.emotions[e];
            const pct = data.count ? (c / data.count) * 100 : 0;
            const url = imageUrl(e);
            const isTop = e === dominant;
            return (
              <li
                key={e}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-white/60 dark:bg-white/5 ${
                  isTop ? "border-transparent" : "border-black/5 dark:border-white/10"
                } ${c === 0 ? "opacity-50" : ""}`}
                style={isTop ? { boxShadow: `0 0 0 2.5px ${EMOTION_COLOR[e]}` } : undefined}
              >
                <div className="relative aspect-square w-full bg-black/5 dark:bg-white/5">
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt={`Gambar wakil emosi ${e}`} className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                      <ImageOff className="h-8 w-8" />
                    </div>
                  )}
                  <span
                    className="absolute left-2 top-2 rounded-md px-1.5 py-0.5 text-[10px] font-bold text-white shadow"
                    style={{ background: EMOTION_COLOR[e] }}
                  >
                    {e}
                  </span>
                </div>
                <div className="flex flex-1 flex-col p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">{EMOTION_ID[e]}</span>
                    <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">{pct.toFixed(0)}%</span>
                  </div>
                  <div className="mt-0.5 text-xl font-extrabold tabular-nums text-[#0A3266] dark:text-white">
                    {c}
                    <span className="ml-1 text-[11px] font-semibold text-slate-500">baris</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: EMOTION_COLOR[e] }} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        <p className="mt-4 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          Gambar adalah contoh ekspresi dari dataset gambar berlabel emosi (satu gambar per label), bukan foto orang pada
          baris dataset.
        </p>

        <div className="mt-5 flex justify-end border-t border-black/10 pt-4 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#0A3266] px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-[#0A3266]/30 transition-all hover:bg-[#13498f] active:scale-95"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
