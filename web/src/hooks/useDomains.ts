import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';

export function useDomains() {
  return useQuery({ queryKey: ['domains'], queryFn: api.getDomains });
}

export function useCreateDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.createDomain,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['domains'] }),
  });
}

export function useUpdateDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => api.updateDomain(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['domains'] }),
  });
}

export function useDeleteDomain() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: api.deleteDomain,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['domains'] }),
  });
}
