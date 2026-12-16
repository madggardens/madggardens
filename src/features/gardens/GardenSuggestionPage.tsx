import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { Link, useNavigate, useParams } from 'react-router-dom';

import {
  MAX_GARDEN_PHOTOS,
  MAX_GARDEN_PLANTS,
  MAX_SUGGESTION_PHOTOS,
  type GardenNeed,
  type GardenPlant,
  type GardenStatus,
} from '../../../shared/contracts/gardens';
import { createGardenSuggestion, getGarden, signGardenUpload } from '../../api/client';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
import { useOnlineStatus } from '../connectivity/useOnlineStatus';
import { MapCreditsLink } from '../map/MapCreditsLink';
import { mapAttribution, mapTileUrl } from '../map/map-config';
import { GardenNeedsSelector } from './GardenNeedsSelector';
import { isWithinMadridBoundingBox } from './location-validation';
import { PlantSelector } from './PlantSelector';
import { PhotoPicker } from './PhotoPicker';

type Coordinates = [longitude: number, latitude: number];

function LocationPicker({
  value,
  onChange,
}: {
  value: Coordinates;
  onChange: (value: Coordinates) => void;
}) {
  useMapEvents({ click: (event) => onChange([event.latlng.lng, event.latlng.lat]) });
  return <Marker position={[value[1], value[0]]} />;
}

