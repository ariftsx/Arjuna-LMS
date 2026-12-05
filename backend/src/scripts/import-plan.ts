/**
 * Perencanaan import dataset riset ARJUNA (fungsi murni, tanpa DB).
 * Mengubah baris Excel (yang sudah diperkaya nilai notebook) menjadi rencana thread & giliran.
 */

export interface EnrichedRow {
  rowIndex: number;
  Log: string;
  Course_ID: string;
  Lecturer_ID: string;
  Student_ID: string;
  Lecturer_Question: string;
  Student_Answer: string;
  Lecturer_Feedback: string;
  Student_Reaction: string;
  Lecturer_Opinion: string;
  Student_Opinion: string;
  'Q-A_Relevance': number | null;
  'A-F_Relevance': number | null;
  Feedback_Novalty: number | null;
  Lecturer_Sentiment: string;
  Student_Sentiment: string;
  Lecturer_Emotion: string;
  Student_Emotion: string;
  Lecturer_SUS: number | null;
  Student_SUS: number | null;
  Interaction_Quality: number | null;
  Emotion_Recognition: string | null;
  // nilai turunan notebook (lihat tools/dataset-import/enrich.py)
  frRelevance?: number | null;
  sbertQa?: number | null;
  sbertAf?: number | null;
  sbertFr?: number | null;
  sbertPredicted?: number | null;
  notebookDerived?: Record<string, unknown> | null;
}

export type AnswerRef = 'new' | { reuseRowIndex: number; kind: 'answer' | 'reaction' };

export interface PlannedRecord {
  rowIndex: number;
  studentName: string;
  answerRef: AnswerRef;
  answerAt: Date;
  feedbackAt: Date;
  reactionAt: Date;
}

export interface PlannedThread {
  courseCode: string;
  title: string;
  question: string;
  lecturerName: string;
  openedAt: Date;
  records: PlannedRecord[];
}

export interface ImportPlan {
  threads: PlannedThread[];
}

const LOG_RE = /^\[(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})\] Thread: "([^"]*)"/;
const MINUTE = 60_000;

export function parseLog(log: string): { at: Date; title: string } | null {
  const m = LOG_RE.exec((log || '').trim());
  if (!m) return null;
  return { at: new Date(`${m[1]}T${m[2]}.000Z`), title: m[3] };
}

const norm = (s: string) => (s ?? '').replace(/\s+/g, ' ').trim();

export function planImport(rows: EnrichedRow[]): ImportPlan {
  const threads = new Map<string, PlannedThread & { _rows: { row: EnrichedRow; at: Date }[] }>();

  for (const row of rows) {
    const parsed = parseLog(row.Log);
    if (!parsed) throw new Error(`Log tidak bisa dibaca pada rowIndex ${row.rowIndex}: ${row.Log}`);
    const key = JSON.stringify([row.Course_ID, parsed.title, norm(row.Lecturer_Question)]);
    let t = threads.get(key);
    if (!t) {
      t = {
        courseCode: row.Course_ID,
        title: parsed.title,
        question: row.Lecturer_Question,
        lecturerName: row.Lecturer_ID,
        openedAt: parsed.at,
        records: [],
        _rows: [],
      };
      threads.set(key, t);
    }
    t._rows.push({ row, at: parsed.at });
  }

  const result: PlannedThread[] = [];
  for (const t of threads.values()) {
    t._rows.sort((a, b) => a.at.getTime() - b.at.getTime() || a.row.rowIndex - b.row.rowIndex);
    // per mahasiswa: teks -> rowIndex pesan yang bisa dipakai ulang
    const reactions = new Map<string, number>();
    const answers = new Map<string, number>();
    let earliest = Infinity;

    for (const { row, at } of t._rows) {
      const student = row.Student_ID;
      const answerKey = `${student}\u0000${norm(row.Student_Answer)}`;
      let answerRef: AnswerRef = 'new';
      if (reactions.has(answerKey)) {
        answerRef = { reuseRowIndex: reactions.get(answerKey)!, kind: 'reaction' };
      } else if (answers.has(answerKey)) {
        answerRef = { reuseRowIndex: answers.get(answerKey)!, kind: 'answer' };
      } else {
        answers.set(answerKey, row.rowIndex);
      }
      reactions.set(`${student}\u0000${norm(row.Student_Reaction)}`, row.rowIndex);

      const answerAt = new Date(at.getTime() - 4 * MINUTE);
      earliest = Math.min(earliest, answerAt.getTime());
      t.records.push({
        rowIndex: row.rowIndex,
        studentName: student,
        answerRef,
        answerAt,
        feedbackAt: new Date(at.getTime() - 2 * MINUTE),
        reactionAt: at,
      });
    }

    const { _rows, ...thread } = t;
    void _rows;
    thread.openedAt = new Date(earliest - MINUTE);
    result.push(thread);
  }
  return { threads: result };
}
