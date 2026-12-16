import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';

import type { GardenPlant } from '../../../shared/contracts/gardens';
import { searchPlants } from '../../api/client';
import { useDebouncedValue } from '../map/useDebouncedValue';
import { PlantPhotoCredit, PlantThumbnail } from './PlantThumbnail';

const rankLabels: Record<string, string> = {
  species: 'Especie',
  subspecies: 'Subespecie',
  variety: 'Variedad',
  hybrid: 'Híbrido',
  genus: 'Género',
  family: 'Familia',
};

type PlantSelectorProps = {
  value: GardenPlant[];
  onChange: (plants: GardenPlant[]) => void;
  max: number;
  excludedTaxonIds?: number[];
  theme?: 'dark' | 'light';
  label?: string;
};

export function PlantSelector({
  value,
  onChange,
  max,
  excludedTaxonIds = [],
  theme = 'light',
  label = 'Plantas del jardín',
}: PlantSelectorProps) {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebouncedValue(query.trim(), 400);
  const search = useQuery({
    queryKey: ['plant-search', debouncedQuery],
    queryFn: ({ signal }) => searchPlants(debouncedQuery, signal),
    enabled: debouncedQuery.length >= 2,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
  const blocked = useMemo(
    () => new Set([...excludedTaxonIds, ...value.map((plant) => plant.taxonId)]),
    [excludedTaxonIds, value],
  );
  const results = (search.data?.data ?? []).filter((plant) => !blocked.has(plant.taxonId));
  const dark = theme === 'dark';

  function addPlant(plant: GardenPlant) {
    if (value.length >= max) return;
    onChange([...value, plant]);
    setQuery('');
  }

  return (
    <fieldset
      className={`rounded-2xl border p-5 ${dark ? 'border-stone-700 bg-stone-900/60' : 'border-[#d5e2cf] bg-white/70'}`}
    >
      <legend className={`px-1 font-semibold ${dark ? 'text-stone-100' : 'text-[#28563b]'}`}>
        {label}
      </legend>
      <p className={`text-sm leading-6 ${dark ? 'text-stone-400' : 'text-[#687d6d]'}`}>
        Busca por nombre común o científico. Los datos taxonómicos proceden de iNaturalist.
      </p>

      {value.length > 0 && (
        <ul className="mt-4 space-y-2" aria-label="Plantas seleccionadas">
          {value.map((plant) => (
            <li
              className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${dark ? 'border-stone-700 bg-stone-950' : 'border-[#cdddbf] bg-[#f7faF3]'}`}
              key={plant.taxonId}
            >
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <PlantThumbnail className="h-14 w-14" plant={plant} />
                <span className="min-w-0">
                  <span
                    className={`block font-semibold ${dark ? 'text-lime-300' : 'text-[#28563b]'}`}
                  >
                    {plant.commonName ?? plant.scientificName}
                  </span>
                  <span
                    className={`block truncate text-sm italic ${dark ? 'text-stone-400' : 'text-[#687d6d]'}`}
                  >
                    {plant.scientificName}
                  </span>
                  <PlantPhotoCredit plant={plant} />
                </span>
              </span>
              <button
                aria-label={`Quitar ${plant.commonName ?? plant.scientificName}`}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold ${dark ? 'border-stone-600 text-stone-300 hover:bg-stone-800' : 'border-[#bfd0b8] text-[#456250] hover:bg-white'}`}
                onClick={() => onChange(value.filter((item) => item.taxonId !== plant.taxonId))}
                type="button"
              >
                Quitar
              </button>
            </li>
          ))}
        </ul>
      )}

      <label className="mt-4 block">
        <span className={`text-sm font-medium ${dark ? 'text-stone-200' : 'text-[#315642]'}`}>
          Añadir planta ({value.length}/{max})
        </span>
        <input
          autoComplete="off"
          className={`mt-2 w-full rounded-xl border px-4 py-3 ${dark ? 'border-stone-700 bg-stone-950 text-stone-100' : 'border-[#bfd0b8] bg-[#fffef8] text-[#193c2b]'}`}
          disabled={value.length >= max}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ej. lavanda, romero, Lavandula…"
          type="search"
          value={query}
        />
      </label>

      {debouncedQuery.length >= 2 && search.isPending && (
        <p className="mt-3 text-sm" role="status">
          Buscando en iNaturalist…
        </p>
      )}
      {search.isError && (
        <p className="mt-3 text-sm text-red-500" role="alert">
          No se ha podido consultar el catálogo de plantas.
        </p>
      )}
      {search.isSuccess && debouncedQuery.length >= 2 && results.length === 0 && (
        <p className={`mt-3 text-sm ${dark ? 'text-stone-400' : 'text-[#687d6d]'}`}>
          No hay más coincidencias para añadir.
        </p>
      )}
      {results.length > 0 && (
        <ul
          aria-label="Resultados de plantas"
          className={`mt-3 max-h-80 overflow-y-auto rounded-xl border ${dark ? 'border-stone-700' : 'border-[#cdddbf]'}`}
        >
          {results.map((plant) => (
            <li
              className={
                dark
                  ? 'border-b border-stone-800 last:border-0'
                  : 'border-b border-[#e1eadc] last:border-0'
              }
              key={plant.taxonId}
            >
              <button
                className={`flex w-full items-center gap-3 px-4 py-3 text-left transition ${dark ? 'hover:bg-stone-800' : 'hover:bg-[#f1f7ed]'}`}
                onClick={() => addPlant(plant)}
                type="button"
              >
                <PlantThumbnail className="h-14 w-14" plant={plant} />
                <span className="min-w-0">
                  <span
                    className={`block font-semibold ${dark ? 'text-lime-300' : 'text-[#28563b]'}`}
                  >
                    {plant.commonName ?? plant.scientificName}
                  </span>
                  <span
                    className={`mt-0.5 block text-sm ${dark ? 'text-stone-400' : 'text-[#687d6d]'}`}
                  >
                    <i>{plant.scientificName}</i>
                    {' · '}
                    {rankLabels[plant.rank] ?? plant.rank}
                    {plant.family ? ` · ${plant.family}` : ''}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p className={`mt-3 text-xs ${dark ? 'text-stone-500' : 'text-[#718075]'}`}>
        Catálogo y taxonomía de{' '}
        <a
          className="underline"
          href="https://www.inaturalist.org"
          rel="noreferrer"
          target="_blank"
        >
          iNaturalist
        </a>
        .
      </p>
    </fieldset>
  );
}
