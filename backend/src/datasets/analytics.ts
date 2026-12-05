/**
 * Analitik dataset ARJUNA (port agregasi notebook ARJUNA_Net-R.ipynb).
 *
 * Baris hasil import membawa nilai turunan notebook (F-R RandomForest, Sentence-BERT) sehingga
 * angka di sini identik dengan notebook. Baris live (diskusi baru) memakai heuristik sebagai
 * pengganti (lihat `frHeuristic`).
 *
 *  - semanticFlow      sel [20]  Q-A (dataset) -> A-F (dataset) -> F-R (RF)
 *  - courseProfile     sel [24]  dosen = level A-F SBERT, mahasiswa = level Q-A SBERT
 *  - scatter           sel [23]  dosen = A-F, mahasiswa = (Q-A + F-R)/2, per MK x peran x level
 *  - actualVsPredicted sel [26]  all-MiniLM-L6-v2 + LinearRegression
 *  - sankey            sel [34]  pasangan sentimen -> pola relevansi -> indikasi kepuasan
 */
import type { DatasetRow } from './datasets.service';

export type Level = 'High' | 'Moderate' | 'Low';
export type Role = 'Lecturer' | 'Student';
export const LEVELS: Level[] = ['High', 'Moderate', 'Low'];
export const EMOTIONS = ['Happiness', 'Anger', 'Fear', 'Disgust', 'Sadness'] as const;
export type Emotion = (typeof EMOTIONS)[number];
const NEGATIVE_EMOTIONS: Emotion[] = ['Anger', 'Fear', 'Disgust', 'Sadness'];

/** Nama mata kuliah persis seperti pemetaan di notebook. */
export const COURSE_NAMES: Record<string, string> = {
  MK001: 'Human-Computer Interaction',
  MK002: 'SQL',
  MK003: 'Computer Networks',
  MK004: 'Generative AI',
  MK005: 'CCNA',
  MK006: 'Object-Oriented Analysis',
  MK007: 'Business Process Management',
  MK008: 'Big Data',
  MK009: 'Digital Transformation',
  MK010: 'Business Process Management',
};

interface Sims {
  qa: number;
  af: number;
  fr: number;
}
interface NotebookDerived {
  c23?: Sims;
  c24?: Sims;
  c26?: Sims & { actual: number; predicted: number };
}

export interface DatasetRecordLike {
  rowIndex: number;
  frRelevance: number | null;
  sbertQa: number | null;
  sbertAf: number | null;
  sbertFr: number | null;
  sbertPredicted: number | null;
  notebookDerived: unknown;
}

export interface AnalyticsItem {
  row: DatasetRow;
  record: DatasetRecordLike | null;
}

export interface DatasetAnalytics {
  totals: {
    interactions: number;
    meanQA: number;
    meanAF: number;
    meanFR: number;
    fullyCoherentHHH: number;
    fullyCoherentPct: number;
    researchRows: number;
    liveRows: number;
  };
  semanticFlow: {
    levels: Record<'qa' | 'af' | 'fr', Record<Level, number>>;
    transitions: { from: string; to: string; value: number }[];
    topPatterns: { pattern: string; count: number; pct: number }[];
  };
  courseProfile: {
    courseCode: string;
    courseName: string;
    role: Role;
    users: number;
    n: number;
    semantic: Record<Level, number>;
    sentiment: { Positive: number; Negative: number };
    emotion: Record<Emotion, number>;
  }[];
  scatter: {
    courseCode: string;
    courseName: string;
    role: Role;
    semanticLevel: Level;
    posCount: number;
    negCount: number;
    happinessCount: number;
    negEmotionCount: number;
  }[];
  actualVsPredicted: {
    points: { courseCode: string; actual: number; predicted: number; level: Level }[];
    meanQA: number;
    meanAF: number;
    meanFR: number;
    meanActual: number;
    meanPredicted: number;
    classCounts: Record<Level, number>;
  };
  sankey: {
    nodes: { name: string; column: 0 | 1 | 2 }[];
    links: { source: number; target: number; value: number }[];
    indication: { positive: number; negative: number };
  };
  sus: { lecturerMean: number | null; studentMean: number | null; lecturerN: number; studentN: number };
}

