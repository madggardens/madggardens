import { useState } from 'react';
import { Link } from 'react-router-dom';

import { PhotoLightbox } from './PhotoLightbox';
import { formatPhotoDate } from './photo-dates';
import { gardenPath } from './garden-path';
import { useGardenPage } from './useGardenPage';

export function GardenHistoryPage() {
  const { garden, reference } = useGardenPage('history');
  const [comparison, setComparison] = useState(50);
  const [expandedPhotoId, setExpandedPhotoId] = useState<string>();
  const data = garden.data?.data;
  const photos = data
    ? [...data.photos].sort(
        (first, second) =>
          first.takenOn.localeCompare(second.takenOn) || first.id.localeCompare(second.id),
      )
    : [];
  const before = photos[0];
  const after = photos.at(-1);
  const expandedPhoto = photos.find((photo) => photo.id === expandedPhotoId);
  const expandedPhotoIndex = photos.findIndex((photo) => photo.id === expandedPhotoId);

  return (
    <main className="min-h-screen bg-[#f4f7ed] px-4 py-10 text-[#193c2b] sm:px-6 sm:py-12">
      <article className="mx-auto max-w-6xl">
        <Link
          className="text-sm font-semibold text-[#3e7b52]"
          to={gardenPath(data ?? { id: reference })}
        >
          ← Volver a la ficha
        </Link>
        {garden.isPending && (
          <p className="mt-8" role="status">
            Cargando historial…
          </p>
        )}
        {garden.isError && (
          <p className="mt-8 text-red-700" role="alert">
            No se ha podido cargar el historial del jardín.
          </p>
        )}
        {data && (
          <>
            <header className="mt-7 max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5e8957]">
                Historial visual
              </p>
              <h1 className="garden-display mt-3 text-4xl font-semibold sm:text-5xl">
                La evolución de {data.name}
              </h1>
              <p className="mt-4 text-lg leading-8 text-[#526b59]">
                Compara el primer registro con el más reciente y recorre todas las fotografías en
                orden cronológico.
              </p>
            </header>

            {before && after && before.id !== after.id ? (
              <section
                className="garden-card mt-10 rounded-[2rem] p-5 sm:p-8"
                aria-labelledby="comparison-title"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#5e8957]">
                      Antes / después
                    </p>
                    <h2
                      className="garden-display mt-2 text-3xl font-semibold"
                      id="comparison-title"
                    >
                      Dos momentos, un mismo jardín
                    </h2>
                  </div>
                  <p className="text-sm text-[#687d6d]">Desliza para comparar</p>
                </div>
                <div className="relative mt-6 aspect-[16/9] overflow-hidden rounded-2xl bg-[#dce8d7]">
                  <img
                    alt={`Estado inicial, ${formatPhotoDate(before.takenOn)}`}
                    className="absolute inset-0 h-full w-full object-cover"
                    src={before.url}
                  />
                  <img
                    alt={`Estado más reciente, ${formatPhotoDate(after.takenOn)}`}
                    className="absolute inset-0 h-full w-full object-cover"
                    src={after.url}
                    style={{ clipPath: `inset(0 ${100 - comparison}% 0 0)` }}
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-y-0 w-0.5 bg-white shadow-lg"
                    style={{ left: `${comparison}%` }}
                  />
                  <span className="absolute bottom-3 left-3 rounded-full bg-[#173b2a]/85 px-3 py-1.5 text-xs font-bold text-white">
                    Después · {formatPhotoDate(after.takenOn)}
                  </span>
                  <span className="absolute bottom-3 right-3 rounded-full bg-[#173b2a]/85 px-3 py-1.5 text-xs font-bold text-white">
                    Antes · {formatPhotoDate(before.takenOn)}
                  </span>
                </div>
                <label className="mt-5 block text-sm font-semibold text-[#315642]">
                  Porcentaje visible de la fotografía más reciente: {comparison}%
                  <input
                    aria-label="Comparar antes y después"
                    className="mt-3 w-full accent-[#3e7b52]"
                    max="100"
                    min="0"
                    onChange={(event) => setComparison(Number(event.target.value))}
                    type="range"
                    value={comparison}
                  />
                </label>
              </section>
            ) : (
              <section className="garden-card mt-10 rounded-[2rem] p-8 text-center">
                <h2 className="garden-display text-2xl font-semibold">
                  El historial está empezando
                </h2>
                <p className="mt-3 text-[#607466]">
                  Se necesitan al menos dos fotografías para mostrar la comparación antes y después.
                </p>
              </section>
            )}

            <section className="mt-14" aria-labelledby="timeline-title">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="garden-display text-3xl font-semibold" id="timeline-title">
                  Línea temporal
                </h2>
                <span className="text-sm text-[#687d6d]">
                  {photos.length} fotografía{photos.length === 1 ? '' : 's'}
                </span>
              </div>
              {photos.length > 0 ? (
                <ol className="relative mt-7 space-y-6 border-l-2 border-[#b8ceb2] pl-7 sm:pl-10">
                  {photos.map((photo, index) => (
                    <li className="relative" key={photo.id}>
                      <span
                        aria-hidden="true"
                        className="absolute -left-[2.15rem] top-7 h-4 w-4 rounded-full border-4 border-[#f4f7ed] bg-[#4f8b62] sm:-left-[2.9rem]"
                      />
                      <figure className="garden-card grid overflow-hidden rounded-2xl sm:grid-cols-[minmax(15rem,0.8fr)_1fr]">
                        <button
                          className="cursor-zoom-in"
                          onClick={() => setExpandedPhotoId(photo.id)}
                          type="button"
                        >
                          <img
                            alt={`Fotografía de ${data.name}, ${formatPhotoDate(photo.takenOn)}`}
                            className="aspect-[4/3] h-full w-full bg-[#dce8d7] object-cover"
                            loading="lazy"
                            src={photo.thumbnailUrl}
                          />
                        </button>
                        <figcaption className="flex flex-col justify-center p-5 sm:p-7">
                          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#5e8957]">
                            {index === 0
                              ? 'Primer registro'
                              : index === photos.length - 1
                                ? 'Estado más reciente'
                                : 'Evolución'}
                          </p>
                          <p className="garden-display mt-2 text-2xl font-semibold">
                            {formatPhotoDate(photo.takenOn)}
                          </p>
                          <button
                            className="mt-4 w-fit text-sm font-bold text-[#3e7b52] underline underline-offset-4"
                            onClick={() => setExpandedPhotoId(photo.id)}
                            type="button"
                          >
                            Ver a tamaño completo
                          </button>
                        </figcaption>
                      </figure>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="garden-card mt-7 rounded-2xl p-8 text-[#607466]">
                  Todavía no hay fotografías para construir la línea temporal.
                </p>
              )}
            </section>
          </>
        )}
        {data && expandedPhoto && (
          <PhotoLightbox
            alt={`Fotografía de ${data.name}, ${formatPhotoDate(expandedPhoto.takenOn)}`}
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
    </main>
  );
}
