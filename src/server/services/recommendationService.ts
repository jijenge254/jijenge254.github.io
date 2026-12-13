import { getPreferredTradesForStage, recommendProfessionalsForStage } from '../../shared/domain';
import type {
  ProfessionalProfile,
  ProjectRecord,
  ProjectStageName,
  StageProfessionalRecommendation,
} from '../../shared/types';
import type { JijengeRepository } from '../db/repository';

export interface StageRecommendationResult {
  stage: ProjectStageName;
  county: string;
  primaryTrades: ProfessionalProfile['trade'][];
  supportingTrades: ProfessionalProfile['trade'][];
  recommendations: StageProfessionalRecommendation[];
}

/**
 * Domain-driven backend service layer responsible for matching qualified
 * construction professionals to a specific project build stage and county.
 */
export class ProfessionalRecommendationService {
  constructor(private readonly repo: JijengeRepository) {}

  suggestForStage(stage: ProjectStageName, county: string, limit = 6): StageRecommendationResult {
    const professionals = this.repo.listProfessionals();
    const trades = getPreferredTradesForStage(stage);
    const recommendations = recommendProfessionalsForStage(stage, county, professionals, limit);

    return {
      stage,
      county,
      primaryTrades: trades.primary,
      supportingTrades: trades.supporting,
      recommendations,
    };
  }

  suggestForProject(
    project: ProjectRecord,
    overrideStage?: ProjectStageName,
    limit = 6,
  ): StageRecommendationResult {
    const targetStage = overrideStage ?? project.currentStage;
    return this.suggestForStage(targetStage, project.county, limit);
  }
}
