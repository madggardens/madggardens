import { divIcon } from 'leaflet';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import {
  Circle,
  CircleMarker,
  MapContainer,
  Marker,
  TileLayer,
  Tooltip,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import { MapCreditsLink } from './MapCreditsLink';
import MarkerClusterGroup from 'react-leaflet-cluster';

import type { GardenStatus, GardenSummary } from '../../../shared/contracts/gardens';
import { madridCentre, mapAttribution, mapMaxNativeZoom, mapTileUrl } from './map-config';

type Bounds = [number, number, number, number];

type UserLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

const statusClass: Record<GardenStatus, string> = {
  vacio: 'garden-marker--empty',
  en_proceso: 'garden-marker--progress',
  plantado: 'garden-marker--planted',
  exuberante: 'garden-marker--lush',
};

const icons = Object.fromEntries(
  Object.entries(statusClass).map(([status, className]) => [
    status,
    divIcon({
      className: `garden-marker ${className}`,
      html: '<span aria-hidden="true"></span>',
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    }),
  ]),
) as Record<GardenStatus, ReturnType<typeof divIcon>>;

function ViewportReporter({ onBoundsChange }: { onBoundsChange: (bounds: Bounds) => void }) {
  const map = useMapEvents({
    moveend() {
      const bounds = map.getBounds();
      onBoundsChange([bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]);
    },
  });

  useEffect(() => {
    map.fire('moveend');
  }, [map]);

  return null;
}

function SelectedGardenViewport({ garden }: { garden?: GardenSummary }) {
  const map = useMap();
  const gardenId = garden?.id;
  const latitude = garden?.location.coordinates[1];
  const longitude = garden?.location.coordinates[0];

  useEffect(() => {
    if (!gardenId || latitude === undefined || longitude === undefined) return;

    const position: [number, number] = [latitude, longitude];
    const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
    const mapSize = map.getSize();
    const mapRect = map.getContainer().getBoundingClientRect();
    const detailRect = document
      .querySelector<HTMLElement>('.garden-detail-sheet')
      ?.getBoundingClientRect();
    const markerPoint = map.latLngToContainerPoint(position);
    const margin = 32;
    const visibleRight = isDesktop
      ? Math.max(margin * 2, (detailRect?.left ?? mapRect.right) - mapRect.left - 16)
      : mapSize.x;
    const visibleBottom = isDesktop
      ? mapSize.y
      : Math.max(margin * 2, (detailRect?.top ?? mapRect.bottom) - mapRect.top - 16);
    const markerIsVisible =
      markerPoint.x >= margin &&
      markerPoint.x <= visibleRight - margin &&
      markerPoint.y >= margin &&
      markerPoint.y <= visibleBottom - margin;

    if (markerIsVisible) return;

    const desiredPoint = {
      x: visibleRight / 2,
      y: visibleBottom / 2,
    };
    const zoom = map.getZoom();
    const projectedMarker = map.project(position, zoom);
    const targetCentre = map.unproject(
      [
        projectedMarker.x + mapSize.x / 2 - desiredPoint.x,
        projectedMarker.y + mapSize.y / 2 - desiredPoint.y,
      ],
      zoom,
    );

    map.panTo(targetCentre, { animate: true, duration: 0.45 });
  }, [gardenId, latitude, longitude, map]);

  return null;
}

function UserLocationMarker({ location }: { location: UserLocation }) {
  const map = useMap();
  const position: [number, number] = [location.latitude, location.longitude];

  useEffect(() => {
    map.flyTo([location.latitude, location.longitude], Math.max(map.getZoom(), 16), {
      duration: 0.8,
    });
  }, [location.latitude, location.longitude, map]);

  return (
    <>
      <Circle
        center={position}
        fillColor="#2563eb"
        fillOpacity={0.1}
        interactive={false}
        pathOptions={{ color: '#2563eb', weight: 1 }}
        radius={Math.max(location.accuracy, 10)}
      />
      <CircleMarker
        center={position}
        fillColor="#2563eb"
        fillOpacity={1}
        pathOptions={{ color: '#ffffff', weight: 3 }}
        radius={9}
      >
        <Tooltip direction="top" offset={[0, -10]}>
          Estás aquí
        </Tooltip>
      </CircleMarker>
    </>
  );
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

type GardenMapProps = {
  gardens: GardenSummary[];
  mobileControls?: ReactNode;
  selectedGardenId: string | null;
  onBoundsChange: (bounds: Bounds) => void;
  onSelectGarden: (id: string) => void;
};

export function GardenMap({
  gardens,
  mobileControls,
  selectedGardenId,
  onBoundsChange,
  onSelectGarden,
}: GardenMapProps) {
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [locationState, setLocationState] = useState<'idle' | 'loading' | 'success' | 'error'>(
    'idle',
  );
  const [locationMessage, setLocationMessage] = useState('');
  const locationWatchId = useRef<number | null>(null);
  const selectedGarden = gardens.find((garden) => garden.id === selectedGardenId);

  useEffect(
    () => () => {
      if (locationWatchId.current !== null) {
        navigator.geolocation.clearWatch(locationWatchId.current);
      }
    },
    [],
  );

  function updateLocation({ coords }: GeolocationPosition) {
    setUserLocation({
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: coords.accuracy,
    });
    setLocationState('success');
    setLocationMessage(
      `Ubicación activa con una precisión aproximada de ${Math.round(coords.accuracy)} metros.`,
    );
  }

  function handleLocationError(error: GeolocationPositionError) {
    if (locationWatchId.current !== null) {
      navigator.geolocation.clearWatch(locationWatchId.current);
      locationWatchId.current = null;
    }
    setLocationState('error');
    setLocationMessage(locationErrorMessage(error));
  }

  function startLocationWatch() {
    if (locationWatchId.current !== null) return;

    locationWatchId.current = navigator.geolocation.watchPosition(
      updateLocation,
      handleLocationError,
      {
        enableHighAccuracy: true,
        maximumAge: 15_000,
        timeout: 20_000,
      },
    );
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      setLocationState('error');
      setLocationMessage('Este navegador no permite obtener tu ubicación.');
      return;
    }

    setLocationState('loading');
    setLocationMessage('Buscando tu ubicación…');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        updateLocation(position);
        startLocationWatch();
      },
      handleLocationError,
      {
        enableHighAccuracy: true,
        maximumAge: 60_000,
        timeout: 15_000,
      },
    );
  }

  return (
    <div
      aria-label="Mapa interactivo de jardines aprobados"
      className="garden-map relative h-full"
      role="region"
    >
      <MapContainer
        attributionControl={false}
        center={madridCentre}
        className="h-full min-h-[28rem] w-full bg-stone-900 sm:min-h-[32rem]"
        maxZoom={19}
        minZoom={10}
        scrollWheelZoom
        zoom={13}
      >
        <TileLayer
          attribution={mapAttribution}
          maxNativeZoom={mapMaxNativeZoom}
          maxZoom={19}
          url={mapTileUrl}
        />
        <ViewportReporter onBoundsChange={onBoundsChange} />
        <SelectedGardenViewport garden={selectedGarden} />
        {userLocation && <UserLocationMarker location={userLocation} />}
        <MarkerClusterGroup chunkedLoading>
          {gardens.map((garden) => (
            <Marker
              alt={garden.name}
              eventHandlers={{ click: () => onSelectGarden(garden.id) }}
              icon={icons[garden.status]}
              key={garden.id}
              opacity={selectedGardenId === garden.id ? 1 : 0.88}
              position={[garden.location.coordinates[1], garden.location.coordinates[0]]}
              riseOnHover
              title={garden.name}
            />
          ))}
        </MarkerClusterGroup>
      </MapContainer>
      <MapCreditsLink />

      <div className="absolute right-3 top-3 z-[500] flex max-w-[calc(100%-1.5rem)] flex-col items-end gap-2">
        <div className="flex items-center justify-end gap-2">
          <div className="sm:hidden">{mobileControls}</div>
          {locationState === 'success' ? (
            <p className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#a9c9b0] bg-[#fffef8]/95 px-3 py-2.5 text-sm font-bold text-[#28563b] shadow-lg backdrop-blur sm:px-4">
              <span
                className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#2563eb]"
                aria-hidden="true"
              />
              Ubicación activa
            </p>
          ) : (
            <button
              aria-describedby={locationMessage ? 'location-status' : undefined}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#b9ceb1] bg-[#fffef8]/95 px-3 py-2.5 text-sm font-bold text-[#28563b] shadow-lg backdrop-blur transition hover:bg-white disabled:cursor-wait disabled:opacity-75 sm:px-4"
              disabled={locationState === 'loading'}
              onClick={requestLocation}
              type="button"
            >
              <span aria-hidden="true">◎</span>
              {locationState === 'loading' ? (
                'Buscando…'
              ) : locationState === 'error' ? (
                <>
                  <span className="sm:hidden">Ubicación</span>
                  <span className="hidden sm:inline">Reintentar ubicación</span>
                </>
              ) : (
                <>
                  <span className="max-[340px]:hidden">Mi </span>Ubicación
                </>
              )}
            </button>
          )}
        </div>
        {locationState === 'error' && (
          <p
            className="max-w-72 rounded-2xl border border-amber-200 bg-[#fffef8]/95 px-4 py-3 text-xs leading-relaxed text-[#6a5734] shadow-lg backdrop-blur"
            id="location-status"
            role="alert"
          >
            {locationMessage}
          </p>
        )}
      </div>
      {locationState !== 'error' && (
        <p className="sr-only" id="location-status" role="status" aria-live="polite">
          {locationMessage}
        </p>
      )}
    </div>
  );
}
