import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { changeAchievements, getAchievements } from '../../api/client';
import { useAuth } from '../auth/useAuth';

export const achievementsQueryKey = ['achievements'] as const;

export function useAchievements() {
  const { session } = useAuth();
  return useQuery({
    queryKey: [...achievementsQueryKey, session?.user.id],
    queryFn: () => getAchievements(session!.access_token),
    enabled: Boolean(session),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
}

export function useGardenVisit(gardenId: string | undefined, isPublished: boolean) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const token = session?.access_token;
  useEffect(() => {
    if (!gardenId || !isPublished || !token) return;
    void changeAchievements({ action: 'visit', gardenId }, token)
      .then(({ data }) => {
        if (data.changed) return queryClient.invalidateQueries({ queryKey: achievementsQueryKey });
      })
      .catch(() => undefined);
  }, [gardenId, isPublished, queryClient, token]);
}
