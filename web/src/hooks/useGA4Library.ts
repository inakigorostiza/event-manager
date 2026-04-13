import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';

export function useGA4Library() {
  return useQuery({
    queryKey: ['ga4-events'],
    queryFn: api.getGA4Events,
    staleTime: Infinity, // seed data doesn't change
  });
}

export function useCustomEvents() {
  return useQuery({
    queryKey: ['custom-events'],
    queryFn: api.getCustomEvents,
  });
}
