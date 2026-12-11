/**
 * Data tab Analisis > "Network Graph" (mengikuti diagram jaringan proyek DAMAR).
 *
 * Hierarki: Sentimen -> Mata Kuliah -> kelompok SUS (>= 70 / < 70) -> distribusi 5 emosi.
 * Setiap label emosi diwakili satu gambar dari dataset gambar berlabel emosi yang sama;
 * gambar tidak terhubung ke orang di baris dataset.
 */
import { COURSE_NAMES, EMOTIONS, normSentiment, type Emotion } from './analytics';
import type { DatasetRow } from './datasets.service';

export type Perspective = 'student' | 'lecturer';
export type Sentiment = 'Positive' | 'Negative';
export type SusBucket = 'high' | 'low' | 'none';

/** Batas kelompok SUS: >= 70 masuk "high", < 70 masuk "low". */
export const SUS_THRESHOLD = 70;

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
  /** Baris yang dilewati karena sentimen/emosi/mata kuliah kosong atau tidak dikenal. */
  unlabeled: number;
  imagesAvailable: boolean;
  /** Satu gambar wakil per label emosi (null bila folder emosi kosong). */
  emotionImages: Record<Emotion, string | null>;
  sentiments: NetworkSentiment[];
}

export interface NetworkItem {
  row: DatasetRow;
}

/** Memilih gambar untuk emosi + kunci; null bila tidak ada gambar. */
export type ImagePicker = (emotion: Emotion, key: string) => string | null;

const normEmotion = (v: string): Emotion | null => {
  const s = (v || '').trim().toLowerCase();
  return EMOTIONS.find((e) => e.toLowerCase() === s) ?? null;
};

const round2 = (x: number) => Math.round(x * 100) / 100;
const zeroCounts = (): EmotionCounts =>
  Object.fromEntries(EMOTIONS.map((e) => [e, 0])) as EmotionCounts;

/** Akumulator jumlah, rata-rata SUS, dan distribusi emosi. */
class Acc {
  count = 0;
  private susSum = 0;
  private susN = 0;
  readonly emotions = zeroCounts();
  add(emotion: Emotion, sus: number | null) {
    this.count++;
    this.emotions[emotion]++;
    if (sus !== null) {
      this.susSum += sus;
      this.susN++;
    }
  }
  get meanSus(): number | null {
    return this.susN ? round2(this.susSum / this.susN) : null;
  }
}

const SENTIMENT_ORDER: Sentiment[] = ['Positive', 'Negative'];
const BUCKET_ORDER: SusBucket[] = ['high', 'low', 'none'];

export function computeNetwork(
  items: NetworkItem[],
  perspective: Perspective,
  pick: ImagePicker,
  imagesAvailable: boolean,
): DatasetNetwork {
  const sentAcc = new Map<Sentiment, Acc>();
  const courseAcc = new Map<string, Acc>(); // `${sentiment}|${course}`
  const bucketAcc = new Map<string, Acc>(); // `${sentiment}|${course}|${bucket}`
  let unlabeled = 0;

  const get = <K>(m: Map<K, Acc>, k: K) => {
    let a = m.get(k);
    if (!a) m.set(k, (a = new Acc()));
    return a;
  };

  for (const { row } of items) {
    const sentiment = normSentiment(perspective === 'student' ? row.Student_Sentiment : row.Lecturer_Sentiment);
    const emotion = normEmotion(perspective === 'student' ? row.Student_Emotion : row.Lecturer_Emotion);
    if (!sentiment || !emotion || !row.Course_ID) {
      unlabeled++;
      continue;
    }
    const raw = perspective === 'student' ? row.Student_SUS : row.Lecturer_SUS;
    const sus = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    const bucket: SusBucket = sus === null ? 'none' : sus >= SUS_THRESHOLD ? 'high' : 'low';

    get(sentAcc, sentiment).add(emotion, sus);
    get(courseAcc, `${sentiment}|${row.Course_ID}`).add(emotion, sus);
    get(bucketAcc, `${sentiment}|${row.Course_ID}|${bucket}`).add(emotion, sus);
  }

  const sentiments: NetworkSentiment[] = SENTIMENT_ORDER.filter((s) => sentAcc.has(s)).map((s) => {
    const codes = [...courseAcc.keys()]
      .filter((k) => k.startsWith(`${s}|`))
      .map((k) => k.slice(s.length + 1))
      .sort();
    const courses: NetworkCourse[] = codes.map((code) => {
      const c = courseAcc.get(`${s}|${code}`)!;
      return {
        courseCode: code,
        courseName: COURSE_NAMES[code] ?? code,
        count: c.count,
        meanSus: c.meanSus,
        emotions: c.emotions,
        // >= 70 dan < 70 selalu ada (boleh 0) agar struktur graf konsisten; "none" hanya bila ada.
        sus: BUCKET_ORDER.filter((b) => b !== 'none' || bucketAcc.has(`${s}|${code}|${b}`)).map((b) => {
          const a = bucketAcc.get(`${s}|${code}|${b}`) ?? new Acc();
          return { bucket: b, count: a.count, meanSus: a.meanSus, emotions: a.emotions };
        }),
      };
    });
    const a = sentAcc.get(s)!;
    return { sentiment: s, count: a.count, meanSus: a.meanSus, emotions: a.emotions, courses };
  });

  return {
    perspective,
    susThreshold: SUS_THRESHOLD,
    total: sentiments.reduce((n, s) => n + s.count, 0),
    unlabeled,
    imagesAvailable,
    emotionImages: Object.fromEntries(EMOTIONS.map((e) => [e, pick(e, 'representative')])) as Record<
      Emotion,
      string | null
    >,
    sentiments,
  };
}
