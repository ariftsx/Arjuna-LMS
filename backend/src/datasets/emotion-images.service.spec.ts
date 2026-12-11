import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { NotFoundException } from '@nestjs/common';
import { EmotionImagesService } from './emotion-images.service';

describe('EmotionImagesService', () => {
  let dir: string;
  let svc: EmotionImagesService;

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), 'emo-'));
    mkdirSync(join(dir, 'Happiness'));
    for (const f of ['0000.webp', '0001.webp', 'secret.txt']) writeFileSync(join(dir, 'Happiness', f), 'x');
    process.env.EMOTION_IMAGES_DIR = dir;
    svc = new EmotionImagesService();
    svc.onModuleInit();
  });
  afterAll(() => {
    delete process.env.EMOTION_IMAGES_DIR;
    rmSync(dir, { recursive: true, force: true });
  });

  it('picks deterministically from the emotion folder', () => {
    expect(svc.available).toBe(true);
    const a = svc.pick('Happiness', 'k1');
    expect(a).toMatch(/^Happiness\/000[01]\.webp$/);
    expect(svc.pick('Happiness', 'k1')).toBe(a);
    expect(svc.pick('Fear', 'k1')).toBeNull();
  });

  it('resolves only catalogued files', () => {
    expect(svc.resolveFile('Happiness', '0001.webp')).toBe(join(dir, 'Happiness', '0001.webp'));
    for (const [e, f] of [
      ['Happiness', 'secret.txt'],
      ['Happiness', '../0000.webp'],
      ['Happiness', '9999.webp'],
      ['..', '0000.webp'],
      ['Fear', '0000.webp'],
    ]) {
      expect(() => svc.resolveFile(e, f)).toThrow(NotFoundException);
    }
  });
});
