import { useEffect, useMemo, useState } from 'react';
import { apiClient } from '../lib/api-client';
import { buildPredictiveSearchSuggestions } from '../shared/domain';
import type { Category, PredictiveSearchSuggestion, ProductListing } from '../shared/types';

interface UsePredictiveSearchOptions {
  query: string;
  products: ProductListing[];
  categories: Category[];
  limit?: number;
  debounceMs?: number;
  enabled?: boolean;
}

export function usePredictiveSearch({
  query,
  products,
  categories,
  limit = 7,
  debounceMs = 160,
  enabled = true,
}: UsePredictiveSearchOptions) {
  const localSuggestions = useMemo(
    () => buildPredictiveSearchSuggestions(query, products, categories, limit),
    [query, products, categories, limit],
  );

  const [remoteSuggestions, setRemoteSuggestions] = useState<PredictiveSearchSuggestion[] | null>(null);
  const [popularTerms, setPopularTerms] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    const controller = new AbortController();
    setIsLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.search.getSuggestions(query, {
          limit,
          signal: controller.signal,
        });
        if (!controller.signal.aborted) {
          setRemoteSuggestions(res.data.suggestions);
          setPopularTerms(res.data.popularTerms);
        }
      } catch {
        if (!controller.signal.aborted) {
          setRemoteSuggestions(null);
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, debounceMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, limit, debounceMs, enabled]);

  const suggestions = useMemo(() => {
    if (remoteSuggestions && remoteSuggestions.length > 0) {
      return remoteSuggestions;
    }
    return localSuggestions;
  }, [remoteSuggestions, localSuggestions]);

  return {
    suggestions,
    popularTerms,
    isLoading,
    source: remoteSuggestions ? ('api' as const) : ('local' as const),
  };
}
