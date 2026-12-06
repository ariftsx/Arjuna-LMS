import { AnalyticsController } from './analytics.controller';
import { Module } from '@nestjs/common';
import { DatasetsService } from './datasets.service';
import { DatasetsController } from './datasets.controller';

@Module({
  controllers: [DatasetsController, AnalyticsController],
  providers: [DatasetsService],
  exports: [DatasetsService],
})
export class DatasetsModule {}
