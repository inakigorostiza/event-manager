import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

export function useJourneys(goalId?: string | null) {
  return useQuery({
    queryKey: ['journeys', goalId],
    queryFn: () => api.getJourneys(goalId || undefined),
    enabled: !!goalId,
  });
}

export function useJourney(id: string | null) {
  return useQuery({
    queryKey: ['journey', id],
    queryFn: () => api.getJourney(id!),
    enabled: !!id,
  });
}

export function useCreateJourney() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createJourney,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['journeys'] }),
  });
}

export function useUpdateJourney() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateJourney(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['journeys'] }),
  });
}

export function useDeleteJourney() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteJourney,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['journeys'] }),
  });
}
