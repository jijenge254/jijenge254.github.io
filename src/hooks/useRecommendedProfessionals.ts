import { useCallback, useEffect, useState } from 'react';
import { apiClient, ApiClientError, type StageRecommendationsPayload } from '../lib/apiClient';
import type { ProjectStageName } from '../shared/types';

export interface UseRecommendedProfessionalsOptions {
  projectId?: string;
  stage?: ProjectStageName;
  county?: string;
  enabled?: boolean;
}

export function useRecommendedProfessionals({
  projectId,
  stage,
  county,
  enabled = true,
}: UseRecommendedProfessionalsOptions) {
  const [data, setData] = useState<StageRecommendationsPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchRecommendations = useCallback(async () => {
    if (!enabled || !stage) return;
    setLoading(true);
    setError(null);
    try {
      const res = projectId
        ? await apiClient.projects.getRecommendedProfessionals(projectId, stage)
        : await apiClient.professionals.getRecommendations({
            stage,
            county: county || 'Nairobi',
          });
      setData(res.data);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load stage-matched professional suggestions.',
      );
    } finally {
      setLoading(false);
    }
  }, [projectId, stage, county, enabled]);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  return {
    recommendations: data?.recommendations ?? [],
    primaryTrades: data?.primaryTrades ?? [],
    supportingTrades: data?.supportingTrades ?? [],
    stage: data?.stage ?? stage,
    loading,
    error,
    refresh: fetchRecommendations,
  };
}
