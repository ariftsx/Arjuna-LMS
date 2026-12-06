import { Role } from '@prisma/client';
import { DatasetsService } from './datasets.service';

/** getAnalyticsForUser: admin melihat semua, dosen/mahasiswa hanya mata kuliahnya sendiri. */
describe('DatasetsService.getAnalyticsForUser (cakupan per peran)', () => {
  function setup() {
    const prisma = {
      thread: { findMany: jest.fn().mockResolvedValue([]) },
      course: { findMany: jest.fn().mockResolvedValue([{ id: 'c-taught-1' }, { id: 'c-taught-2' }]) },
      enrollment: { findMany: jest.fn().mockResolvedValue([{ courseId: 'c-enrolled' }]) },
    };
    return { prisma, service: new DatasetsService(prisma as any) };
  }
  const whereOf = (prisma: any) => prisma.thread.findMany.mock.calls[0][0].where;

  it('ADMIN: tanpa batasan mata kuliah dan tanpa query course/enrollment', async () => {
    const { prisma, service } = setup();
    await service.getAnalyticsForUser({ id: 'admin', role: Role.ADMIN }, {});
    expect(whereOf(prisma)).toEqual({});
    expect(prisma.course.findMany).not.toHaveBeenCalled();
    expect(prisma.enrollment.findMany).not.toHaveBeenCalled();
  });

  it('ADMIN: filter courseId diteruskan apa adanya', async () => {
    const { prisma, service } = setup();
    await service.getAnalyticsForUser({ id: 'admin', role: Role.ADMIN }, { courseId: 'any' });
    expect(whereOf(prisma)).toEqual({ courseId: 'any' });
  });

  it('LECTURER: hanya mata kuliah yang diampu', async () => {
    const { prisma, service } = setup();
    await service.getAnalyticsForUser({ id: 'dosen-1', role: Role.LECTURER }, {});
    expect(prisma.course.findMany).toHaveBeenCalledWith({ where: { lecturerId: 'dosen-1' }, select: { id: true } });
    expect(whereOf(prisma)).toEqual({ courseId: { in: ['c-taught-1', 'c-taught-2'] } });
  });

  it('STUDENT: hanya mata kuliah yang diikuti', async () => {
    const { prisma, service } = setup();
    await service.getAnalyticsForUser({ id: 'mhs-1', role: Role.STUDENT }, {});
    expect(prisma.enrollment.findMany).toHaveBeenCalledWith({
      where: { studentId: 'mhs-1' },
      select: { courseId: true },
    });
    expect(whereOf(prisma)).toEqual({ courseId: { in: ['c-enrolled'] } });
  });

  it('STUDENT: filter ke mata kuliah sendiri diizinkan', async () => {
    const { prisma, service } = setup();
    await service.getAnalyticsForUser({ id: 'mhs-1', role: Role.STUDENT }, { courseId: 'c-enrolled' });
    expect(whereOf(prisma)).toEqual({ courseId: 'c-enrolled' });
  });

  it('STUDENT: filter ke mata kuliah orang lain tidak mengembalikan data', async () => {
    const { prisma, service } = setup();
    const a = await service.getAnalyticsForUser({ id: 'mhs-1', role: Role.STUDENT }, { courseId: 'c-other' });
    expect(whereOf(prisma)).toEqual({ courseId: { in: [] } });
    expect(a.totals.interactions).toBe(0);
  });

  it('Non-admin tidak menerima profil per mata kuliah', async () => {
    const { service } = setup();
    const a = await service.getAnalyticsForUser({ id: 'dosen-1', role: Role.LECTURER }, {});
    expect(a.courseProfile).toEqual([]);
  });
});
