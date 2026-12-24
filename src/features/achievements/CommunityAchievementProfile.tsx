import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { getCommunityAchievementProfile } from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { AchievementBadge } from './AchievementBadge';

export function CommunityAchievementProfile() {
  const { id = '' } = useParams();
  const { session } = useAuth();
  const profile = useQuery({
    queryKey: ['community-profile', id, session?.user.id],
    queryFn: () => getCommunityAchievementProfile(id, session!.access_token),
    enabled: Boolean(id && session),
    retry: false,
  });
  const data = profile.data?.data;

  return (
    <main className="min-h-screen bg-stone-950 px-6 py-12 text-stone-100">
      <section className="mx-auto max-w-2xl">
        <Link className="text-sm text-lime-400 hover:text-lime-300" to="/">
          ← Volver al mapa
        </Link>
        {profile.isPending && (
          <p className="mt-6" role="status">
            Cargando perfil…
          </p>
        )}
        {profile.isError && (
          <p className="mt-6 text-red-300" role="alert">
            No se ha podido abrir este perfil.
          </p>
        )}
        {data && (
          <>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <h1 className="text-4xl font-semibold">{data.nickname}</h1>
              {data.featured && <AchievementBadge badge={data.featured} />}
            </div>
            <h2 className="mt-8 text-2xl font-semibold">Logros desbloqueados</h2>
            {data.items.length === 0 && (
              <p className="mt-3 text-stone-400">Todavía no hay logros desbloqueados.</p>
            )}
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {data.items.map((item) => (
                <li className="rounded-xl border border-stone-800 bg-stone-900 p-4" key={item.id}>
                  <AchievementBadge badge={item} />
                  <p className="mt-2 text-sm text-stone-300">{item.reason}.</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </main>
  );
}
