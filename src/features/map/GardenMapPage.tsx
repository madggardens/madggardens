import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import type { GardenStatus } from '../../../shared/contracts/gardens';
import { getGarden, getGardens } from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { useGardenVisit } from '../achievements/useAchievements';
import { GardenDetailCard } from './GardenDetailCard';
import { GardenMap } from './GardenMap';
import { initialMadridBounds } from './map-config';
import { useDebouncedValue } from './useDebouncedValue';

type Bounds = [number, number, number, number];

const statusOptions: { value: GardenStatus | ''; label: string }[] = [
  { value: '', label: 'Todos' },
  { value: 'vacio', label: 'Vacío' },
  { value: 'en_proceso', label: 'En proceso' },
  { value: 'plantado', label: 'Plantado' },
  { value: 'exuberante', label: 'Exuberante' },
];

function isQueryableBounds([minLongitude, minLatitude, maxLongitude, maxLatitude]: Bounds) {
  return maxLongitude - minLongitude <= 0.5 && maxLatitude - minLatitude <= 0.5;
}

type GardenStatusFilterProps = {
  compact?: boolean;
  id: string;
  onChange: (status: GardenStatus | '') => void;
  value: GardenStatus | '';
};

function GardenStatusFilter({ compact = false, id, onChange, value }: GardenStatusFilterProps) {
  return (
    <label
      className={`inline-flex min-h-11 items-center rounded-full border border-[#b8ceb2] bg-[#fffef8]/95 py-0.5 text-[#315642] shadow-sm backdrop-blur transition focus-within:border-[#5f965f] focus-within:ring-2 focus-within:ring-[#8eb99a]/30 hover:border-[#8eaf87] ${compact ? 'gap-1 pl-2 pr-1' : 'gap-2 pl-3 pr-2'}`}
    >
      <svg
        aria-hidden="true"
        className={`h-4 w-4 shrink-0 ${compact ? 'max-[340px]:hidden' : ''}`}
        fill="none"
        viewBox="0 0 24 24"
      >
        <path
          d="M4 6h16M7 12h10M10 18h4"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="2"
        />
      </svg>
      <span className={compact ? 'sr-only' : 'text-sm font-medium text-[#587060]'}>Estado</span>
      <span className="relative">
        <select
          aria-label="Filtrar por estado"
          className={`min-h-10 cursor-pointer appearance-none rounded-full bg-transparent py-2 pl-1 text-sm font-bold text-[#234b34] outline-none ${compact ? 'pr-5' : 'pr-6'}`}
          id={id}
          onChange={(event) => onChange(event.target.value as GardenStatus | '')}
          value={value}
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute right-0.5 top-1/2 h-4 w-4 -translate-y-1/2"
          fill="none"
          viewBox="0 0 24 24"
        >
          <path
            d="m7 10 5 5 5-5"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
          />
        </svg>
      </span>
    </label>
  );
}

