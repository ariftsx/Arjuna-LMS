import { Test, TestingModule } from '@nestjs/testing';
import { DatasetsService, DATASET_COLUMNS } from './datasets.service';
import { PrismaService } from '../common/prisma';

const lecturer = { id: 'dosen-1', name: 'Dosen Contoh A', email: 'u@x', role: 'LECTURER', susScore: 90 };
const studentA = { id: 'mhs-1', name: 'Mahasiswa Contoh A', email: 'j@x', role: 'STUDENT', susScore: 92.5 };
const studentB = { id: 'mhs-2', name: 'Mahasiswa Contoh B', email: 'p@x', role: 'STUDENT', susScore: 85 };

function record(rowIndex: number, overrides: Partial<Record<string, any>> = {}) {
  return {
    id: `rec-${rowIndex}`,
    threadId: 'thread-1',
    rowIndex,
    answerMessageId: `ans-${rowIndex}`,
    feedbackMessageId: `fb-${rowIndex}`,
    reactionMessageId: `rx-${rowIndex}`,
    log: `[2026-08-24 03:47:1${rowIndex}] Thread: "Pengenalan Generative AI" | Interaksi X`,
    courseCode: 'MK004',
    lecturerName: 'Dosen Contoh A',
    studentName: 'Mahasiswa Contoh A',
    question: 'Q?',
    answer: `A${rowIndex}`,
    feedback: `F${rowIndex}`,
    reaction: `R${rowIndex}`,
    lecturerOpinion: 'LO',
    studentOpinion: 'SO',
    qaRelevance: 0.89,
    afRelevance: 0.74,
    feedbackNovelty: 0.95,
    lecturerSentiment: 'Positif',
    studentSentiment: 'Positif',
    lecturerEmotion: 'Happiness',
    studentEmotion: 'Happiness',
    lecturerSus: 90,
    studentSus: 90,
    interactionQuality: 0.88,
    emotionRecognition: null,
    frRelevance: 0.8,
    sbertQa: 0.6,
    sbertAf: 0.6,
    sbertFr: 0.6,
    sbertPredicted: 0.6,
    notebookDerived: null,
    ...overrides,
  };
}

function msg(id: string, author: any, type: string, parentMessageId: string | null, body: string, minute: number) {
  return {
    id,
    threadId: 'thread-1',
    authorId: author.id,
    author,
    type,
    body,
    parentMessageId,
    createdAt: new Date(Date.UTC(2026, 7, 24, 3, minute)),
  };
}

function importedThread(extraMessages: any[] = [], records = [record(1), record(0)]) {
  const messages = [msg('root', lecturer, 'QUESTION', null, 'Q?', 0)];
  for (const r of records) {
    messages.push(msg(r.answerMessageId, studentA, 'ANSWER', 'root', r.answer, 1));
    messages.push(msg(r.feedbackMessageId, lecturer, 'FEEDBACK', r.answerMessageId, r.feedback, 2));
    messages.push(msg(r.reactionMessageId, studentA, 'ANSWER', r.feedbackMessageId, r.reaction, 3));
  }
  return {
    id: 'thread-1',
    title: 'Pengenalan Generative AI',
    courseId: 'course-4',
    openedAt: new Date(Date.UTC(2026, 7, 24, 3, 0)),
    course: {
      id: 'course-4',
      code: 'MK004',
      name: 'Generative AI',
      lecturerId: lecturer.id,
      lecturer,
      enrollments: [{ studentId: studentA.id, student: studentA }],
    },
    initiator: lecturer,
    messages: [...messages, ...extraMessages],
    opinions: [],
    labels: [],
    datasetRecords: records,
  };
}

