import { useState } from 'react';
import { Link } from 'react-router-dom';

import type { GardenDetail } from '../../../shared/contracts/gardens';
import { PhotoLightbox } from '../gardens/PhotoLightbox';
import { formatPhotoDate } from '../gardens/photo-dates';

const statusLabels = {
  vacio: 'Vacío',
  en_proceso: 'En proceso',
  plantado: 'Plantado',
  exuberante: 'Exuberante',
} as const;

type GardenDetailCardProps = {
  garden: GardenDetail;
  compact?: boolean;
  canSuggest?: boolean;
};

export function GardenDetailCard({
  garden,
  compact = false,
  canSuggest = false,
}: GardenDetailCardProps) {
  const [expandedPhotoId, setExpandedPhotoId] = useState<string>();
  const photos = [...garden.photos].sort(
    (first, second) =>
      second.takenOn.localeCompare(first.takenOn) || second.id.localeCompare(first.id),
  );
  const expandedPhoto = photos.find((photo) => photo.id === expandedPhotoId);

  return (
    <article>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-400">
        {statusLabels[garden.status]}
      </p>
      <h2 className="mt-2 text-2xl font-semibold text-stone-100">{garden.name}</h2>
      {garden.description && <p className="mt-4 leading-7 text-stone-300">{garden.description}</p>}

      {photos.length > 0 && (
        <div className="mt-5">
          {!compact && (
            <div className="mb-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold text-stone-100">Evolución del jardín</h3>
                <span className="text-sm text-stone-400">{photos.length} de 50 fotografías</span>
              </div>
              <p className="mt-1 text-sm text-stone-400">
                Fotografías ordenadas desde la más reciente hasta la más antigua.
              </p>
            </div>
          )}
          <div
            className={
              compact
                ? 'grid grid-cols-2 gap-2'
                : 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3'
            }
          >
            {photos.map((photo) => (
              <figure className="overflow-hidden rounded-xl bg-stone-900" key={photo.id}>
                <button
                  aria-label={`Ampliar fotografía de ${garden.name} tomada el ${formatPhotoDate(photo.takenOn)}`}
                  className="block w-full cursor-zoom-in"
                  onClick={() => setExpandedPhotoId(photo.id)}
                  type="button"
                >
                  <img
                    alt={`Fotografía de ${garden.name} tomada el ${formatPhotoDate(photo.takenOn)}`}
                    className={`${compact ? 'aspect-square' : 'aspect-[4/3]'} w-full object-cover transition hover:scale-[1.02]`}
                    loading="lazy"
                    src={photo.thumbnailUrl}
                  />
                </button>
                <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-xs text-stone-300">
                  <span>{formatPhotoDate(photo.takenOn)}</span>
                  {!compact && (
                    <button
                      className="font-semibold text-lime-400"
                      onClick={() => setExpandedPhotoId(photo.id)}
                      type="button"
                    >
                      Ampliar
                    </button>
                  )}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      {!compact &&
        (garden.isOwner || (canSuggest && garden.moderation === 'aprobado') || garden.isAdmin) && (
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {garden.isOwner && (
              <Link
                className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-lime-400 px-4 py-2 text-center text-sm font-semibold text-stone-950 sm:w-auto"
                to={`/gardens/${garden.id}/edit`}
              >
                Editar propuesta
              </Link>
            )}

            {canSuggest && garden.moderation === 'aprobado' && (
              <Link
                className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[#83a77b] px-4 py-2 text-center text-sm font-semibold text-[#315642] sm:w-auto"
                to={`/gardens/${garden.id}/suggest`}
              >
                Sugerir una mejora
              </Link>
            )}

            {garden.isAdmin && (
              <Link
                className="inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-stone-950 sm:w-auto"
                to={`/admin/gardens/${garden.id}/edit`}
              >
                Administrar jardín
              </Link>
            )}
          </div>
        )}

      {compact && (
        <Link
          className="mt-6 inline-flex text-sm font-semibold text-lime-400 hover:text-lime-300"
          to={`/gardens/${garden.id}`}
        >
          Abrir ficha completa →
        </Link>
      )}
      {expandedPhoto && (
        <PhotoLightbox
          alt={`Fotografía de ${garden.name} tomada el ${formatPhotoDate(expandedPhoto.takenOn)}`}
          dateLabel={formatPhotoDate(expandedPhoto.takenOn)}
          onClose={() => setExpandedPhotoId(undefined)}
          url={expandedPhoto.url}
        />
      )}
    </article>
  );
}
