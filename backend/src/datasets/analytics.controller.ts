import { Controller, Get, Param, Query, Res, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { AuthGuard } from '@nestjs/passport';
import { Role } from '@prisma/client';
import type { Response } from 'express';
import { DatasetsService } from './datasets.service';
import { EmotionImagesService } from './emotion-images.service';
import { QueryDatasetExportDto, QueryDatasetNetworkDto } from './dto';
import { Roles, CurrentUser } from '../common/decorators';
import { RolesGuard } from '../common/guards';

/** Hasil analisis interaksi untuk semua peran; data dibatasi sesuai peran di service. */
@ApiTags('Analytics')
@ApiBearerAuth('JWT-auth')
@Controller('analytics')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(Role.ADMIN, Role.LECTURER, Role.STUDENT)
export class AnalyticsController {
  constructor(
    private readonly datasetsService: DatasetsService,
    private readonly emotionImages: EmotionImagesService,
  ) {}

  @Get()
  async getAnalytics(
    @CurrentUser() user: { id: string; role: Role },
    @Query() query: QueryDatasetExportDto,
  ) {
    return this.datasetsService.getAnalyticsForUser(user, query);
  }

  /** Tab Network Graph: Mata Kuliah -> Sentimen -> Emosi -> baris (SUS + gambar emosi). */
  @Get('network')
  async getNetwork(
    @CurrentUser() user: { id: string; role: Role },
    @Query() query: QueryDatasetNetworkDto,
  ) {
    return this.datasetsService.getNetworkForUser(user, query);
  }

  /**
   * Thumbnail gambar emosi (wajah partisipan riset) — hanya untuk pengguna yang login.
   * Tidak di-throttle: satu tampilan graf memuat puluhan–ratusan thumbnail statis kecil.
   */
  @SkipThrottle()
  @Get('emotion-images/:emotion/:file')
  getEmotionImage(
    @Param('emotion') emotion: string,
    @Param('file') file: string,
    @Res() res: Response,
  ) {
    const path = this.emotionImages.resolveFile(emotion, file);
    res.setHeader('Cache-Control', 'private, max-age=86400, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    // Helmet default `same-origin` memblokir <img> dari frontend (subdomain lain, situs sama).
    res.setHeader('Cross-Origin-Resource-Policy', 'same-site');
    res.type('image/webp').sendFile(path);
  }
}
