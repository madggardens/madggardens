const mapTilerKey = import.meta.env.VITE_MAPTILER_KEY?.trim();
const configuredTileUrl = import.meta.env.VITE_MAP_TILE_URL?.trim();

const hasMapConfiguration =
  configuredTileUrl &&
  !configuredTileUrl.startsWith('replace-with-') &&
  (!configuredTileUrl.includes('{key}') ||
    (mapTilerKey && !mapTilerKey.startsWith('replace-with-')));

export const mapTileUrl = hasMapConfiguration
  ? configuredTileUrl.replace('{key}', encodeURIComponent(mapTilerKey ?? ''))
  : 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png';

export const mapAttribution = mapTileUrl.includes('maptiler.com')
  ? '&copy; <a href="https://www.maptiler.com/copyright/">MapTiler</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  : mapTileUrl.includes('tile.openstreetmap.fr/hot')
    ? '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, tiles by <a href="https://www.hotosm.org/">Humanitarian OpenStreetMap Team</a>'
    : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export const mapProvider = mapTileUrl.includes('maptiler.com')
  ? 'maptiler'
  : mapTileUrl.includes('tile.openstreetmap.fr/hot')
    ? 'hot'
    : 'openstreetmap';

export const mapMaxNativeZoom = 19;

export const madridCentre: [number, number] = [40.4168, -3.7038];
export const initialMadridBounds: [number, number, number, number] = [-3.76, 40.37, -3.64, 40.46];