export function GardenMapPage() {
  const { session, isLoading: isAuthLoading } = useAuth();
  const [bounds, setBounds] = useState<Bounds>(initialMadridBounds);
  const [status, setStatus] = useState<GardenStatus | ''>('');
  const [selectedGardenId, setSelectedGardenId] = useState<string | null>(null);
  const detailPanelRef = useRef<HTMLElement>(null);
  const mapWrapperRef = useRef<HTMLDivElement>(null);
  const debouncedBounds = useDebouncedValue(bounds, 350);
  const queryable = isQueryableBounds(debouncedBounds);
  const roundedBounds = useMemo(
    () => debouncedBounds.map((coordinate) => Number(coordinate.toFixed(6))) as Bounds,
    [debouncedBounds],
  );
  const gardens = useQuery({
    queryKey: ['gardens', roundedBounds, status, session?.access_token],
    queryFn: ({ signal }) =>
      getGardens({
        accessToken: session!.access_token,
        bounds: roundedBounds,
        status: status || undefined,
        signal,
      }),
    enabled: queryable && Boolean(session?.access_token),
    placeholderData: keepPreviousData,
  });
  const detail = useQuery({
    queryKey: ['garden', selectedGardenId, session?.access_token],
    queryFn: ({ signal }) =>
      getGarden(selectedGardenId!, { accessToken: session!.access_token, signal }),
    enabled: Boolean(selectedGardenId && session?.access_token),
    retry: false,
  });
  useGardenVisit(selectedGardenId ?? undefined, detail.data?.data.moderation === 'aprobado');

  useEffect(() => {
    if (detail.data && selectedGardenId) detailPanelRef.current?.focus();
  }, [detail.data, selectedGardenId]);

  const closeDetail = useCallback(() => {
    setSelectedGardenId(null);
    requestAnimationFrame(() =>
      mapWrapperRef.current?.querySelector<HTMLElement>('.leaflet-container')?.focus(),
    );
  }, []);

  useEffect(() => {
    if (!selectedGardenId) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') closeDetail();
    }

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [closeDetail, selectedGardenId]);

  function changeStatus(nextStatus: GardenStatus | '') {
    setStatus(nextStatus);
    if (selectedGardenId) closeDetail();
  }

  return (
    <section
      className="mx-auto w-full max-w-[112rem] px-2 pb-10 sm:mt-8 sm:px-6 sm:pb-12 lg:px-8 xl:px-10 2xl:px-12"
      aria-labelledby="map-title"
    >
      <div className="mb-4 hidden items-end justify-between gap-4 sm:flex">
        <h2 className="garden-display text-3xl font-semibold text-[#193f2c]" id="map-title">
          Mapa de jardines
        </h2>
        <GardenStatusFilter id="garden-status-filter" onChange={changeStatus} value={status} />
      </div>

      {!queryable && (
        <p className="mb-3 rounded-xl border border-amber-800 bg-amber-950/50 px-4 py-3 text-sm text-amber-200">
          Acerca el mapa para consultar un área más pequeña.
        </p>
      )}
      {gardens.isError && (
        <div
          className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-900 bg-red-950/50 px-4 py-3 text-sm text-red-200"
          role="alert"
        >
          <span>No se han podido cargar los jardines de esta zona.</span>
          <button
            className="font-semibold underline"
            onClick={() => void gardens.refetch()}
            type="button"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="garden-card relative overflow-hidden rounded-[2rem]">
        <div
          className="relative h-[clamp(28rem,calc(100dvh-9rem),36rem)] lg:h-[clamp(34rem,calc(100dvh-13rem),56rem)]"
          ref={mapWrapperRef}
        >
          <GardenMap
            gardens={gardens.data?.data ?? []}
            mobileControls={
              <GardenStatusFilter
                compact
                id="garden-status-filter-mobile"
                onChange={changeStatus}
                value={status}
              />
            }
            onBoundsChange={setBounds}
            onSelectGarden={setSelectedGardenId}
            selectedGardenId={selectedGardenId}
          />
          {!isAuthLoading && session && (
            <Link
              aria-label="Añadir un jardín"
              className="absolute bottom-3 left-1/2 z-[500] inline-flex min-h-11 -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#2f6946] bg-[#3e7b52] px-3 py-2 text-sm font-bold text-white shadow-lg shadow-[#173825]/20 transition hover:-translate-y-0.5 hover:bg-[#326b45] hover:shadow-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:translate-y-0 sm:bottom-5 sm:left-5 sm:min-h-12 sm:translate-x-0 sm:gap-2 sm:px-5 sm:py-2.5 sm:text-base sm:shadow-xl sm:shadow-[#173825]/25 sm:hover:shadow-2xl"
              to="/gardens/new"
            >
              <span
                aria-hidden="true"
                className="grid h-6 w-6 place-items-center rounded-full bg-white/15 text-lg font-medium leading-none sm:h-7 sm:w-7 sm:text-xl"
              >
                +
              </span>
              <span className="sm:hidden">Jardín</span>
              <span className="hidden sm:inline">Añadir jardín</span>
            </Link>
          )}
          {!isAuthLoading && !session && (
            <div className="absolute inset-0 z-[550] grid place-items-center bg-[#173825]/35 p-5 backdrop-blur-[2px]">
              <section className="max-w-md rounded-[1.75rem] border border-white/70 bg-[#fffef8]/95 p-7 text-center shadow-2xl shadow-[#173825]/25">
                <span
                  aria-hidden="true"
                  className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-[#e5f0df] text-2xl"
                >
                  🌿
                </span>
                <h3 className="garden-display mt-4 text-2xl font-semibold text-[#193f2c]">
                  Descubre los jardines de Madrid
                </h3>
                <p className="mt-3 leading-7 text-[#587060]">
                  Crea una cuenta gratuita para ver las ubicaciones, conocer sus necesidades y
                  colaborar en su cuidado.
                </p>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
                  <Link
                    className="rounded-xl bg-[#3e7b52] px-5 py-3 font-semibold text-white shadow-sm transition hover:bg-[#326b45]"
                    to="/registro"
                  >
                    Crear una cuenta
                  </Link>
                  <Link
                    className="rounded-xl border border-[#9fbe97] bg-white px-5 py-3 font-semibold text-[#315642] transition hover:bg-[#f1f7ed]"
                    to="/acceso"
                  >
                    Ya tengo cuenta
                  </Link>
                </div>
              </section>
            </div>
          )}
          {gardens.isFetching && (
            <p
              className="absolute left-3 top-3 z-[500] rounded-full bg-[#fffef8]/95 px-3 py-2 text-xs font-medium text-[#315642] shadow"
              role="status"
            >
              Actualizando jardines…
            </p>
          )}
        </div>

        {selectedGardenId && (
          <aside
            aria-busy={detail.isPending}
            aria-label="Detalle del jardín seleccionado"
            aria-live="polite"
            className="garden-detail-sheet absolute inset-x-2 bottom-2 z-[600] max-h-[72%] overflow-y-auto rounded-[1.5rem] border border-[#cbdcc4] bg-[#f7f7e9]/95 p-4 shadow-2xl shadow-[#173825]/25 backdrop-blur-md sm:inset-x-5 sm:bottom-5 sm:rounded-[1.75rem] sm:p-6 lg:inset-y-4 lg:left-auto lg:right-4 lg:max-h-none lg:w-[clamp(26.25rem,42vw,42.5rem)] lg:p-7"
            ref={detailPanelRef}
            tabIndex={-1}
          >
            <button
              aria-label="Cerrar detalle y volver al mapa"
              className="sticky top-0 z-10 ml-auto grid h-11 w-11 place-items-center rounded-full border border-[#bfd2b7] bg-white/95 text-xl text-[#315642] shadow-sm backdrop-blur transition hover:border-[#79a475] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3e7b52]"
              onClick={closeDetail}
              type="button"
            >
              <span aria-hidden="true">×</span>
            </button>
            {detail.isPending && (
              <div className="grid min-h-56 place-items-center text-[#587060]" role="status">
                Cargando detalle…
              </div>
            )}
            {detail.isError && (
              <div
                className="mt-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-700"
                role="alert"
              >
                No se ha podido abrir este jardín.
              </div>
            )}
            {detail.data && <GardenDetailCard compact garden={detail.data.data} />}
          </aside>
        )}
      </div>

      {(gardens.data?.data.length ?? 0) > 0 && (
        <section
          aria-labelledby="map-results-title"
          className="garden-card mt-5 rounded-[1.5rem] p-5"
        >
          <div className="flex items-baseline justify-between gap-4">
            <h3 className="font-semibold text-[#234b34]" id="map-results-title">
              Resultados del mapa
            </h3>
            <p className="text-sm text-[#718075]">
              {gardens.data!.data.length}{' '}
              {gardens.data!.data.length === 1 ? 'jardín visible' : 'jardines visibles'}
            </p>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {gardens.data!.data.map((garden) => (
              <li key={garden.id}>
                <button
                  aria-current={selectedGardenId === garden.id ? 'true' : undefined}
                  className="w-full rounded-2xl border border-[#d5e2cf] bg-[#f9faF2] px-4 py-3 text-left transition hover:-translate-y-0.5 hover:border-[#7fac75] hover:bg-white hover:shadow-md aria-[current=true]:border-[#5f965f] aria-[current=true]:bg-[#e4f0dc]"
                  onClick={() => setSelectedGardenId(garden.id)}
                  type="button"
                >
                  <span className="block font-semibold text-[#244b35]">{garden.name}</span>
                  <span className="mt-1 block text-sm text-[#708074]">
                    {statusOptions.find((option) => option.value === garden.status)?.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {gardens.data?.data.length === 0 && !gardens.isPending && !gardens.isError && queryable && (
        <p className="mt-4 text-center text-sm text-stone-400">
          No hay jardines aprobados en esta zona con el filtro seleccionado.
        </p>
      )}
    </section>
  );
}
