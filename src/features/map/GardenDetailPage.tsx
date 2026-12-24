import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { getGardenWeather, moderateGarden } from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { useGardenVisit } from '../achievements/useAchievements';
import { GardenDetailCard } from './GardenDetailCard';
import { GardenWeather } from './GardenWeather';
import { GardenComments } from '../gardens/GardenComments';
import { useGardenPage } from '../gardens/useGardenPage';

export function GardenDetailPage() {
  const { garden, reference } = useGardenPage();
  const id = garden.data?.data.id;
  const { session } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [moderationError, setModerationError] = useState<string>();
  const [isModerating, setIsModerating] = useState(false);
  const cameFromAdmin =
    typeof location.state === 'object' &&
    location.state !== null &&
    'from' in location.state &&
    location.state.from === 'admin';
  useGardenVisit(id, garden.data?.data.moderation === 'aprobado');
  const weather = useQuery({
    queryKey: ['garden-weather', id],
    queryFn: ({ signal }) => getGardenWeather(id!, session!.access_token, signal),
    enabled: Boolean(id && session?.access_token),
    staleTime: 15 * 60 * 1000,
    retry: 1,
  });

  async function moderate(
    input: { moderation: 'aprobado' } | { moderation: 'rechazado'; rejectionReason: string },
  ) {
    if (!session || !id) return;
    setModerationError(undefined);
    setIsModerating(true);
    try {
      const updated = await moderateGarden(id, input, session.access_token);
      queryClient.setQueryData(['garden', reference, session.access_token], updated);
      queryClient.setQueryData(['garden', id, session.access_token], updated);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-gardens'] }),
        queryClient.invalidateQueries({ queryKey: ['gardens'] }),
      ]);
    } catch (error) {
      setModerationError(
        error instanceof Error ? error.message : 'No se ha podido moderar la propuesta.',
      );
    } finally {
      setIsModerating(false);
    }
  }

  function approve() {
    if (
      window.confirm('¿Aprobar y publicar esta propuesta? Se procesarán todas sus fotografías.')
    ) {
      void moderate({ moderation: 'aprobado' });
    }
  }

  function reject() {
    const reason = window.prompt('Motivo del rechazo visible para el propietario:')?.trim();
    if (reason) void moderate({ moderation: 'rechazado', rejectionReason: reason });
  }

  return (
    <main className="min-h-screen bg-stone-950 px-3 py-6 text-stone-100 sm:px-6 sm:py-12">
      <section className="mx-auto max-w-6xl">
        {cameFromAdmin ? (
          <button
            className="inline-flex min-h-11 items-center text-base font-semibold text-lime-400 hover:text-lime-300 sm:text-sm"
            onClick={() => navigate(-1)}
            type="button"
          >
            ← Volver a moderación
          </button>
        ) : (
          <Link
            className="inline-flex min-h-11 items-center text-base font-semibold text-lime-400 hover:text-lime-300 sm:text-sm sm:font-normal"
            to="/"
          >
            ← Volver al mapa
          </Link>
        )}
        <div className="mt-3 rounded-[1.5rem] border border-stone-800 bg-stone-900 p-4 sm:mt-6 sm:rounded-3xl sm:p-7">
          {garden.isPending && <p role="status">Cargando jardín…</p>}
          {garden.isError && (
            <div role="alert">
              <h1 className="text-2xl font-semibold">No se ha encontrado el jardín</h1>
              <p className="mt-3 text-stone-400">
                Puede que no exista o que todavía no sea público.
              </p>
            </div>
          )}
          {garden.data && (
            <>
              <GardenDetailCard canSuggest={Boolean(session)} garden={garden.data.data} />
              <GardenWeather
                forecast={weather.data}
                isError={weather.isError}
                isPending={weather.isPending}
              />
              {garden.data.data.moderation === 'aprobado' && (
                <GardenComments gardenId={garden.data.data.id} />
              )}
              {moderationError && (
                <p
                  className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
                  role="alert"
                >
                  {moderationError}
                </p>
              )}
              {garden.data.data.isAdmin && garden.data.data.moderation === 'pendiente' && (
                <section className="mt-8 border-t border-[#d7e3cf] pt-6">
                  <h2 className="text-lg font-semibold text-[#193c2b]">Moderar propuesta</h2>
                  <p className="mt-2 text-sm text-[#687d6d]">
                    Revisa la información y las fotografías antes de publicar el jardín.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <button
                      className="rounded-xl bg-[#3e7b52] px-5 py-3 font-semibold text-white disabled:opacity-50"
                      disabled={isModerating}
                      onClick={approve}
                      type="button"
                    >
                      {isModerating ? 'Procesando…' : 'Aprobar y publicar'}
                    </button>
                    <button
                      className="rounded-xl border border-red-300 px-5 py-3 font-semibold text-red-700 disabled:opacity-50"
                      disabled={isModerating}
                      onClick={reject}
                      type="button"
                    >
                      Rechazar
                    </button>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </section>
    </main>
  );
}
