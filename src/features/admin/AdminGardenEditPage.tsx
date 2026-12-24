import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { Marker as LeafletMarker } from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import { MapCreditsLink } from '../map/MapCreditsLink';
import { Link, useNavigate, useParams } from 'react-router-dom';

import type { GardenStatus } from '../../../shared/contracts/gardens';
import { deleteAdminGarden, getGarden, updateAdminGarden } from '../../api/client';
import { useAuth } from '../auth/useAuth';
import { gardenPath } from '../gardens/garden-path';
import { isWithinMadridBoundingBox } from '../gardens/location-validation';
import { mapAttribution, mapMaxNativeZoom, mapTileUrl } from '../map/map-config';

type Coordinates = [longitude: number, latitude: number];

function DraggableLocationMarker({
  value,
  onChange,
}: {
  value: Coordinates;
  onChange: (value: Coordinates) => void;
}) {
  const markerRef = useRef<LeafletMarker>(null);

  useMapEvents({
    click(event) {
      onChange([event.latlng.lng, event.latlng.lat]);
    },
  });

  return (
    <Marker
      draggable
      eventHandlers={{
        dragend() {
          const point = markerRef.current?.getLatLng();
          if (point) onChange([point.lng, point.lat]);
        },
      }}
      position={[value[1], value[0]]}
      ref={markerRef}
    />
  );
}

