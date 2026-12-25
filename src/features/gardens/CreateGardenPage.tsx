import { divIcon } from 'leaflet';
import type { Map as LeafletMap } from 'leaflet';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { MapCreditsLink } from '../map/MapCreditsLink';
import { Link, useNavigate } from 'react-router-dom';

import {
  MAX_GARDEN_PLANTS,
  type GardenNeed,
  type GardenStatus,
} from '../../../shared/contracts/gardens';
import { createGarden, signGardenUpload } from '../../api/client';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../auth/useAuth';
import { useOnlineStatus } from '../connectivity/useOnlineStatus';
import { mapAttribution, mapMaxNativeZoom, mapTileUrl, madridCentre } from '../map/map-config';
import { isWithinMadridBoundingBox } from './location-validation';
import { PlantSelector } from './PlantSelector';
import { GardenNeedsSelector } from './GardenNeedsSelector';
import { PhotoPicker } from './PhotoPicker';
import { usePlantRecognition } from './usePlantRecognition';

type Coordinates = [longitude: number, latitude: number];

const locationMarkerIcon = divIcon({
  className: 'garden-location-marker-icon',
  html: `
    <svg aria-hidden="true" viewBox="0 0 38 46" xmlns="http://www.w3.org/2000/svg">
      <path d="M19 44S4 28.5 4 17a15 15 0 1 1 30 0C34 28.5 19 44 19 44Z" fill="#3e7b52" stroke="#fffef8" stroke-width="3" />
      <circle cx="19" cy="17" r="5.5" fill="#fffef8" />
    </svg>
  `,
  iconAnchor: [19, 44],
  iconSize: [38, 46],
});

function LocationPicker({
  value,
  onChange,
}: {
  value: Coordinates | null;
  onChange: (value: Coordinates) => void;
}) {
  useMapEvents({
    click(event) {
      onChange([event.latlng.lng, event.latlng.lat]);
    },
  });

  return value ? (
    <Marker
      alt="Ubicación seleccionada"
      icon={locationMarkerIcon}
      position={[value[1], value[0]]}
    />
  ) : null;
}

function locationErrorMessage(error: GeolocationPositionError) {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return 'No has permitido acceder a tu ubicación. Puedes activarla en los ajustes del navegador.';
    case error.POSITION_UNAVAILABLE:
      return 'No hemos podido determinar tu ubicación. Comprueba que la ubicación del dispositivo esté activa.';
    case error.TIMEOUT:
      return 'La ubicación está tardando demasiado. Inténtalo de nuevo en un lugar con mejor cobertura.';
    default:
      return 'No hemos podido obtener tu ubicación. Inténtalo de nuevo.';
  }
}

const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp'];

