import { planImport, EnrichedRow } from './import-plan';

function row(i: number, o: Partial<EnrichedRow>): EnrichedRow {
  return {
    rowIndex: i,
    Log: `[2026-08-24 03:0${i}:00] Thread: "Topik A" | Interaksi S - L`,
    Course_ID: 'MK004',
    Lecturer_ID: 'Dosen Contoh A',
    Student_ID: 'Mahasiswa A',
    Lecturer_Question: 'Q1',
    Student_Answer: `A${i}`,
    Lecturer_Feedback: `F${i}`,
    Student_Reaction: `R${i}`,
    Lecturer_Opinion: 'LO',
    Student_Opinion: 'SO',
    'Q-A_Relevance': 0.9,
    'A-F_Relevance': 0.8,
    Feedback_Novalty: 0.9,
    Lecturer_Sentiment: 'Positif',
    Student_Sentiment: 'Positif',
    Lecturer_Emotion: 'Happiness',
    Student_Emotion: 'Happiness',
    Lecturer_SUS: 90,
    Student_SUS: 92.5,
    Interaction_Quality: 0.88,
    Emotion_Recognition: null,
    ...o,
  } as EnrichedRow;
}

describe('planImport', () => {
  it('mengelompokkan thread per (Course_ID, judul Log, pertanyaan)', () => {
    const plan = planImport([
      row(0, {}),
      row(1, { Lecturer_Question: 'Q2' }),
      row(2, { Log: '[2026-08-24 03:02:00] Thread: "Topik B" | x' }),
      row(3, { Course_ID: 'MK001' }),
      row(4, { Student_ID: 'Putri' }),
    ]);
    expect(plan.threads.map((t) => [t.courseCode, t.title, t.question])).toEqual([
      ['MK004', 'Topik A', 'Q1'],
      ['MK004', 'Topik A', 'Q2'],
      ['MK004', 'Topik B', 'Q1'],
      ['MK001', 'Topik A', 'Q1'],
    ]);
    expect(plan.threads[0].records.map((r) => r.rowIndex)).toEqual([0, 4]);
  });

  it('baris lanjutan memakai ulang pesan reaksi sebelumnya sebagai jawaban', () => {
    const plan = planImport([
      row(0, { Log: '[2026-08-24 03:05:00] Thread: "Topik A" | x' }),
      row(1, { Log: '[2026-08-24 05:39:14] Thread: "Topik A" | x', Student_Answer: 'R0' }),
    ]);
    const [r0, r1] = plan.threads[0].records;
    expect(r0.answerRef).toBe('new');
    expect(r1.answerRef).toEqual({ reuseRowIndex: 0, kind: 'reaction' });
  });

  it('jawaban identik memakai ulang pesan jawaban', () => {
    const plan = planImport([row(0, {}), row(1, { Student_Answer: 'A0' })]);
    expect(plan.threads[0].records[1].answerRef).toEqual({ reuseRowIndex: 0, kind: 'answer' });
  });

  it('timestamp: reaksi = Log (UTC), feedback -2 menit, jawaban -4 menit; openedAt = paling awal -1 menit', () => {
    const plan = planImport([
      row(0, { Log: '[2026-08-24 05:39:14] Thread: "Topik A" | x' }),
      row(1, { Log: '[2026-08-24 03:47:17] Thread: "Topik A" | x' }),
    ]);
    const t = plan.threads[0];
    // diproses urut waktu dalam grup
    expect(t.records.map((r) => r.rowIndex)).toEqual([1, 0]);
    const r = t.records[0];
    expect(r.reactionAt.toISOString()).toBe('2026-08-24T03:47:17.000Z');
    expect(r.feedbackAt.toISOString()).toBe('2026-08-24T03:45:17.000Z');
    expect(r.answerAt.toISOString()).toBe('2026-08-24T03:43:17.000Z');
    expect(t.openedAt.toISOString()).toBe('2026-08-24T03:42:17.000Z');
  });

  it('menolak Log tanpa timestamp/judul yang bisa dibaca', () => {
    expect(() => planImport([row(0, { Log: 'rusak' })])).toThrow(/rowIndex 0/);
  });
});
