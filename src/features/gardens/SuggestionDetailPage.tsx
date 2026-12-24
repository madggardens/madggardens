import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  cancelGardenSuggestion,
  getGardenSuggestion,
  moderateGardenSuggestion,
} from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { PhotoLightbox } from './PhotoLightbox';
import { gardenNeedOptions } from './garden-needs';
import { formatPhotoDate } from './photo-dates';
import { PlantPhotoCredit, PlantThumbnail } from './PlantThumbnail';

const statusLabels = {
  pendiente: 'Pendiente de revisión',
  procesando: 'Procesando fotografías',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
} as const;

const gardenStatusLabels = {
  vacio: 'Vacío',
  en_proceso: 'En proceso',
  plantado: 'Plantado',
  exuberante: 'Exuberante',
} as const;

export function SuggestionDetailPage() {
  const { id = '' } = useParams();
  const { session } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string>();
  const [isModerating, setIsModerating] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [expandedPhotoId, setExpandedPhotoId] = useState<string>();
  const suggestion = useQuery({
    queryKey: ['suggestion', id, session?.access_token],
    queryFn: () => getGardenSuggestion(id, session!.access_token),
    enabled: Boolean(session?.access_token),
    retry: false,
  });

  async function moderate(
    input: { moderation: 'aprobada' } | { moderation: 'rechazada'; rejectionReason: string },
  ) {
    if (!session) return;
    setError(undefined);
    setIsModerating(true);
    try {
      await moderateGardenSuggestion(id, input, session.access_token);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['suggestion', id] }),
        queryClient.invalidateQueries({ queryKey: ['review-suggestions'] }),
        queryClient.invalidateQueries({ queryKey: ['my-suggestions'] }),
        queryClient.invalidateQueries({ queryKey: ['gardens'] }),
        queryClient.invalidateQueries({ queryKey: ['garden'] }),
      ]);
    } catch (moderationError) {
      setError(
        moderationError instanceof Error
          ? moderationError.message
          : 'No se ha podido moderar la sugerencia.',
      );
    } finally {
      setIsModerating(false);
    }
  }

  function approve() {
    const photoMessage = data?.photoCount
      ? ` Se añadirán ${data.photoCount} fotografía${data.photoCount === 1 ? '' : 's'} al jardín.`
      : '';
    const plantMessage = data?.proposedPlants.length
      ? ` Se añadirán ${data.proposedPlants.length} planta${data.proposedPlants.length === 1 ? '' : 's'} al jardín.`
      : '';
    if (
      window.confirm(`¿Aplicar esta sugerencia al jardín publicado?${photoMessage}${plantMessage}`)
    ) {
      void moderate({ moderation: 'aprobada' });
    }
  }

  function reject() {
    const reason = window.prompt('Indica el motivo del rechazo:')?.trim();
    if (reason) void moderate({ moderation: 'rechazada', rejectionReason: reason });
  }

  async function cancel() {
    if (!session || !window.confirm('¿Cancelar y eliminar esta sugerencia?')) return;
    setError(undefined);
    setIsCancelling(true);
    try {
      await cancelGardenSuggestion(id, session.access_token);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-suggestions'] }),
        queryClient.invalidateQueries({ queryKey: ['review-suggestions'] }),
      ]);
      navigate('/cuenta', { replace: true });
    } catch (cancellationError) {
      setError(
        cancellationError instanceof Error
          ? cancellationError.message
          : 'No se ha podido cancelar la sugerencia.',
      );
      setIsCancelling(false);
    }
  }

  const data = suggestion.data?.data;
  const photos = data
    ? [...data.photos].sort(
        (first, second) =>
          second.takenOn.localeCompare(first.takenOn) || second.id.localeCompare(first.id),
      )
    : [];
  const expandedPhoto = photos.find((photo) => photo.id === expandedPhotoId);
  const expandedPhotoIndex = photos.findIndex((photo) => photo.id === expandedPhotoId);
  return (
    <main className="min-h-screen bg-[#f4f7ed] px-6 py-12 text-[#193c2b]">
      <section className="mx-auto max-w-4xl">
        <Link className="text-sm font-semibold text-[#3e7b52]" to="/cuenta">
          ← Volver a la cuenta
        </Link>
        {suggestion.isPending && <p className="mt-8">Cargando sugerencia…</p>}
        {suggestion.isError && (
          <p className="mt-8 text-red-700" role="alert">
            No se ha encontrado la sugerencia o no tienes permiso para verla.
          </p>
        )}
        {data && (
          <article className="garden-card mt-6 rounded-[2rem] p-7 sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#5d8e53]">
              {statusLabels[data.status]}
            </p>
            <h1 className="garden-display mt-3 text-4xl font-semibold">{data.gardenName}</h1>
            <Link
              className="mt-3 inline-flex text-sm font-semibold text-[#3e7b52]"
              to={`/gardens/${data.gardenId}`}
            >
              Ver jardín publicado →
            </Link>

            {(data.namePresent || data.statusPresent || data.locationPresent) && (
              <section className="mt-8 grid gap-4 md:grid-cols-2">
                {data.namePresent && (
                  <div className="rounded-2xl border border-[#9fbe97] bg-[#edf5e8] p-5">
                    <h2 className="font-semibold">Nombre</h2>
                    <p className="mt-2 text-sm text-[#687d6d]">Actual: {data.currentName}</p>
                    <p className="mt-2 font-semibold text-[#315642]">
                      Propuesto: {data.proposedName}
                    </p>
                  </div>
                )}
                {data.statusPresent && data.proposedStatus && (
                  <div className="rounded-2xl border border-[#9fbe97] bg-[#edf5e8] p-5">
                    <h2 className="font-semibold">Estado</h2>
                    <p className="mt-2 text-sm text-[#687d6d]">
                      Actual: {gardenStatusLabels[data.currentStatus]}
                    </p>
                    <p className="mt-2 font-semibold text-[#315642]">
                      Propuesto: {gardenStatusLabels[data.proposedStatus]}
                    </p>
                  </div>
                )}
                {data.locationPresent && data.proposedLocation && (
                  <div className="rounded-2xl border border-[#9fbe97] bg-[#edf5e8] p-5 md:col-span-2">
                    <h2 className="font-semibold">Ubicación corregida</h2>
                    <p className="mt-2 text-sm text-[#687d6d]">
                      Actual: {data.currentLocation.coordinates[1].toFixed(6)},{' '}
                      {data.currentLocation.coordinates[0].toFixed(6)}
                    </p>
                    <p className="mt-2 font-semibold text-[#315642]">
                      Propuesta: {data.proposedLocation.coordinates[1].toFixed(6)},{' '}
                      {data.proposedLocation.coordinates[0].toFixed(6)}
                    </p>
                  </div>
                )}
              </section>
            )}

            {data.descriptionPresent && (
              <div className="mt-8 grid gap-4 md:grid-cols-2">
                <section className="rounded-2xl border border-[#d5e2cf] bg-white/70 p-5">
                  <h2 className="font-semibold">Descripción actual</h2>
                  <p className="mt-3 whitespace-pre-wrap text-[#5d7062]">
                    {data.currentDescription || 'Sin descripción.'}
                  </p>
                </section>
                <section className="rounded-2xl border border-[#9fbe97] bg-[#edf5e8] p-5">
                  <h2 className="font-semibold">Descripción propuesta</h2>
                  <p className="mt-3 whitespace-pre-wrap text-[#315642]">
                    {data.proposedDescription || 'Eliminar la descripción.'}
                  </p>
                </section>
              </div>
            )}

            {data.needsPresent && (
              <section className="mt-8 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#d5e2cf] bg-white/70 p-5">
                  <h2 className="font-semibold">Necesidades actuales</h2>
                  <p className="mt-3 text-[#5d7062]">
                    {data.currentNeeds.length > 0
                      ? data.currentNeeds
                          .map(
                            (need) =>
                              gardenNeedOptions.find((option) => option.value === need)?.label ??
                              need,
                          )
                          .join(' · ')
                      : 'Ninguna marcada.'}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#9fbe97] bg-[#edf5e8] p-5">
                  <h2 className="font-semibold">Necesidades propuestas</h2>
                  <p className="mt-3 text-[#315642]">
                    {data.proposedNeeds.length > 0
                      ? data.proposedNeeds
                          .map(
                            (need) =>
                              gardenNeedOptions.find((option) => option.value === need)?.label ??
                              need,
                          )
                          .join(' · ')
                      : 'Ninguna necesidad.'}
                  </p>
                </div>
              </section>
            )}

            {data.plantsPresent && (
              <section className="mt-8 rounded-2xl border border-[#9fbe97] bg-[#edf5e8] p-5">
                <h2 className="text-xl font-semibold">Listado de plantas propuesto</h2>
                <p className="mt-2 text-sm text-[#5d7062]">
                  Al aprobar, este listado sustituirá al actual ({data.currentPlants.length}{' '}
                  plantas).
                </p>
                {data.proposedPlants.length > 0 ? (
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {data.proposedPlants.map((plant) => (
                      <li
                        className="flex gap-3 rounded-xl border border-[#cdddbf] bg-white/70 p-4"
                        key={plant.taxonId}
                      >
                        <PlantThumbnail className="h-16 w-16" plant={plant} />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#28563b]">
                            {plant.commonName ?? plant.scientificName}
                          </p>
                          <p className="mt-1 text-sm italic text-[#5d7062]">
                            {plant.scientificName}
                          </p>
                          <p className="mt-1 text-xs text-[#687d6d]">
                            {plant.rank}
                            {plant.family ? ` · ${plant.family}` : ''}
                          </p>
                          <PlantPhotoCredit plant={plant} />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-[#5d7062]">
                    Se propone dejar el jardín sin plantas registradas.
                  </p>
                )}
              </section>
            )}

            {photos.length > 0 && (
              <section className="mt-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-xl font-semibold">Fotografías nuevas</h2>
                  <span className="text-sm text-[#687d6d]">
                    {photos.length} fotografía{photos.length === 1 ? '' : 's'} para aplicar
                  </span>
                </div>
                <p className="mt-2 text-sm text-[#687d6d]">
                  Ordenadas de más reciente a más antigua. Abre una imagen para revisarla a tamaño
                  completo antes de aplicar la sugerencia.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {photos.map((photo) => (
                    <figure className="overflow-hidden rounded-2xl bg-[#e8f0e3]" key={photo.id}>
                      <button
                        aria-label={`Ampliar fotografía sugerida para ${data.gardenName}, tomada el ${formatPhotoDate(photo.takenOn)}`}
                        className="block w-full cursor-zoom-in"
                        onClick={() => setExpandedPhotoId(photo.id)}
                        type="button"
                      >
                        <img
                          alt={`Fotografía sugerida para ${data.gardenName}, tomada el ${formatPhotoDate(photo.takenOn)}`}
                          className="aspect-[4/3] w-full bg-[#dce8d7] object-contain transition hover:scale-[1.02]"
                          src={photo.thumbnailUrl}
                        />
                      </button>
                      <figcaption className="flex items-center justify-between gap-2 px-4 py-3 text-sm text-[#456250]">
                        <span>{formatPhotoDate(photo.takenOn)}</span>
                        <button
                          className="font-semibold text-[#3e7b52]"
                          onClick={() => setExpandedPhotoId(photo.id)}
                          type="button"
                        >
                          Ampliar
                        </button>
                      </figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {data.rejectionReason && (
              <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
                Motivo del rechazo: {data.rejectionReason}
              </p>
            )}
            {error && (
              <p className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">
                {error}
              </p>
            )}
            {data.canReview && data.status === 'pendiente' && (
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  className="rounded-xl bg-[#3e7b52] px-5 py-3 font-semibold text-white disabled:opacity-50"
                  disabled={isModerating}
                  onClick={approve}
                  type="button"
                >
                  {isModerating ? 'Aplicando…' : 'Aplicar sugerencia'}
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
            )}
            {data.submittedBy === session?.user.id && data.status === 'pendiente' && (
              <section className="mt-10 border-t border-red-200 pt-6">
                <h2 className="font-semibold text-red-700">Cancelar sugerencia</h2>
                <p className="mt-2 text-sm leading-6 text-[#5d7062]">
                  Elimina esta sugerencia y sus fotografías si la enviaste por error. Esta acción no
                  se puede deshacer.
                </p>
                <button
                  className="mt-4 rounded-xl border border-red-300 px-5 py-3 font-semibold text-red-700 disabled:opacity-50"
                  disabled={isCancelling || isModerating}
                  onClick={() => void cancel()}
                  type="button"
                >
                  {isCancelling ? 'Cancelando…' : 'Cancelar y eliminar'}
                </button>
              </section>
            )}
          </article>
        )}
        {data && expandedPhoto && (
          <PhotoLightbox
            alt={`Fotografía sugerida para ${data.gardenName}, tomada el ${formatPhotoDate(expandedPhoto.takenOn)}`}
            dateLabel={formatPhotoDate(expandedPhoto.takenOn)}
            nextUrl={photos[expandedPhotoIndex + 1]?.url}
            previousUrl={photos[expandedPhotoIndex - 1]?.url}
            onNext={() => setExpandedPhotoId(photos[expandedPhotoIndex + 1]?.id)}
            onPrevious={() => setExpandedPhotoId(photos[expandedPhotoIndex - 1]?.id)}
            onClose={() => setExpandedPhotoId(undefined)}
            positionLabel={`${expandedPhotoIndex + 1} de ${photos.length}`}
            url={expandedPhoto.url}
          />
        )}
      </section>
    </main>
  );
}