export const levelOf = (x: number): Level => (x >= 0.75 ? 'High' : x >= 0.6 ? 'Moderate' : 'Low');

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : parseFloat(String(v ?? ''));
  return Number.isFinite(n) ? n : 0;
};
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const clip01 = (x: number) => Math.min(1, Math.max(0, x));

/** Normalisasi sentimen seperti notebook: Positif/Positive -> Positive. */
export function normSentiment(v: string): 'Positive' | 'Negative' | null {
  const s = (v || '').trim().toLowerCase();
  if (s.startsWith('positi')) return 'Positive';
  if (s.startsWith('negati')) return 'Negative';
  return null;
}
const normEmotion = (v: string): Emotion | null => {
  const s = (v || '').trim().toLowerCase();
  return (EMOTIONS.find((e) => e.toLowerCase() === s) as Emotion) ?? null;
};

/**
 * Estimasi F-R untuk baris live (tanpa model RF): overlap token Feedback <-> Reaction,
 * skala sama seperti heuristik A-F sistem. 0 jika reaksi kosong.
 */
export function frHeuristic(feedback: string, reaction: string): number {
  const tok = (t: string) =>
    new Set(
      (t || '')
        .toLowerCase()
        .replace(/[^\w\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 2),
    );
  const f = tok(feedback);
  const r = tok(reaction);
  if (!r.size) return 0;
  if (!f.size) return 0.7;
  let inter = 0;
  f.forEach((w) => r.has(w) && inter++);
  const ratio = inter / Math.min(f.size, r.size);
  return Math.round(Math.min(0.98, Math.max(0.6, 0.66 + ratio * 0.3)) * 100) / 100;
}

interface Derived {
  courseCode: string;
  qa: number;
  af: number;
  fr: number;
  c23: Sims;
  c24: Sims;
  c26: Sims & { actual: number; predicted: number };
  lecSent: 'Positive' | 'Negative' | null;
  stuSent: 'Positive' | 'Negative' | null;
  lecEmo: Emotion | null;
  stuEmo: Emotion | null;
  row: DatasetRow;
}

function derive(item: AnalyticsItem): Derived {
  const { row, record } = item;
  const qa = num(row['Q-A_Relevance']);
  const af = num(row['A-F_Relevance']);
  const nb = (record?.notebookDerived ?? {}) as NotebookDerived;
  const fr = record?.frRelevance ?? frHeuristic(row.Lecturer_Feedback, row.Student_Reaction);
  const heur: Sims = { qa, af, fr };
  const c24 = nb.c24 ?? (record?.sbertQa != null
    ? { qa: record.sbertQa, af: record.sbertAf ?? af, fr: record.sbertFr ?? fr }
    : heur);
  const c26 = nb.c26 ?? { ...heur, actual: (qa + af + fr) / 3, predicted: record?.sbertPredicted ?? fr };
  return {
    courseCode: row.Course_ID,
    qa,
    af,
    fr,
    c23: nb.c23 ?? c24,
    c24,
    c26,
    lecSent: normSentiment(row.Lecturer_Sentiment),
    stuSent: normSentiment(row.Student_Sentiment),
    lecEmo: normEmotion(row.Lecturer_Emotion),
    stuEmo: normEmotion(row.Student_Emotion),
    row,
  };
}

const zeroLevels = (): Record<Level, number> => ({ High: 0, Moderate: 0, Low: 0 });
const zeroEmotions = (): Record<Emotion, number> => ({
  Happiness: 0,
  Anger: 0,
  Fear: 0,
  Disgust: 0,
  Sadness: 0,
});
const courseOrder = (ds: Derived[]) => [...new Set(ds.map((d) => d.courseCode))].sort();

function semanticFlow(ds: Derived[]): DatasetAnalytics['semanticFlow'] {
  const levels = { qa: zeroLevels(), af: zeroLevels(), fr: zeroLevels() };
  const trans = new Map<string, number>();
  const patterns = new Map<string, number>();
  for (const d of ds) {
    const [a, b, c] = [levelOf(d.qa), levelOf(d.af), levelOf(d.fr)];
    levels.qa[a]++;
    levels.af[b]++;
    levels.fr[c]++;
    const t1 = `QA:${a}|AF:${b}`;
    const t2 = `AF:${b}|FR:${c}`;
    trans.set(t1, (trans.get(t1) ?? 0) + 1);
    trans.set(t2, (trans.get(t2) ?? 0) + 1);
    const p = `${a} → ${b} → ${c}`;
    patterns.set(p, (patterns.get(p) ?? 0) + 1);
  }
  const transitions: { from: string; to: string; value: number }[] = [];
  for (const [from, to] of [
    ['QA', 'AF'],
    ['AF', 'FR'],
  ]) {
    for (const x of LEVELS) {
      for (const y of LEVELS) {
        const v = trans.get(`${from}:${x}|${to}:${y}`);
        if (v) transitions.push({ from: `${from}:${x}`, to: `${to}:${y}`, value: v });
      }
    }
  }
  const topPatterns = [...patterns.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([pattern, count]) => ({ pattern, count, pct: ds.length ? (count / ds.length) * 100 : 0 }));
  return { levels, transitions, topPatterns };
}

function courseProfile(ds: Derived[]): DatasetAnalytics['courseProfile'] {
  const out: DatasetAnalytics['courseProfile'] = [];
  for (const role of ['Lecturer', 'Student'] as Role[]) {
    for (const code of courseOrder(ds)) {
      const g = ds.filter((d) => d.courseCode === code);
      const semantic = zeroLevels();
      const sentiment = { Positive: 0, Negative: 0 };
      const emotion = zeroEmotions();
      const users = new Set<string>();
      for (const d of g) {
        const score = role === 'Lecturer' ? d.c24.af : d.c24.qa;
        semantic[levelOf(score)]++;
        const s = role === 'Lecturer' ? d.lecSent : d.stuSent;
        if (s) sentiment[s]++;
        const e = role === 'Lecturer' ? d.lecEmo : d.stuEmo;
        if (e) emotion[e]++;
        users.add(role === 'Lecturer' ? d.row.Lecturer_ID : d.row.Student_ID);
      }
      out.push({
        courseCode: code,
        courseName: COURSE_NAMES[code] ?? code,
        role,
        users: users.size,
        n: g.length,
        semantic,
        sentiment,
        emotion,
      });
    }
  }
  return out;
}

function scatter(ds: Derived[]): DatasetAnalytics['scatter'] {
  const out: DatasetAnalytics['scatter'] = [];
  for (const role of ['Lecturer', 'Student'] as Role[]) {
    for (const code of courseOrder(ds)) {
      for (const lvl of LEVELS) {
        const g = ds.filter((d) => {
          if (d.courseCode !== code) return false;
          const score = role === 'Lecturer' ? d.c23.af : (d.c23.qa + d.c23.fr) / 2;
          return levelOf(score) === lvl;
        });
        if (!g.length) continue;
        let pos = 0;
        let neg = 0;
        let hap = 0;
        let negEmo = 0;
        for (const d of g) {
          const s = role === 'Lecturer' ? d.lecSent : d.stuSent;
          const e = role === 'Lecturer' ? d.lecEmo : d.stuEmo;
          if (s === 'Positive') pos++;
          if (s === 'Negative') neg++;
          if (e === 'Happiness') hap++;
          if (e && NEGATIVE_EMOTIONS.includes(e)) negEmo++;
        }
        out.push({
          courseCode: code,
          courseName: COURSE_NAMES[code] ?? code,
          role,
          semanticLevel: lvl,
          posCount: pos,
          negCount: neg,
          happinessCount: hap,
          negEmotionCount: negEmo,
        });
      }
    }
  }
  return out;
}

function actualVsPredicted(ds: Derived[]): DatasetAnalytics['actualVsPredicted'] {
  const classCounts = zeroLevels();
  const points = ds.map((d) => {
    const actual = Math.min(1, Math.max(-1, d.c26.actual));
    const predicted = Math.min(1, Math.max(-1, d.c26.predicted));
    const level = levelOf(actual);
    classCounts[level]++;
    return { courseCode: d.courseCode, actual, predicted, level };
  });
  return {
    points,
    meanQA: mean(ds.map((d) => d.c26.qa)),
    meanAF: mean(ds.map((d) => d.c26.af)),
    meanFR: mean(ds.map((d) => d.c26.fr)),
    meanActual: mean(points.map((p) => p.actual)),
    meanPredicted: mean(points.map((p) => p.predicted)),
    classCounts,
  };
}

const SANKEY_ORDER: string[][] = [
  ['S+ / L+', 'S+ / L-', 'S- / L+', 'S- / L-'],
  ['Both high', 'One high', 'Neither high'],
  ['Positive indication', 'Negative indication'],
];

function sankey(ds: Derived[]): DatasetAnalytics['sankey'] {
  const keyed: string[][] = [];
  for (const d of ds) {
    if (!d.stuSent || !d.lecSent) continue; // notebook: dropna
    const qaHigh = d.qa >= 0.75;
    const afHigh = d.af >= 0.75;
    const score =
      (d.stuSent === 'Positive' ? 1 : 0) +
      (d.lecSent === 'Positive' ? 1 : 0) +
      (d.stuEmo === 'Happiness' ? 1 : 0) +
      (d.lecEmo === 'Happiness' ? 1 : 0) +
      (qaHigh ? 1 : 0) +
      (afHigh ? 1 : 0);
    keyed.push([
      `S${d.stuSent === 'Positive' ? '+' : '-'} / L${d.lecSent === 'Positive' ? '+' : '-'}`,
      qaHigh && afHigh ? 'Both high' : qaHigh !== afHigh ? 'One high' : 'Neither high',
      score >= 4 ? 'Positive indication' : 'Negative indication',
    ]);
  }
  const nodes: DatasetAnalytics['sankey']['nodes'] = [];
  const idx = new Map<string, number>();
  SANKEY_ORDER.forEach((cats, col) =>
    cats.forEach((c) => {
      if (keyed.some((k) => k[col] === c)) {
        idx.set(`${col}:${c}`, nodes.length);
        nodes.push({ name: c, column: col as 0 | 1 | 2 });
      }
    }),
  );
  const counts = new Map<string, number>();
  for (const k of keyed) {
    for (const col of [0, 1]) {
      const key = `${idx.get(`${col}:${k[col]}`)}>${idx.get(`${col + 1}:${k[col + 1]}`)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const links = [...counts.entries()]
    .map(([k, value]) => {
      const [source, target] = k.split('>').map(Number);
      return { source, target, value };
    })
    .sort((a, b) => a.source - b.source || a.target - b.target);
  return {
    nodes,
    links,
    indication: {
      positive: keyed.filter((k) => k[2] === 'Positive indication').length,
      negative: keyed.filter((k) => k[2] === 'Negative indication').length,
    },
  };
}

function sus(ds: Derived[]): DatasetAnalytics['sus'] {
  const lec = new Map<string, number>();
  const stu = new Map<string, number>();
  for (const d of ds) {
    const l = d.row.Lecturer_SUS;
    const s = d.row.Student_SUS;
    if (typeof l === 'number') lec.set(d.row.Lecturer_ID, l);
    if (typeof s === 'number') stu.set(d.row.Student_ID, s);
  }
  return {
    lecturerMean: lec.size ? mean([...lec.values()]) : null,
    studentMean: stu.size ? mean([...stu.values()]) : null,
    lecturerN: lec.size,
    studentN: stu.size,
  };
}

export function computeAnalytics(items: AnalyticsItem[]): DatasetAnalytics {
  const ds = items.map(derive);
  const hhh = ds.filter(
    (d) => levelOf(d.qa) === 'High' && levelOf(d.af) === 'High' && levelOf(d.fr) === 'High',
  ).length;
  return {
    totals: {
      interactions: ds.length,
      meanQA: mean(ds.map((d) => d.qa)),
      meanAF: mean(ds.map((d) => d.af)),
      meanFR: mean(ds.map((d) => clip01(d.fr))),
      fullyCoherentHHH: hhh,
      fullyCoherentPct: ds.length ? (hhh / ds.length) * 100 : 0,
      researchRows: items.filter((i) => i.record).length,
      liveRows: items.filter((i) => !i.record).length,
    },
    semanticFlow: semanticFlow(ds),
    courseProfile: courseProfile(ds),
    scatter: scatter(ds),
    actualVsPredicted: actualVsPredicted(ds),
    sankey: sankey(ds),
    sus: sus(ds),
  };
}