export function CreateGardenPage() {
  const { session } = useAuth();
  const isOnline = useOnlineStatus();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<GardenStatus>('vacio');
  const { plants, setPlants, isRecognizing, recognize } = usePlantRecognition(
    [],
    session?.access_token,
  );
  const [needs, setNeeds] = useState<GardenNeed[]>([]);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const [locationState, setLocationState] = useState<'idle' | 'loading' | 'success' | 'error'>(
    'idle',
  );
  const [locationMessage, setLocationMessage] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [photoDates, setPhotoDates] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const locationFieldRef = useRef<HTMLFieldSetElement>(null);
  const locationMapRef = useRef<LeafletMap>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const preparedSubmission = useRef<{
    signature: string;
    photoIds: string[];
    idempotencyKey: string;
  } | null>(null);

  function showError(message: string, target?: HTMLElement | null) {
    setError(message);
    requestAnimationFrame(() => (target ?? errorRef.current)?.focus());
  }

  function requestCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationState('error');
      setLocationMessage('Este navegador no permite obtener tu ubicación.');
      return;
    }

    setLocationState('loading');
    setLocationMessage('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const nextLocation: Coordinates = [coords.longitude, coords.latitude];
        setLocation(nextLocation);
        setLocationState('success');
        setLocationMessage(
          `Ubicación encontrada con una precisión aproximada de ${Math.round(coords.accuracy)} metros. Puedes ajustar el punto tocando el mapa.`,
        );
        locationMapRef.current?.flyTo(
          [coords.latitude, coords.longitude],
          Math.max(locationMapRef.current.getZoom(), 16),
          { duration: 0.8 },
        );
      },
      (locationError) => {
        setLocationState('error');
        setLocationMessage(locationErrorMessage(locationError));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 60_000,
        timeout: 15_000,
      },
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!isOnline) {
      showError('Recupera la conexión antes de enviar la propuesta.');
      return;
    }
    if (!name.trim()) {
      showError('Introduce un nombre para el jardín.', nameInputRef.current);
      return;
    }
    if (!session || !location) {
      showError('Selecciona una ubicación en el mapa.', locationFieldRef.current);
      return;
    }
    if (!isWithinMadridBoundingBox(location)) {
      showError(
        'El punto está fuera del área aproximada de Madrid. Selecciona otra ubicación.',
        locationFieldRef.current,
      );
      return;
    }
    if (files.length < 1 || files.length > 5) {
      showError('Selecciona entre 1 y 5 fotografías.', fileInputRef.current);
      return;
    }
    if (photoDates.length !== files.length || photoDates.some((date) => !date)) {
      showError('Indica la fecha de cada fotografía.', fileInputRef.current);
      return;
    }
    if (files.some((file) => !acceptedTypes.includes(file.type) || file.size > 10 * 1024 * 1024)) {
      showError(
        'Las fotografías deben ser JPEG, PNG o WebP y ocupar como máximo 10 MiB.',
        fileInputRef.current,
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const submissionSignature = JSON.stringify({
        name,
        description,
        status,
        plants,
        needs,
        location,
        files: files.map(({ name: fileName, size, type, lastModified }) => ({
          fileName,
          size,
          type,
          lastModified,
        })),
        photoDates,
      });
      let prepared = preparedSubmission.current;

      if (!prepared || prepared.signature !== submissionSignature) {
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
          const { error: uploadError } = await supabase.storage
            .from('garden-originals')
            .uploadToSignedUrl(reservation.data.path, reservation.data.token, file, {
              contentType: file.type,
            });
          if (uploadError) throw uploadError;
          photoIds.push(reservation.data.photoId);
        }
        prepared = {
          signature: submissionSignature,
          photoIds,
          idempotencyKey: crypto.randomUUID(),
        };
        preparedSubmission.current = prepared;
      }

      const result = await createGarden(
        {
          name,
          description: description.trim() || null,
          location: { type: 'Point', coordinates: location },
          status,
          photoIds: prepared.photoIds,
          plants,
          needs,
        },
        session.access_token,
        prepared.idempotencyKey,
      );
      navigate(`/gardens/${result.data.id}`, { replace: true });
    } catch (submissionError) {
      showError(
        submissionError instanceof Error
          ? submissionError.message
          : 'No se ha podido crear la propuesta.',
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-stone-950 px-6 py-12 text-stone-100">
      <section className="mx-auto max-w-3xl">
        <Link className="text-sm text-lime-400 hover:text-lime-300" to="/">
          ← Volver al mapa
        </Link>
        <h1 className="mt-6 text-4xl font-semibold">Proponer un jardín</h1>
        <p className="mt-3 text-xs font-medium leading-5 text-stone-400">
          Esta propuesta será revisada por un moderador antes de su publicación.
        </p>

        <form className="mt-8 space-y-6" noValidate onSubmit={(event) => void handleSubmit(event)}>
          <label className="block">
            <span className="text-sm font-medium">Nombre</span>
            <input
              className="mt-2 w-full rounded-xl border border-stone-700 bg-stone-900 px-4 py-3"
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              ref={nameInputRef}
              required
              value={name}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Descripción (opcional)</span>
            <textarea
              className="mt-2 min-h-28 w-full rounded-xl border border-stone-700 bg-stone-900 px-4 py-3"
              maxLength={2000}
              onChange={(event) => setDescription(event.target.value)}
              value={description}
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium">Estado actual</span>
            <select
              className="mt-2 w-full rounded-xl border border-stone-700 bg-stone-900 px-4 py-3"
              onChange={(event) => setStatus(event.target.value as GardenStatus)}
              value={status}
            >
              <option value="vacio">Vacío</option>
              <option value="en_proceso">En proceso</option>
              <option value="plantado">Plantado</option>
              <option value="exuberante">Exuberante</option>
            </select>
          </label>

          <fieldset disabled={isRecognizing || isSubmitting}>
            <PlantSelector max={MAX_GARDEN_PLANTS} onChange={setPlants} value={plants} />
          </fieldset>

          <GardenNeedsSelector onChange={setNeeds} value={needs} />

          <fieldset ref={locationFieldRef} tabIndex={-1}>
            <legend className="text-sm font-medium">Ubicación</legend>
            <p className="mt-1 text-sm text-stone-400">
              Haz clic en el punto exacto. El servidor comprobará que esté en Madrid y a más de 25 m
              de otro jardín.
            </p>
            <div
              aria-label="Seleccionar ubicación del jardín"
              className="relative mt-3 h-80 overflow-hidden rounded-2xl border border-stone-700"
              role="region"
            >
              <MapContainer
                attributionControl={false}
                center={madridCentre}
                className="h-full w-full"
                ref={locationMapRef}
                scrollWheelZoom
                zoom={12}
              >
                <TileLayer
                  attribution={mapAttribution}
                  maxNativeZoom={mapMaxNativeZoom}
                  url={mapTileUrl}
                />
                <LocationPicker onChange={setLocation} value={location} />
              </MapContainer>
              <button
                aria-describedby={locationMessage ? 'create-garden-location-status' : undefined}
                className="absolute right-3 top-3 z-[500] inline-flex min-h-11 items-center gap-2 rounded-full border border-[#b9ceb1] bg-[#fffef8]/95 px-3 py-2.5 text-sm font-bold text-[#28563b] shadow-lg backdrop-blur transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3e7b52] disabled:cursor-wait disabled:opacity-75 sm:px-4"
                disabled={locationState === 'loading'}
                onClick={requestCurrentLocation}
                type="button"
              >
                <span aria-hidden="true">◎</span>
                {locationState === 'loading'
                  ? 'Buscando…'
                  : locationState === 'error'
                    ? 'Reintentar ubicación'
                    : locationState === 'success'
                      ? 'Ubicación actual'
                      : 'Mi ubicación'}
              </button>
              {locationMessage && (
                <p
                  className={
                    locationState === 'error'
                      ? 'absolute right-3 top-16 z-[500] max-w-72 rounded-2xl border border-amber-200 bg-[#fffef8]/95 px-4 py-3 text-xs leading-relaxed text-[#6a5734] shadow-lg backdrop-blur'
                      : 'sr-only'
                  }
                  id="create-garden-location-status"
                  role="status"
                >
                  {locationMessage}
                </p>
              )}
              <MapCreditsLink />
            </div>
            {location && (
              <p
                className={`mt-2 text-sm ${isWithinMadridBoundingBox(location) ? 'text-lime-300' : 'text-amber-300'}`}
                role="status"
              >
                {isWithinMadridBoundingBox(location)
                  ? 'Ubicación dentro del área aproximada de Madrid.'
                  : 'Ubicación fuera del área aproximada de Madrid.'}{' '}
                <span className="text-xs text-stone-400">
                  {location[1].toFixed(6)}, {location[0].toFixed(6)}
                </span>
              </p>
            )}
          </fieldset>

          <PhotoPicker
            camera
            disabled={isSubmitting}
            dates={photoDates}
            recognize={isOnline ? recognize : undefined}
            files={files}
            helperText="JPEG, PNG o WebP; máximo 10 MiB por archivo. Puedes revisarlas y quitarlas antes de enviar."
            inputLabel="Fotografías (1–5)"
            label="Fotografías (1–5)"
            max={5}
            onChange={(nextFiles, nextDates) => {
              setFiles(nextFiles);
              setPhotoDates(nextDates);
            }}
            ref={fileInputRef}
            required
            theme="dark"
          />

          {error && (
            <p
              className="rounded-xl border border-red-900 bg-red-950/60 p-4 text-red-200"
              ref={errorRef}
              role="alert"
              tabIndex={-1}
            >
              {error}
            </p>
          )}
          <button
            className="rounded-xl bg-lime-400 px-6 py-3 font-semibold text-stone-950 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={isSubmitting || isRecognizing || !isOnline}
            type="submit"
          >
            {isSubmitting ? 'Enviando propuesta…' : 'Enviar propuesta'}
          </button>
        </form>
      </section>
    </main>
  );
}
