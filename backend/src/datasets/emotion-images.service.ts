import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { existsSync, readdirSync } from 'fs';
import { join, resolve } from 'path';
import { EMOTIONS, type Emotion } from './analytics';

/** Nama file thumbnail hasil tools/emotion-images/make_thumbs.py. */
const FILE_RE = /^\d{4}\.webp$/;

/**
 * Katalog thumbnail gambar emosi (dataset gambar berlabel per emosi).
 * Folder: EMOTION_IMAGES_DIR atau <cwd>/storage/emotion-images, berisi <Emotion>/<NNNN>.webp.
 * Gambar berisi wajah partisipan riset: hanya disajikan lewat endpoint yang butuh login
 * dan tidak pernah di-commit ke repositori.
 */
@Injectable()
export class EmotionImagesService implements OnModuleInit {
  private readonly logger = new Logger(EmotionImagesService.name);
  private readonly dir = resolve(process.env.EMOTION_IMAGES_DIR || join(process.cwd(), 'storage', 'emotion-images'));
  private catalog = new Map<Emotion, string[]>();

  onModuleInit() {
    this.reload();
  }

  reload() {
    const next = new Map<Emotion, string[]>();
    for (const emo of EMOTIONS) {
      const d = join(this.dir, emo);
      if (!existsSync(d)) continue;
      const files = readdirSync(d).filter((f) => FILE_RE.test(f)).sort();
      if (files.length) next.set(emo, files);
    }
    this.catalog = next;
    const total = [...next.values()].reduce((a, f) => a + f.length, 0);
    this.logger.log(`Emotion images: ${total} file dari ${this.dir}`);
  }

  get available(): boolean {
    return this.catalog.size > 0;
  }

  /** Pilih gambar deterministik (FNV-1a dari kunci) -> "Emotion/NNNN.webp". */
  pick(emotion: Emotion, key: string): string | null {
    const files = this.catalog.get(emotion);
    if (!files?.length) return null;
    let h = 0x811c9dc5;
    for (let i = 0; i < key.length; i++) {
      h ^= key.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return `${emotion}/${files[(h >>> 0) % files.length]}`;
  }

  /** Path absolut untuk file di katalog; selain itu 404 (tidak ada path dari input pengguna). */
  resolveFile(emotion: string, file: string): string {
    const emo = EMOTIONS.find((e) => e === emotion);
    const files = emo ? this.catalog.get(emo) : undefined;
    if (!emo || !FILE_RE.test(file) || !files?.includes(file)) {
      throw new NotFoundException('Gambar tidak ditemukan');
    }
    return join(this.dir, emo, file);
  }
}
