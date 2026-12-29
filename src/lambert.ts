import proj4 from 'proj4';
import { getValidPoints } from './layout';
import { CoordinatePoint } from './types';

export type MoroccoLambertZone = '26191' | '26192' | '26194' | '26195';

export interface LambertZoneDef {
  code: MoroccoLambertZone;
  label: string;
  shortLabel: string;
  def: string;
}

export const MOROCCO_LAMBERT_ZONES: LambertZoneDef[] = [
  {
    code: '26191',
    label: 'Nord Maroc (Zone 1 · EPSG:26191)',
    shortLabel: 'Nord',
    def: '+proj=lcc +lat_1=33.3 +lat_0=33.3 +lon_0=-5.4 +k_0=0.999625769 +x_0=500000 +y_0=300000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs',
  },
  {
    code: '26192',
    label: 'Sud Maroc (Zone 2 · EPSG:26192)',
    shortLabel: 'Sud',
    def: '+proj=lcc +lat_1=29.7 +lat_0=29.7 +lon_0=-5.4 +k_0=0.999615596 +x_0=500000 +y_0=300000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs',
  },
  {
    code: '26194',
    label: 'Sahara Nord (Zone 3 · EPSG:26194)',
    shortLabel: 'Sahara N',
    def: '+proj=lcc +lat_1=26.1 +lat_0=26.1 +lon_0=-5.4 +k_0=0.999616304 +x_0=1200000 +y_0=400000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs',
  },
  {
    code: '26195',
    label: 'Sahara Sud (Zone 4 · EPSG:26195)',
    shortLabel: 'Sahara S',
    def: '+proj=lcc +lat_1=22.5 +lat_0=22.5 +lon_0=-5.4 +k_0=0.999616437 +x_0=1500000 +y_0=400000 +ellps=clrk80ign +towgs84=31,146,47,0,0,0,0 +units=m +no_defs',
  },
];

// Register official Merchich / Lambert Morocco projections with towgs84 shift
const REGISTERED_ZONES: Record<string, boolean> = {};
for (const zone of MOROCCO_LAMBERT_ZONES) {
  const key = `EPSG:${zone.code}`;
  if (!REGISTERED_ZONES[key]) {
    proj4.defs(key, zone.def);
    REGISTERED_ZONES[key] = true;
  }
}

export interface LatLngPoint {
  lat: number;
  lng: number;
  index: number;
}

/**
 * Heuristically picks the most likely Moroccan Lambert zone from X/Y ranges.
 * Zones 1 & 2 share false easting 500 000; Zones 3 & 4 use 1 200 000 / 1 500 000.
 */
export function guessMoroccoLambertZone(coordinates: CoordinatePoint[]): MoroccoLambertZone {
  const pts = getValidPoints(coordinates);
  if (pts.length === 0) return '26191';
  const avgX = pts.reduce((s, p) => s + p.x, 0) / pts.length;
  const avgY = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  if (avgX > 1_300_000) return '26195';
  if (avgX > 900_000) return '26194';
  if (avgY < 100_000) return '26192';
  return '26191';
}

/**
 * Converts user Lambert coordinates (meters) into WGS84 { lat, lng } for Google Maps.
 */
export function convertLambertPointsToLatLng(
  coordinates: CoordinatePoint[],
  zone: MoroccoLambertZone,
): LatLngPoint[] {
  const srcProj = `EPSG:${zone}`;
  const out: LatLngPoint[] = [];

  coordinates.forEach((row, i) => {
    const xRaw = row.x.trim().replace(/\s+/g, '').replace(',', '.');
    const yRaw = row.y.trim().replace(/\s+/g, '').replace(',', '.');
    if (!xRaw || !yRaw) return;
    const x = Number(xRaw);
    const y = Number(yRaw);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;

    try {
      const [lng, lat] = proj4(srcProj, 'EPSG:4326', [x, y]);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= -85 &&
        lat <= 85 &&
        lng >= -180 &&
        lng <= 180
      ) {
        out.push({ lat, lng, index: i + 1 });
      }
    } catch {
      // Skip invalid projection point safely
    }
  });

  return out;
}
