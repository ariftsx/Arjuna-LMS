/**
 * Import satu kali dataset riset ARJUNA ke database (desain 2026-12-05).
 *
 *   node dist/scripts/import-dataset.js <enriched.json> [--dry-run]
 *
 * Dalam SATU transaksi:
 *  1. hapus data forum lama (dataset_records, dataset_labels, opinions, thread_messages, threads);
 *     users, courses, modules, enrollments lama & audit_logs tidak disentuh;
 *  2. upsert enrollments & set users.sus_score;
 *  3. bangun ulang thread/pesan/opini dari baris dataset;
 *  4. simpan setiap baris verbatim ke dataset_records (+ nilai turunan notebook);
 *  5. verifikasi: buildDatasetRows() untuk record harus identik dengan input, jika tidak rollback.
 * --dry-run menjalankan semuanya lalu rollback.
 */
import { readFileSync } from 'fs';
import { MessageType, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { DatasetsService, DATASET_COLUMNS, DatasetRow } from '../datasets/datasets.service';
import { planImport, EnrichedRow } from './import-plan';

class DryRunRollback extends Error {}

const escapeHtml = (s: string) =>
  (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const key = (s: string) => (s ?? '').trim().toLowerCase();
const cell = (v: unknown) => (v === null || v === undefined ? '' : v);

export async function importDataset(prisma: PrismaService, rows: EnrichedRow[], dryRun: boolean) {
  const plan = planImport(rows);
  const byIndex = new Map(rows.map((r) => [r.rowIndex, r]));
  const batch = `import-${new Date().toISOString()}`;
  const stats: Record<string, number> = {};

  try {
    await prisma.$transaction(
      async (tx) => {
        const users = await tx.user.findMany({ select: { id: true, name: true, role: true } });
        const userByName = new Map(users.map((u) => [key(u.name), u]));
        const courses = await tx.course.findMany({ select: { id: true, code: true, lecturerId: true } });
        const courseByCode = new Map(courses.map((c) => [c.code, c]));

        const missing = new Set<string>();
        for (const r of rows) {
          if (!courseByCode.has(r.Course_ID)) missing.add(`course ${r.Course_ID}`);
          if (!userByName.has(key(r.Lecturer_ID))) missing.add(`dosen ${r.Lecturer_ID}`);
          if (!userByName.has(key(r.Student_ID))) missing.add(`mahasiswa ${r.Student_ID}`);
        }
        if (missing.size) throw new Error(`Tidak ditemukan di DB: ${[...missing].join(', ')}`);
        const userId = (name: string) => userByName.get(key(name))!.id;

        // 1. hapus data forum lama
        stats.deletedRecords = (await tx.datasetRecord.deleteMany({})).count;
        stats.deletedLabels = (await tx.datasetLabel.deleteMany({})).count;
        stats.deletedOpinions = (await tx.opinion.deleteMany({})).count;
        await tx.threadMessage.updateMany({ data: { parentMessageId: null } });
        stats.deletedMessages = (await tx.threadMessage.deleteMany({})).count;
        stats.deletedThreads = (await tx.thread.deleteMany({})).count;

        // 2. enrollments & SUS
        const pairs = new Map<string, { courseId: string; studentId: string }>();
        for (const r of rows) {
          const courseId = courseByCode.get(r.Course_ID)!.id;
          const studentId = userId(r.Student_ID);
          pairs.set(`${courseId}|${studentId}`, { courseId, studentId });
        }
        stats.enrollmentsAdded = (
          await tx.enrollment.createMany({ data: [...pairs.values()], skipDuplicates: true })
        ).count;
        const sus = new Map<string, number>();
        for (const r of rows) {
          if (typeof r.Lecturer_SUS === 'number') sus.set(userId(r.Lecturer_ID), r.Lecturer_SUS);
          if (typeof r.Student_SUS === 'number') sus.set(userId(r.Student_ID), r.Student_SUS);
        }
        for (const [id, score] of sus) await tx.user.update({ where: { id }, data: { susScore: score } });
        stats.susUsers = sus.size;

        // 3. thread, pesan, opini
        const msgIds = new Map<number, { answer: string; feedback: string; reaction: string }>();
        const records: Prisma.DatasetRecordCreateManyInput[] = [];
        let messages = 0;
        let opinions = 0;

        for (const t of plan.threads) {
          const course = courseByCode.get(t.courseCode)!;
          const lecturerId = userId(t.lecturerName);
          const thread = await tx.thread.create({
            data: {
              courseId: course.id,
              initiatorRole: Role.LECTURER,
              initiatorId: lecturerId,
              title: t.title,
              openedAt: t.openedAt,
            },
          });
          await tx.threadMessage.create({
            data: {
              threadId: thread.id,
              authorId: lecturerId,
              type: MessageType.QUESTION,
              body: escapeHtml(t.question),
              createdAt: t.openedAt,
            },
          });
          messages++;
          const opinionDone = new Set<string>();

          for (const pr of t.records) {
            const r = byIndex.get(pr.rowIndex)!;
            const studentId = userId(r.Student_ID);

            let answerId: string;
            if (pr.answerRef === 'new') {
              answerId = (
                await tx.threadMessage.create({
                  data: {
                    threadId: thread.id,
                    authorId: studentId,
                    type: MessageType.ANSWER,
                    body: escapeHtml(r.Student_Answer),
                    createdAt: pr.answerAt,
                  },
                })
              ).id;
              messages++;
            } else {
              const prev = msgIds.get(pr.answerRef.reuseRowIndex)!;
              answerId = pr.answerRef.kind === 'reaction' ? prev.reaction : prev.answer;
            }
            const feedbackId = (
              await tx.threadMessage.create({
                data: {
                  threadId: thread.id,
                  authorId: lecturerId,
                  type: MessageType.FEEDBACK,
                  body: escapeHtml(r.Lecturer_Feedback),
                  parentMessageId: answerId,
                  createdAt: pr.feedbackAt,
                },
              })
            ).id;
            const reactionId = (
              await tx.threadMessage.create({
                data: {
                  threadId: thread.id,
                  authorId: studentId,
                  type: MessageType.REACTION,
                  body: escapeHtml(r.Student_Reaction),
                  parentMessageId: feedbackId,
                  createdAt: pr.reactionAt,
                },
              })
            ).id;
            messages += 2;
            msgIds.set(pr.rowIndex, { answer: answerId, feedback: feedbackId, reaction: reactionId });

            if (!opinionDone.has(studentId)) {
              opinionDone.add(studentId);
              await tx.opinion.createMany({
                data: [
                  {
                    threadId: thread.id,
                    authorId: lecturerId,
                    authorRole: Role.LECTURER,
                    targetStudentId: studentId,
                    opinionText: r.Lecturer_Opinion,
                    sentiment: r.Lecturer_Sentiment,
                    emotion: r.Lecturer_Emotion,
                    createdAt: pr.reactionAt,
                  },
                  {
                    threadId: thread.id,
                    authorId: studentId,
                    authorRole: Role.STUDENT,
                    opinionText: r.Student_Opinion,
                    sentiment: r.Student_Sentiment,
                    emotion: r.Student_Emotion,
                    createdAt: pr.reactionAt,
                  },
                ],
              });
              opinions += 2;
            }

            records.push({
              threadId: thread.id,
              rowIndex: r.rowIndex,
              answerMessageId: answerId,
              feedbackMessageId: feedbackId,
              reactionMessageId: reactionId,
              log: r.Log,
              courseCode: r.Course_ID,
              lecturerName: r.Lecturer_ID,
              studentName: r.Student_ID,
              question: r.Lecturer_Question,
              answer: r.Student_Answer,
              feedback: r.Lecturer_Feedback,
              reaction: r.Student_Reaction,
              lecturerOpinion: r.Lecturer_Opinion,
              studentOpinion: r.Student_Opinion,
              qaRelevance: r['Q-A_Relevance'],
              afRelevance: r['A-F_Relevance'],
              feedbackNovelty: r.Feedback_Novalty,
              lecturerSentiment: r.Lecturer_Sentiment,
              studentSentiment: r.Student_Sentiment,
              lecturerEmotion: r.Lecturer_Emotion,
              studentEmotion: r.Student_Emotion,
              lecturerSus: r.Lecturer_SUS,
              studentSus: r.Student_SUS,
              interactionQuality: r.Interaction_Quality,
              emotionRecognition: r.Emotion_Recognition,
              frRelevance: r.frRelevance ?? null,
              sbertQa: r.sbertQa ?? null,
              sbertAf: r.sbertAf ?? null,
              sbertFr: r.sbertFr ?? null,
              sbertPredicted: r.sbertPredicted ?? null,
              notebookDerived: (r.notebookDerived ?? undefined) as Prisma.InputJsonValue | undefined,
              importBatch: batch,
            });
          }
        }
        stats.threads = plan.threads.length;
        stats.messages = messages;
        stats.opinions = opinions;
        stats.records = (await tx.datasetRecord.createMany({ data: records })).count;

        // 5. verifikasi export identik
        const service = new DatasetsService(tx as unknown as PrismaService);
        const items = await service.buildDatasetRowsWithMeta({});
        const exported = items.filter((i) => i.record).map((i) => i.row);
        if (exported.length !== rows.length) {
          throw new Error(`Verifikasi gagal: ${exported.length} baris record, harusnya ${rows.length}`);
        }
        const sorted = [...rows].sort((a, b) => a.rowIndex - b.rowIndex);
        let diffs = 0;
        exported.forEach((row: DatasetRow, i) => {
          for (const c of DATASET_COLUMNS) {
            if (String(cell(row[c])) !== String(cell((sorted[i] as any)[c]))) {
              if (diffs < 10) console.error(`  selisih rowIndex ${sorted[i].rowIndex} kolom ${c}`);
              diffs++;
            }
          }
        });
        if (diffs) throw new Error(`Verifikasi gagal: ${diffs} sel berbeda`);
        stats.verifiedRows = exported.length;
        stats.liveRowsAfterImport = items.length - exported.length;

        if (dryRun) throw new DryRunRollback();
      },
      { timeout: 15 * 60_000, maxWait: 60_000 },
    );
  } catch (e) {
    if (!(e instanceof DryRunRollback)) throw e;
  }
  return stats;
}

async function main() {
  const file = process.argv[2];
  const dryRun = process.argv.includes('--dry-run');
  if (!file) {
    console.error('Pemakaian: node dist/scripts/import-dataset.js <enriched.json> [--dry-run]');
    process.exit(2);
  }
  const rows: EnrichedRow[] = JSON.parse(readFileSync(file, 'utf-8'));
  const prisma = new PrismaService();
  await prisma.$connect();
  try {
    const stats = await importDataset(prisma, rows, dryRun);
    console.log(dryRun ? 'DRY-RUN (di-rollback):' : 'IMPORT SELESAI:', JSON.stringify(stats, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((e) => {
    console.error('IMPORT GAGAL (rollback):', e.message);
    process.exit(1);
  });
}