function ChangeSection({
  checked,
  label,
  onChange,
  children,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[#d5e2cf] bg-white/70 p-5">
      <label className="flex items-start gap-3 font-semibold text-[#28563b]">
        <input
          checked={checked}
          className="mt-1 h-4 w-4 accent-[#3e7b52]"
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
        />
        {label}
      </label>
      {checked && <div className="mt-4">{children}</div>}
    </section>
  );
}

function SuggestionForm({ gardenId }: { gardenId: string }) {
  const { session } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isOnline = useOnlineStatus();
  const garden = useQuery({
    queryKey: ['garden', gardenId, session?.access_token],
    queryFn: ({ signal }) => getGarden(gardenId, { accessToken: session!.access_token, signal }),
    enabled: Boolean(session?.access_token),
    retry: false,
  });
  const [changeName, setChangeName] = useState(false);
  const [changeDescription, setChangeDescription] = useState(false);
  const [changeStatus, setChangeStatus] = useState(false);
  const [changeLocation, setChangeLocation] = useState(false);
  const [changeNeeds, setChangeNeeds] = useState(false);
  const [changePlants, setChangePlants] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<GardenStatus>('en_proceso');
  const [location, setLocation] = useState<Coordinates>([-3.7038, 40.4168]);
  const [needs, setNeeds] = useState<GardenNeed[]>([]);
  const [plants, setPlants] = useState<GardenPlant[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [photoDates, setPhotoDates] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const currentPhotoCount = garden.data?.data.photos.length ?? 0;
  const availableSuggestionPhotos = Math.min(
    MAX_SUGGESTION_PHOTOS,
    Math.max(0, MAX_GARDEN_PHOTOS - currentPhotoCount),
  );

  function initialise(field: 'name' | 'description' | 'status' | 'location' | 'needs' | 'plants') {
    if (!garden.data) return;
    const current = garden.data.data;
    if (field === 'name') setName(current.name);
    if (field === 'description') setDescription(current.description ?? '');
    if (field === 'status') setStatus(current.status);
    if (field === 'location') setLocation(current.location.coordinates);
    if (field === 'needs') setNeeds(current.needs);
    if (field === 'plants') setPlants(current.plants);
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!session || !garden.data) return;
    setError(undefined);
    if (!isOnline) {
      setError('Recupera la conexión antes de enviar la sugerencia.');
      return;
    }
    if (
      !changeName &&
      !changeDescription &&
      !changeStatus &&
      !changeLocation &&
      !changeNeeds &&
      !changePlants &&
      files.length === 0
    ) {
      setError('Selecciona al menos un campo o añade alguna fotografía.');
      return;
    }
    if (changeName && !name.trim()) {
      setError('El nombre propuesto no puede estar vacío.');
      return;
    }
    if (changeLocation && !isWithinMadridBoundingBox(location)) {
      setError('La ubicación propuesta debe estar dentro de Madrid.');
      return;
    }
    if (files.length > availableSuggestionPhotos) {
      setError(`Este jardín admite ${availableSuggestionPhotos} fotografías más.`);
      return;
    }
    if (photoDates.length !== files.length || photoDates.some((date) => !date)) {
      setError('Indica la fecha de cada fotografía.');
      return;
    }
    if (
      files.some(
        (file) =>
          !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
          file.size > 10 * 1024 * 1024,
      )
    ) {
      setError('Las fotografías deben ser JPEG, PNG o WebP y ocupar como máximo 10 MiB.');
      return;
    }

    setIsSaving(true);
    try {
      const photoIds: string[] = [];
      for (const [index, file] of files.entries()) {
        const reservation = await signGardenUpload(
          {
            fileName: file.name,
            mimeType: file.type as 'image/jpeg' | 'image/png' | 'image/webp',
            sizeBytes: file.size,
            takenOn: photoDates[index],
          },
          session.access_token,
        );
        const uploaded = await supabase.storage
          .from('garden-originals')
          .uploadToSignedUrl(reservation.data.path, reservation.data.token, file, {
            contentType: file.type,
          });
        if (uploaded.error) throw uploaded.error;
        photoIds.push(reservation.data.photoId);
      }
      const result = await createGardenSuggestion(
        gardenId,
        {
          ...(changeName ? { name: name.trim() } : {}),
          ...(changeDescription ? { description: description.trim() || null } : {}),
          ...(changeStatus ? { status } : {}),
          ...(changeLocation
            ? { location: { type: 'Point' as const, coordinates: location } }
            : {}),
          ...(changeNeeds ? { needs } : {}),
          ...(changePlants ? { plants } : {}),
          photoIds,
        },
        session.access_token,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['my-suggestions'] }),
        queryClient.invalidateQueries({ queryKey: ['review-suggestions'] }),
      ]);
      navigate(`/suggestions/${result.data.id}`, { replace: true });
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : 'No se ha podido enviar la sugerencia.',
      );
      setIsSaving(false);
    }
  }

  if (garden.isPending) return <p role="status">Cargando jardín…</p>;
  if (garden.isError || !garden.data)
    return <p role="alert">No se ha encontrado el jardín o todavía no es público.</p>;

  return (
    <form className="mt-8 space-y-5" onSubmit={(event) => void handleSubmit(event)}>
      <p className="rounded-2xl border border-[#cdddbf] bg-[#eef5e8] p-4 text-sm leading-6 text-[#456250]">
        Marca únicamente los campos que quieras cambiar. La persona responsable podrá comparar el
        valor actual con tu propuesta antes de aprobarla.
      </p>
      <ChangeSection
        checked={changeName}
        label="Cambiar el nombre"
        onChange={(checked) => {
          setChangeName(checked);
          if (checked) initialise('name');
        }}
      >
        <input
          className="w-full rounded-xl border border-[#bfd0b8] bg-[#fffef8] px-4 py-3"
          maxLength={120}
          onChange={(event) => setName(event.target.value)}
          value={name}
        />
      </ChangeSection>
      <ChangeSection
        checked={changeDescription}
        label="Cambiar la descripción"
        onChange={(checked) => {
          setChangeDescription(checked);
          if (checked) initialise('description');
        }}
      >
        <textarea
          className="min-h-36 w-full rounded-xl border border-[#bfd0b8] bg-[#fffef8] px-4 py-3"
          maxLength={2000}
          onChange={(event) => setDescription(event.target.value)}
          value={description}
        />
      </ChangeSection>
      <ChangeSection
        checked={changeStatus}
        label="Cambiar el estado del jardín"
        onChange={(checked) => {
          setChangeStatus(checked);
          if (checked) initialise('status');
        }}
      >
        <select
          className="w-full rounded-xl border border-[#bfd0b8] bg-[#fffef8] px-4 py-3"
          onChange={(event) => setStatus(event.target.value as GardenStatus)}
          value={status}
        >
          <option value="vacio">Vacío</option>
          <option value="en_proceso">En proceso</option>
          <option value="plantado">Plantado</option>
          <option value="exuberante">Exuberante</option>
        </select>
      </ChangeSection>
      <ChangeSection
        checked={changeLocation}
        label="Corregir la ubicación"
        onChange={(checked) => {
          setChangeLocation(checked);
          if (checked) initialise('location');
        }}
      >
        <p className="mb-3 text-sm text-[#687d6d]">Haz clic en el punto correcto del mapa.</p>
        <div
          aria-label="Ubicación propuesta"
          className="relative h-80 overflow-hidden rounded-2xl border border-[#bfd0b8]"
          role="region"
        >
          <MapContainer
            attributionControl={false}
            center={[location[1], location[0]]}
            className="h-full w-full"
            scrollWheelZoom
            zoom={16}
          >
            <TileLayer attribution={mapAttribution} url={mapTileUrl} />
            <LocationPicker onChange={setLocation} value={location} />
          </MapContainer>
          <MapCreditsLink />
        </div>
      </ChangeSection>
      <ChangeSection
        checked={changeNeeds}
        label="Actualizar las necesidades"
        onChange={(checked) => {
          setChangeNeeds(checked);
          if (checked) initialise('needs');
        }}
      >
        <GardenNeedsSelector onChange={setNeeds} value={needs} />
      </ChangeSection>
      <ChangeSection
        checked={changePlants}
        label="Actualizar el listado completo de plantas"
        onChange={(checked) => {
          setChangePlants(checked);
          if (checked) initialise('plants');
        }}
      >
        <PlantSelector
          label="Plantas propuestas"
          max={MAX_GARDEN_PLANTS}
          onChange={setPlants}
          value={plants}
        />
      </ChangeSection>
      <section className="rounded-2xl border border-[#d5e2cf] bg-white/70 p-5">
        <PhotoPicker
          dates={photoDates}
          disabled={availableSuggestionPhotos === 0}
          files={files}
          helperText={`Puedes añadir hasta ${availableSuggestionPhotos}. Las fotografías anteriores se conservarán.`}
          inputLabel="Añadir fotografías"
          label="Añadir fotografías al historial"
          max={availableSuggestionPhotos}
          onChange={(nextFiles, nextDates) => {
            setFiles(nextFiles);
            setPhotoDates(nextDates);
          }}
        />
      </section>
      {error && (
        <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700" role="alert">
          {error}
        </p>
      )}
      <button
        className="rounded-xl bg-[#3e7b52] px-6 py-3 font-semibold text-white disabled:opacity-50"
        disabled={isSaving || !isOnline}
        type="submit"
      >
        {isSaving ? 'Enviando…' : 'Enviar sugerencia'}
      </button>
    </form>
  );
}

export function GardenSuggestionPage() {
  const { id = '' } = useParams();
  return (
    <main className="min-h-screen bg-[#f4f7ed] px-6 py-12 text-[#193c2b]">
      <section className="mx-auto max-w-3xl">
        <Link className="text-sm font-semibold text-[#3e7b52]" to={`/gardens/${id}`}>
          ← Volver al jardín
        </Link>
        <h1 className="garden-display mt-6 text-4xl font-semibold">Sugerir cambios</h1>
        <p className="mt-3 leading-7 text-[#687d6d]">
          Actualiza cualquier dato que haya cambiado o aporta nuevas fotografías para documentar la
          evolución del jardín.
        </p>
        <SuggestionForm gardenId={id} />
      </section>
    </main>
  );
}