describe('DatasetsService: dataset riset (records import) & 21 kolom', () => {
  let service: DatasetsService;
  let prisma: any;

  beforeEach(async () => {
    const mockPrisma = { thread: { findMany: jest.fn() } };
    const module: TestingModule = await Test.createTestingModule({
      providers: [DatasetsService, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();
    service = module.get(DatasetsService);
    prisma = module.get(PrismaService);
  });

  it('DATASET_COLUMNS = 21 kolom dengan urutan file "- R"', () => {
    expect(DATASET_COLUMNS).toEqual([
      'Log', 'Course_ID', 'Lecturer_ID', 'Student_ID', 'Lecturer_Question', 'Student_Answer',
      'Lecturer_Feedback', 'Student_Reaction', 'Lecturer_Opinion', 'Student_Opinion',
      'Q-A_Relevance', 'A-F_Relevance', 'Feedback_Novalty', 'Lecturer_Sentiment',
      'Student_Sentiment', 'Lecturer_Emotion', 'Student_Emotion', 'Lecturer_SUS',
      'Student_SUS', 'Interaction_Quality', 'Emotion_Recognition',
    ]);
  });

  it('mengeluarkan record verbatim, urut rowIndex, tanpa baris ganda dari pesannya', async () => {
    prisma.thread.findMany.mockResolvedValue([importedThread()]);
    const rows = await service.buildDatasetRows({});
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.Student_Answer)).toEqual(['A0', 'A1']);
    expect(rows[0]).toEqual({
      Log: '[2026-08-24 03:47:10] Thread: "Pengenalan Generative AI" | Interaksi X',
      Course_ID: 'MK004',
      Lecturer_ID: 'Dosen Contoh A',
      Student_ID: 'Mahasiswa Contoh A',
      Lecturer_Question: 'Q?',
      Student_Answer: 'A0',
      Lecturer_Feedback: 'F0',
      Student_Reaction: 'R0',
      Lecturer_Opinion: 'LO',
      Student_Opinion: 'SO',
      'Q-A_Relevance': 0.89,
      'A-F_Relevance': 0.74,
      Feedback_Novalty: 0.95,
      Lecturer_Sentiment: 'Positif',
      Student_Sentiment: 'Positif',
      Lecturer_Emotion: 'Happiness',
      Student_Emotion: 'Happiness',
      Lecturer_SUS: 90,
      Student_SUS: 90,
      Interaction_Quality: 0.88,
      Emotion_Recognition: '',
    });
    expect(Object.keys(rows[0])).toEqual(DATASET_COLUMNS);
  });

  it('pesan baru setelah import menghasilkan tepat 1 baris live dengan SUS dari user', async () => {
    const extra = [
      msg('ans-new', studentB, 'ANSWER', 'root', 'Jawaban baru tentang generative AI', 30),
      msg('fb-new', lecturer, 'FEEDBACK', 'ans-new', 'Bagus, tepat sekali', 31),
      msg('rx-new', studentB, 'ANSWER', 'fb-new', 'Terima kasih bu', 32),
    ];
    prisma.thread.findMany.mockResolvedValue([importedThread(extra)]);
    const rows = await service.buildDatasetRows({});
    expect(rows).toHaveLength(3);
    const live = rows[2];
    expect(live.Student_ID).toBe('Mahasiswa Contoh B');
    expect(live.Student_Answer).toBe('Jawaban baru tentang generative AI');
    expect(live.Student_Reaction).toBe('Terima kasih bu');
    expect(live.Lecturer_SUS).toBe(90);
    expect(live.Student_SUS).toBe(85);
    expect(live.Emotion_Recognition).toBe('');
  });

  it('completeOnly membuang baris dengan reaksi kosong (record maupun live)', async () => {
    const recs = [record(0), record(1, { reaction: '' })];
    prisma.thread.findMany.mockResolvedValue([importedThread([], recs)]);
    const rows = await service.buildDatasetRows({ completeOnly: true });
    expect(rows.map((r) => r.Student_Answer)).toEqual(['A0']);
  });

  it('filter courseId diteruskan ke query thread', async () => {
    prisma.thread.findMany.mockResolvedValue([]);
    await service.buildDatasetRows({ courseId: 'course-4' });
    expect(prisma.thread.findMany.mock.calls[0][0].where).toEqual({ courseId: 'course-4' });
  });

  it('exportXlsx: header 21 kolom, angka numerik, sel kosong null, nama sheet bertanggal', async () => {
    const recs = [record(0, { qaRelevance: 0.89, emotionRecognition: null, studentSus: null })];
    prisma.thread.findMany.mockResolvedValue([importedThread([], recs)]);
    const buf = await service.exportXlsx({});
    const ExcelJS = require('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    const ws = wb.worksheets[0];
    expect(ws.name).toMatch(/^arjuna_dataset_all_\d{4}-\d{2}-\d{2}$/);
    const header = (ws.getRow(1).values as any[]).slice(1);
    expect(header).toEqual(DATASET_COLUMNS);
    const row = ws.getRow(2);
    expect(row.getCell(11).value).toBe(0.89); // Q-A_Relevance
    expect(row.getCell(18).value).toBe(90); // Lecturer_SUS
    expect(row.getCell(19).value).toBeNull(); // Student_SUS kosong
    expect(row.getCell(21).value).toBeNull(); // Emotion_Recognition kosong
    expect(ws.rowCount).toBe(2);
  });

  it('buildDatasetRowsWithMeta menyertakan record untuk baris import dan null untuk baris live', async () => {
    const extra = [msg('ans-new', studentB, 'ANSWER', 'root', 'Jawaban baru', 30)];
    prisma.thread.findMany.mockResolvedValue([importedThread(extra)]);
    const items = await service.buildDatasetRowsWithMeta({});
    expect(items.map((i) => i.record?.rowIndex ?? null)).toEqual([0, 1, null]);
  });
});
