import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { changeAchievements } from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { AchievementBadge } from './AchievementBadge';
import { achievementsQueryKey, useAchievements } from './useAchievements';

export function ProfileAchievements({ nickname }: { nickname?: string | null }) {
  const { session } = useAuth();
  const { hash } = useLocation();
  const queryClient = useQueryClient();
  const achievements = useAchievements();
  const feature = useMutation({
    mutationFn: (id: string | null) =>
      changeAchievements({ action: 'feature', id }, session!.access_token),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: achievementsQueryKey }),
        queryClient.invalidateQueries({ queryKey: ['garden-comments'] }),
        queryClient.invalidateQueries({ queryKey: ['community-profile'] }),
      ]);
    },
  });

  useEffect(() => {
    if (hash === '#logros') document.getElementById('logros')?.scrollIntoView?.({ block: 'start' });
  }, [hash]);

  const data = achievements.data?.data;
  const earned = data?.items.filter((item) => item.unlocked) ?? [];
  const categories = [...new Set(data?.items.map((item) => item.category))];

  return (
    <section className="mt-10 scroll-mt-6" id="logros" aria-labelledby="achievement-title">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-2xl font-semibold" id="achievement-title">
          Mis logros
        </h2>
        {data && (
          <p className="text-sm text-stone-400">
            {earned.length} de {data.items.length} desbloqueados
          </p>
        )}
      </div>
      {achievements.isPending && (
        <p className="mt-3 text-stone-400" role="status">
          Cargando logros…
        </p>
      )}
      {achievements.isError && (
        <p className="mt-3 text-red-300" role="alert">
          No se han podido cargar tus logros.
        </p>
      )}
      {data && (
        <div className="mt-4 rounded-2xl border border-stone-800 bg-stone-900 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold">{nickname ?? 'Tu nick público'}</p>
            {data.featured && <AchievementBadge badge={data.featured} />}
          </div>
          <label className="mt-4 block text-sm font-medium">
            Insignia junto a tu nombre
            <select
              className="mt-2 block w-full rounded-xl border border-stone-700 bg-stone-950 px-3 py-2 disabled:opacity-60"
              disabled={feature.isPending || earned.length === 0}
              onChange={(event) => feature.mutate(event.target.value || null)}
              value={data.featured?.id ?? ''}
            >
              <option value="">Sin insignia destacada</option>
              {earned.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.level}
                </option>
              ))}
            </select>
          </label>
          <p className="mt-2 text-sm text-stone-400">
            {earned.length === 0
              ? 'Desbloquea un logro para poder destacarlo.'
              : 'La insignia aparece junto a tu nick en tu perfil y en tus comentarios.'}
          </p>
          {feature.isError && (
            <p className="mt-2 text-sm text-red-300" role="alert">
              No se ha podido guardar la insignia. Inténtalo de nuevo.
            </p>
          )}
        </div>
      )}
      <div className="mt-4 space-y-2">
        {categories.map((category) => {
          const items = data?.items.filter((item) => item.category === category) ?? [];
          return (
            <details className="rounded-xl border border-stone-800 bg-stone-900" key={category}>
              <summary className="cursor-pointer px-4 py-3 font-semibold">
                {category}{' '}
                <span className="ml-1 text-sm font-normal text-stone-400">
                  {items.filter((item) => item.unlocked).length}/{items.length}
                </span>
              </summary>
              <ul className="divide-y divide-stone-800 px-4">
                {items.map((item) => (
                  <li className="py-3" key={item.id}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <AchievementBadge badge={item} />
                      <span
                        className={`text-xs ${item.unlocked ? 'text-lime-300' : 'text-stone-400'}`}
                      >
                        {item.unlocked ? 'Desbloqueado' : `${item.progress} / ${item.target}`}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-stone-300">{item.reason}.</p>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
    </section>
  );
}
