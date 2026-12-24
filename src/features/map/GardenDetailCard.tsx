import { useState } from 'react';
import { Link } from 'react-router-dom';

import type { GardenDetail } from '../../../shared/contracts/gardens';
import { PhotoLightbox } from '../gardens/PhotoLightbox';
import { formatPhotoDate } from '../gardens/photo-dates';
import { PlantPhotoCredit, PlantThumbnail } from '../gardens/PlantThumbnail';
import { gardenNeedOptions } from '../gardens/garden-needs';
import { gardenPath } from '../gardens/garden-path';

const statusLabels = {
  vacio: 'Vacío',
  en_proceso: 'En proceso',
  plantado: 'Plantado',
  exuberante: 'Exuberante',
} as const;

const plantRankLabels: Record<string, string> = {
  species: 'Especie',
  subspecies: 'Subespecie',
  variety: 'Variedad',
  hybrid: 'Híbrido',
  genus: 'Género',
  family: 'Familia',
};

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
  const expandedPhotoIndex = photos.findIndex((photo) => photo.id === expandedPhotoId);
  const visiblePlants = compact ? garden.plants.slice(0, 3) : garden.plants;
  const hiddenPlantCount = garden.plants.length - visiblePlants.length;

  return (
    <article>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-lime-400">
        {statusLabels[garden.status]}
      </p>
      <h2 className="mt-2 text-2xl font-semibold text-stone-100">{garden.name}</h2>
      {compact && (
        <Link
          className="mt-3 inline-flex min-h-11 items-center text-base font-semibold text-lime-400 hover:text-lime-300"
          to={gardenPath(garden)}
        >
          Abrir ficha completa →
        </Link>
      )}
      {garden.description && <p className="mt-4 leading-7 text-stone-300">{garden.description}</p>}

      {!compact && garden.needs.length > 0 && (
        <section
          className="mt-6 rounded-[1.5rem] border border-[#cbdcc4] bg-gradient-to-br from-[#fbfcf6] to-[#eaf3e4] p-5 shadow-sm sm:p-6"
          aria-labelledby={`garden-needs-${garden.id}`}
        >
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#dcebd4] text-xl"
            >
              🤝
            </span>
            <div>
              <h3 className="text-xl font-semibold text-[#214b34]" id={`garden-needs-${garden.id}`}>
                Necesidades
              </h3>
              <p className="mt-1 text-sm leading-6 text-[#617565]">
                Tareas con las que puedes ayudar a cuidar este jardín.
              </p>
            </div>
          </div>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {garden.needs.map((need) => {
              const option = gardenNeedOptions.find((item) => item.value === need)!;
              return (
                <li
                  className="flex gap-3 rounded-2xl border border-[#d3e2cd] bg-white/80 p-4 shadow-sm shadow-[#315642]/5"
                  key={need}
                >
                  <span
                    aria-hidden="true"
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#edf5e8] text-xl"
                  >
                    {option.icon}
                  </span>
                  <div>
                    <p className="font-semibold text-[#28563b]">{option.label}</p>
                    <p className="mt-1 text-sm leading-6 text-[#687d6d]">{option.description}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {garden.plants.length > 0 && (
        <section className="mt-5" aria-labelledby={`garden-plants-${garden.id}`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-semibold text-stone-100" id={`garden-plants-${garden.id}`}>
              Plantas del jardín
            </h3>
            <span className="text-sm text-stone-400">
              {garden.plants.length} {garden.plants.length === 1 ? 'planta' : 'plantas'}
            </span>
          </div>
          <ul className={`${compact ? 'mt-3 space-y-2' : 'mt-3 grid gap-3 sm:grid-cols-2'}`}>
            {visiblePlants.map((plant) => (
              <li
                className="flex gap-3 rounded-xl border border-[#cdddbf] bg-[#f7faF3] p-3"
                key={plant.taxonId}
              >
                <PlantThumbnail className={compact ? 'h-14 w-14' : 'h-20 w-20'} plant={plant} />
                <div className="min-w-0 flex-1">
                  <a
                    className="font-semibold text-[#28563b] underline-offset-2 hover:underline"
                    href={plant.sourceUrl}
                    rel="noreferrer"
                    target="_blank"
                  >
                    {plant.commonName ?? plant.scientificName}
                  </a>
                  <p className="mt-1 text-sm italic text-[#456250]">{plant.scientificName}</p>
                  {!compact && (
                    <>
                      <p className="mt-1 text-xs text-[#687d6d]">
                        {plantRankLabels[plant.rank] ?? plant.rank}
                        {plant.family ? ` · Familia ${plant.family}` : ''}
                        {' · iNaturalist'}
                      </p>
                      <PlantPhotoCredit plant={plant} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {hiddenPlantCount > 0 && (
            <p className="mt-2 text-sm text-stone-400">
              {hiddenPlantCount} {hiddenPlantCount === 1 ? 'planta más' : 'plantas más'} en la ficha
              completa.
            </p>
          )}
        </section>
      )}

      {photos.length > 0 && (
        <div className="mt-5">
          {!compact && (
            <div className="mb-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold text-stone-100">Evolución del jardín</h3>
                <Link
                  className="inline-flex min-h-11 items-center text-sm font-semibold text-lime-400 hover:text-lime-300"
                  to={gardenPath(garden, 'history')}
                >
                  Ver historial visual
                </Link>
              </div>
              <p className="mt-1 text-sm text-stone-400">
                {photos.length} de 50 fotografías, ordenadas desde la más reciente.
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
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-lime-400 px-4 py-2 text-center text-sm font-semibold text-stone-950 sm:w-auto"
                to={gardenPath(garden, 'edit')}
              >
                Editar propuesta
              </Link>
            )}

            {canSuggest && garden.moderation === 'aprobado' && (
              <Link
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-[#83a77b] px-4 py-2 text-center text-sm font-semibold text-[#315642] sm:w-auto"
                to={gardenPath(garden, 'suggest')}
              >
                Sugerir una mejora
              </Link>
            )}

            {garden.isAdmin && (
              <Link
                className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-amber-400 px-4 py-2 text-center text-sm font-semibold text-stone-950 sm:w-auto"
                to={`/admin/gardens/${garden.id}/edit`}
              >
                Administrar jardín
              </Link>
            )}
          </div>
        )}

      {!compact && photos.length === 0 && (
        <Link
          className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-lime-400 hover:text-lime-300"
          to={gardenPath(garden, 'history')}
        >
          Ver historial visual
        </Link>
      )}
      {expandedPhoto && (
        <PhotoLightbox
          alt={`Fotografía de ${garden.name} tomada el ${formatPhotoDate(expandedPhoto.takenOn)}`}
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
    </article>
  );
}
