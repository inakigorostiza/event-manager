import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

export function useCreateFunnel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ journeyId, data }: { journeyId: string; data: any }) =>
      api.createFunnel(journeyId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['journeys'] }),
  });
}

export function useUpdateFunnel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateFunnel(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['journeys'] }),
  });
}

export function useDeleteFunnel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteFunnel,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['journeys'] }),
  });
}
