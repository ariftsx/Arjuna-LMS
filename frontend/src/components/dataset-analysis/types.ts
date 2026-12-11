// Salinan bentuk respons GET /admin/dataset/analytics (backend/src/datasets/analytics.ts).

export type Level = "High" | "Moderate" | "Low";
export type Role = "Lecturer" | "Student";
export type Emotion = "Happiness" | "Anger" | "Fear" | "Disgust" | "Sadness";

export const LEVELS: Level[] = ["High", "Moderate", "Low"];
export const EMOTIONS: Emotion[] = ["Happiness", "Anger", "Fear", "Disgust", "Sadness"];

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
    levels: Record<"qa" | "af" | "fr", Record<Level, number>>;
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

/**
 * Palet grafik (dataviz reference palette, slot 1-2 tervalidasi CVD).
 * Peran = kategorikal; level semantik = ramp biru berurutan (High paling gelap).
 */
export const VIZ = {
  lecturer: "#257de0",
  student: "#f47230",
  level: { High: "#1757ac", Moderate: "#519ced", Low: "#b6d5f8" } as Record<Level, string>,
  positive: "#1757ac",
  negative: "#f47230",
  grid: "rgba(148,163,184,0.25)",
  axis: "#94a3b8",
};

export const ROLE_LABEL: Record<Role, string> = { Lecturer: "Dosen", Student: "Mahasiswa" };
export const LEVEL_LABEL: Record<Level, string> = { High: "High (≥0,75)", Moderate: "Moderate (0,60–0,75)", Low: "Low (<0,60)" };

export const fmt = (x: number, d = 4) => x.toLocaleString("id-ID", { minimumFractionDigits: d, maximumFractionDigits: d });

// Salinan bentuk respons GET /analytics/network (backend/src/datasets/network.ts).
export type Perspective = "student" | "lecturer";
export type Sentiment = "Positive" | "Negative";
export type SusBucket = "high" | "low" | "none";
export type EmotionCounts = Record<Emotion, number>;

export interface NetworkSusGroup {
  bucket: SusBucket;
  count: number;
  meanSus: number | null;
  emotions: EmotionCounts;
}
export interface NetworkCourse {
  courseCode: string;
  courseName: string;
  count: number;
  meanSus: number | null;
  emotions: EmotionCounts;
  sus: NetworkSusGroup[];
}
export interface NetworkSentiment {
  sentiment: Sentiment;
  count: number;
  meanSus: number | null;
  emotions: EmotionCounts;
  courses: NetworkCourse[];
}
export interface DatasetNetwork {
  perspective: Perspective;
  susThreshold: number;
  total: number;
  unlabeled: number;
  imagesAvailable: boolean;
  emotionImages: Record<Emotion, string | null>;
  sentiments: NetworkSentiment[];
}