export function AdminGardenEditPage() {
  const { id = '' } = useParams();
  const { session } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const garden = useQuery({
    queryKey: ['garden', id, session?.access_token],
    queryFn: ({ signal }) => getGarden(id, { accessToken: session!.access_token, signal }),
    enabled: Boolean(session?.access_token),
    retry: false,
  });
  const [error, setError] = useState<string>();
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [location, setLocation] = useState<Coordinates | null>(null);
  const locationGardenId = useRef<string | undefined>(undefined);

  useEffect(() => {
    const data = garden.data?.data;
    if (data && locationGardenId.current !== data.id) {
      setLocation(data.location.coordinates);
      locationGardenId.current = data.id;
    }
  }, [garden.data?.data]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!session) return;
    setError(undefined);
    const form = new FormData(event.currentTarget as HTMLFormElement);
    const name = String(form.get('name') ?? '');
    const description = String(form.get('description') ?? '');
    const status = String(form.get('status') ?? '') as GardenStatus;
    if (!location) {
      setError('No se ha podido cargar la ubicación del jardín.');
      return;
    }
    if (!isWithinMadridBoundingBox(location)) {
      setError('El punto está fuera del área aproximada de Madrid. Selecciona otra ubicación.');
      return;
    }
    setIsSaving(true);
    try {
      const updated = await updateAdminGarden(
        id,
        {
          name,
          description: description.trim() || null,
          status,
          location: { type: 'Point', coordinates: location },
        },
        session.access_token,
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-gardens'] }),
        queryClient.invalidateQueries({ queryKey: ['gardens'] }),
      ]);
      queryClient.setQueryData(['garden', id, session.access_token], updated);
      if (updated.data.slug) {
        queryClient.setQueryData(['garden', updated.data.slug, session.access_token], updated);
      }
      navigate(gardenPath(updated.data), { replace: true });
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : 'No se ha podido modificar el jardín.',
      );
      setIsSaving(false);
    }
  }

  async function handleDelete() {
    if (!session || !window.confirm('¿Eliminar este jardín? Dejará de aparecer públicamente.')) {
      return;
    }
    setError(undefined);
    setIsDeleting(true);
    try {
      await deleteAdminGarden(id, session.access_token);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-gardens'] }),
        queryClient.invalidateQueries({ queryKey: ['gardens'] }),
      ]);
      navigate('/admin', { replace: true });
    } catch (deleteError) {
      setError(
        deleteError instanceof Error ? deleteError.message : 'No se ha podido eliminar el jardín.',
      );
      setIsDeleting(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#f4f7ed] px-6 py-12 text-[#193c2b]">
      <section className="mx-auto max-w-3xl">
        <Link className="text-sm font-semibold text-[#3e7b52]" to="/admin">
          ← Volver a administración
        </Link>
        <h1 className="garden-display mt-6 text-4xl font-semibold">Modificar jardín</h1>
        {garden.isPending && <p className="mt-8">Cargando jardín…</p>}
        {garden.isError && (
          <p className="mt-8 text-red-700" role="alert">
            No se ha encontrado el jardín o no tienes permisos de administración.
          </p>
        )}
        {garden.data && !garden.data.data.isAdmin && (
          <p className="mt-8 text-red-700" role="alert">
            Solo los administradores pueden utilizar esta pantalla.
          </p>
        )}
        {garden.data?.data.isAdmin && (
          <form
            className="garden-card mt-8 space-y-6 rounded-[2rem] p-7"
            onSubmit={(event) => void handleSubmit(event)}
          >
            <label className="block">
              <span className="text-sm font-semibold">Nombre</span>
              <input
                className="mt-2 w-full rounded-xl border border-[#bfd0b8] bg-[#fffef8] px-4 py-3"
                defaultValue={garden.data.data.name}
                maxLength={120}
                name="name"
                required
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Descripción</span>
              <textarea
                className="mt-2 min-h-36 w-full rounded-xl border border-[#bfd0b8] bg-[#fffef8] px-4 py-3"
                defaultValue={garden.data.data.description ?? ''}
                maxLength={2000}
                name="description"
              />
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Estado</span>
              <select
                className="mt-2 w-full rounded-xl border border-[#bfd0b8] bg-[#fffef8] px-4 py-3"
                defaultValue={garden.data.data.status}
                name="status"
              >
                <option value="vacio">Vacío</option>
                <option value="en_proceso">En proceso</option>
                <option value="plantado">Plantado</option>
                <option value="exuberante">Exuberante</option>
              </select>
            </label>
            <fieldset>
              <legend className="text-sm font-semibold">Ubicación</legend>
              <p className="mt-1 text-sm leading-6 text-[#687d6d]">
                Arrastra el marcador hasta el punto exacto o haz clic en otra zona del mapa. Se
                comprobarán el municipio y la distancia mínima con otros jardines.
              </p>
              {location && (
                <>
                  <div
                    aria-label="Cambiar ubicación del jardín"
                    className="relative mt-3 h-80 overflow-hidden rounded-2xl border border-[#bfd0b8]"
                    role="region"
                  >
                    <MapContainer
                      attributionControl={false}
                      center={[location[1], location[0]]}
                      className="h-full w-full"
                      scrollWheelZoom
                      zoom={16}
                    >
                      <TileLayer
                        attribution={mapAttribution}
                        maxNativeZoom={mapMaxNativeZoom}
                        url={mapTileUrl}
                      />
                      <DraggableLocationMarker onChange={setLocation} value={location} />
                    </MapContainer>
                    <MapCreditsLink />
                  </div>
                  <p
                    className={`mt-2 text-sm ${isWithinMadridBoundingBox(location) ? 'text-[#3e7b52]' : 'text-amber-700'}`}
                    role="status"
                  >
                    {isWithinMadridBoundingBox(location)
                      ? 'Ubicación dentro del área aproximada de Madrid.'
                      : 'Ubicación fuera del área aproximada de Madrid.'}{' '}
                    <span className="text-xs text-[#687d6d]">
                      {location[1].toFixed(6)}, {location[0].toFixed(6)}
                    </span>
                  </p>
                </>
              )}
            </fieldset>
            <p className="rounded-xl border border-[#cdddbf] bg-[#eef5e8] p-4 text-sm text-[#456250]">
              Los cambios administrativos se publican inmediatamente y quedan registrados.
            </p>
            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-700">{error}</p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                className="rounded-xl bg-[#3e7b52] px-6 py-3 font-semibold text-white disabled:opacity-50"
                disabled={isSaving || isDeleting}
                type="submit"
              >
                {isSaving ? 'Guardando…' : 'Guardar cambios'}
              </button>
              <button
                className="rounded-xl border border-red-300 px-6 py-3 font-semibold text-red-700 disabled:opacity-50"
                disabled={isSaving || isDeleting}
                onClick={() => void handleDelete()}
                type="button"
              >
                {isDeleting ? 'Eliminando…' : 'Eliminar jardín'}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
