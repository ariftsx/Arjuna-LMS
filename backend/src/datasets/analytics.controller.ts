import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { DatasetsService } from './datasets.service';
import { QueryDatasetExportDto } from './dto';
import { Roles, CurrentUser } from '../common/decorators';
import { RolesGuard } from '../common/guards';

/** Hasil analisis interaksi untuk semua peran; data dibatasi sesuai peran di service. */
@ApiTags('Analytics')
@ApiBearerAuth('JWT-auth')
@Controller('analytics')
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles(Role.ADMIN, Role.LECTURER, Role.STUDENT)
export class AnalyticsController {
  constructor(private readonly datasetsService: DatasetsService) {}

  @Get()
  async getAnalytics(
    @CurrentUser() user: { id: string; role: Role },
    @Query() query: QueryDatasetExportDto,
  ) {
    return this.datasetsService.getAnalyticsForUser(user, query);
  }
}
