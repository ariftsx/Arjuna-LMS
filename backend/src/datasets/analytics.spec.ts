import { readFileSync } from 'fs';
import { join } from 'path';
import { computeAnalytics, AnalyticsItem, frHeuristic } from './analytics';
import { DATASET_COLUMNS, DatasetRow } from './datasets.service';

/**
 * Fixture dibuat oleh tools/dataset-import/enrich.py dari notebook ARJUNA_Net-R.ipynb,
 * lalu dipseudonimkan (nama → L001/S001, teks interaksi dikosongkan) — jangan commit data asli:
 *  - enriched.json : 700 baris dataset riset + nilai turunan notebook
 *  - golden.json   : angka & tabel yang dihasilkan sel notebook asli
 */
const FIX = join(__dirname, '__fixtures__');
const enriched: any[] = JSON.parse(readFileSync(join(FIX, 'enriched.json'), 'utf-8'));
const golden: any = JSON.parse(readFileSync(join(FIX, 'golden.json'), 'utf-8'));

const items: AnalyticsItem[] = enriched.map((r) => {
  const row = {} as DatasetRow;
  for (const c of DATASET_COLUMNS) (row as any)[c] = r[c] ?? '';
  return {
    row,
    record: {
      rowIndex: r.rowIndex,
      frRelevance: r.frRelevance,
      sbertQa: r.sbertQa,
      sbertAf: r.sbertAf,
      sbertFr: r.sbertFr,
      sbertPredicted: r.sbertPredicted,
      notebookDerived: r.notebookDerived,
    },
  };
});

const courseCode = (label: string) => (label.match(/MK\d{3}/) || [label])[0];

describe('computeAnalytics = output notebook ARJUNA-Net', () => {
  const a = computeAnalytics(items);

  it('totals (sel [20]): mean Q-A 0.8691, A-F 0.8219, F-R 0.8373, H→H→H 620 (88.57%)', () => {
    expect(a.totals.interactions).toBe(700);
    expect(a.totals.meanQA).toBeCloseTo(0.8691, 4);
    expect(a.totals.meanAF).toBeCloseTo(0.8219, 4);
    expect(a.totals.meanFR).toBeCloseTo(0.8373, 4);
    expect(a.totals.fullyCoherentHHH).toBe(620);
    expect(a.totals.fullyCoherentPct).toBeCloseTo(88.57, 2);
    expect(a.totals.meanFR).toBeCloseTo(golden.totals.meanFR, 6);
  });

  it('pola kontinuitas teratas sama dengan notebook', () => {
    expect(a.semanticFlow.topPatterns.slice(0, 5).map((p) => [p.pattern, p.count])).toEqual([
      ['High → High → High', 620],
      ['High → Moderate → High', 28],
      ['High → High → Moderate', 16],
      ['Low → Low → High', 13],
      expect.arrayContaining([7]),
    ]);
  });

  it('tabel utama (sel [24]) identik', () => {
    const g = golden.c24_main as any[];
    expect(a.courseProfile).toHaveLength(g.length);
    g.forEach((row, i) => {
      const p = a.courseProfile[i];
      expect([p.courseCode, p.role]).toEqual([courseCode(row['Course Name']), row.Users === 'Lecturers' ? 'Lecturer' : 'Student']);
      expect(p.semantic).toEqual({ High: row.High, Moderate: row.Moderate, Low: row.Low });
      expect(p.sentiment).toEqual({ Positive: row['Pos (+ve)'], Negative: row['Neg (-ve)'] });
      expect(p.emotion).toEqual({
        Happiness: row.Happiness,
        Anger: row.Anger,
        Fear: row.Fear,
        Disgust: row.Disgust,
        Sadness: row.Sadness,
      });
    });
  });

  it('titik scatter (sel [23] visual_df) identik', () => {
    const g = (golden.c23_visual as any[]).filter((r) => r.Positive_Count + r.Negative_Count > 0);
    const key = (c: string, role: string, lvl: string) => `${c}|${role}|${lvl}`;
    const mine = new Map(a.scatter.map((p) => [key(p.courseCode, p.role, p.semanticLevel), p]));
    expect(a.scatter).toHaveLength(g.length);
    for (const r of g) {
      const p = mine.get(key(courseCode(r.Course), r.Role, r.Semantic_Level))!;
      expect(p).toBeDefined();
      expect([p.posCount, p.negCount, p.happinessCount, p.negEmotionCount]).toEqual([
        r.Positive_Count,
        r.Negative_Count,
        r.Happiness_Count,
        r.Negative_Emotion_Count,
      ]);
    }
  });

  it('actual vs predicted (sel [26]): mean 0.6109/0.603/0.6282, kelas 32/378/290', () => {
    const v = a.actualVsPredicted;
    expect(v.meanQA).toBeCloseTo(0.6109, 4);
    expect(v.meanAF).toBeCloseTo(0.603, 4);
    expect(v.meanFR).toBeCloseTo(0.6282, 4);
    expect(v.meanPredicted).toBeCloseTo(golden.c26.meanPredicted, 6);
    expect(v.classCounts).toEqual({ High: 32, Moderate: 378, Low: 290 });
  });

  it('Sankey kepuasan (sel [34]): positif 672, negatif 28, edges identik', () => {
    expect(a.sankey.indication).toEqual({ positive: 672, negative: 28 });
    const mine = a.sankey.links
      .map((l) => `${a.sankey.nodes[l.source].name}>${a.sankey.nodes[l.target].name}=${l.value}`)
      .sort();
    const theirs = (golden.c34.edges as any[]).map((e) => `${e.from}>${e.to}=${e.value}`).sort();
    expect(mine).toEqual(theirs);
  });

  it('SUS: rata-rata per pengguna unik', () => {
    expect(a.sus.lecturerN).toBe(10);
    expect(a.sus.studentN).toBe(37);
  });
});

describe('computeAnalytics: data live / kosong', () => {
  it('input kosong tidak crash', () => {
    const a = computeAnalytics([]);
    expect(a.totals.interactions).toBe(0);
    expect(a.totals.meanQA).toBe(0);
    expect(a.sus.lecturerMean).toBeNull();
    expect(a.sankey.links).toEqual([]);
  });

  it('baris live tanpa record memakai heuristik F-R', () => {
    const row = {} as DatasetRow;
    for (const c of DATASET_COLUMNS) (row as any)[c] = '';
    Object.assign(row, {
      Course_ID: 'MK001',
      'Q-A_Relevance': 0.9,
      'A-F_Relevance': 0.8,
      Lecturer_Feedback: 'Bagus sekali penjelasan konsep usability',
      Student_Reaction: 'Terima kasih, konsep usability jadi jelas',
      Lecturer_Sentiment: 'Positif',
      Student_Sentiment: 'Positif',
      Lecturer_Emotion: 'Happiness',
      Student_Emotion: 'Happiness',
    });
    const a = computeAnalytics([{ row, record: null }]);
    expect(a.totals.liveRows).toBe(1);
    expect(a.totals.meanFR).toBe(frHeuristic(row.Lecturer_Feedback, row.Student_Reaction));
    expect(a.sankey.indication.positive).toBe(1);
  });
});
