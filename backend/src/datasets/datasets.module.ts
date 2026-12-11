import { EmotionImagesService } from './emotion-images.service';
import { AnalyticsController } from './analytics.controller';
import { Module } from '@nestjs/common';
import { DatasetsService } from './datasets.service';
import { DatasetsController } from './datasets.controller';

@Module({
  controllers: [DatasetsController, AnalyticsController],
  providers: [DatasetsService, EmotionImagesService],
  exports: [DatasetsService],
})
export class DatasetsModule {}
