import { useEffect, useMemo, useRef, useState } from 'react';
import { APIProvider, Map as GoogleMap, useMap, useMapsLibrary } from '@vis.gl/react-google-maps';
import { LocateFixed, X } from 'lucide-react';
import {
  LatLngPoint,
  convertLambertPointsToLatLng,
  guessMoroccoLambertZone,
} from '../lambert';
import { computePolygonAreaM2, formatAreaM2 } from '../layout';
import { PlanData } from '../types';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;
const DEFAULT_CENTER = { lat: 33.9716, lng: -6.8498 }; // Rabat, Morocco fallback when no points exist

type BaseMapType = 'hybrid' | 'roadmap';

interface ParcelOverlayProps {
  points: LatLngPoint[];
  fillEnabled: boolean;
  fillColor: string;
  fillOpacity: number;
  fitTrigger: number;
}

/**
 * Renders the parcel polygon/polyline and numbered vertex badges directly on Google Maps
 * using imperative refs (zero legacy google.maps.Marker usage).
 */
function ParcelOverlay({
  points,
  fillEnabled,
  fillColor,
  fillOpacity,
  fitTrigger,
}: ParcelOverlayProps) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const coreLib = useMapsLibrary('core');
  const markerLib = useMapsLibrary('marker');

  const polygonRef = useRef<google.maps.Polygon | null>(null);
  const polylineRef = useRef<google.maps.Polyline | null>(null);
  const markersRef = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const pointsRef = useRef<LatLngPoint[]>(points);
  pointsRef.current = points;

  const pointsKey = useMemo(
    () => points.map((p) => `${p.index}:${p.lat.toFixed(6)},${p.lng.toFixed(6)}`).join('|'),
    [points],
  );

  // Draw / update parcel geometry and vertex markers
  useEffect(() => {
    if (!map || !mapsLib) return;

    const activePoints = pointsRef.current;

    if (polygonRef.current) {
      polygonRef.current.setMap(null);
      polygonRef.current = null;
    }
    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }
    for (const marker of markersRef.current) {
      marker.map = null;
    }
    markersRef.current = [];

    const path = activePoints.map((p) => ({ lat: p.lat, lng: p.lng }));

    if (path.length >= 3) {
      polygonRef.current = new mapsLib.Polygon({
        paths: path,
        strokeColor: '#dc2626',
        strokeOpacity: 0.95,
        strokeWeight: 2.5,
        fillColor: fillEnabled ? fillColor : '#22c55e',
        fillOpacity: fillEnabled ? Math.min(0.85, Math.max(0.15, fillOpacity)) : 0.25,
        clickable: false,
        map,
      });
    } else if (path.length === 2) {
      polylineRef.current = new mapsLib.Polyline({
        path,
        strokeColor: '#dc2626',
        strokeOpacity: 0.95,
        strokeWeight: 3,
        clickable: false,
        map,
      });
    }

    if (markerLib && path.length > 0 && path.length <= 40) {
      markersRef.current = activePoints.map((pt) => {
        const badge = document.createElement('div');
        badge.textContent = String(pt.index);
        badge.style.cssText =
          'width:20px;height:20px;border-radius:9999px;background:#000;color:#fff;font-size:10px;font-weight:700;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.45);transform:translateY(50%);';
        const marker = new markerLib.AdvancedMarkerElement({
          map,
          position: { lat: pt.lat, lng: pt.lng },
          title: `Point ${pt.index}`,
        });
        marker.append(badge);
        return marker;
      });
    }

    return () => {
      if (polygonRef.current) {
        polygonRef.current.setMap(null);
        polygonRef.current = null;
      }
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
      for (const marker of markersRef.current) {
        marker.map = null;
      }
      markersRef.current = [];
    };
  }, [map, mapsLib, markerLib, pointsKey, fillEnabled, fillColor, fillOpacity]);

  // Fit map camera cleanly to the parcel bounds on open or recenter tap
  useEffect(() => {
    const activePoints = pointsRef.current;
    if (!map || !coreLib || activePoints.length === 0) return;

    if (activePoints.length === 1) {
      map.panTo({ lat: activePoints[0].lat, lng: activePoints[0].lng });
      map.setZoom(17);
      return;
    }

    const bounds = new coreLib.LatLngBounds();
    for (const pt of activePoints) {
      bounds.extend({ lat: pt.lat, lng: pt.lng });
    }
    map.fitBounds(bounds, { top: 48, right: 48, bottom: 56, left: 48 });
  }, [map, coreLib, pointsKey, fitTrigger]);

  return null;
}

interface MapPreviewModalProps {
  open: boolean;
  onClose: () => void;
  data: PlanData;
}

export function MapPreviewModal({ open, onClose, data }: MapPreviewModalProps) {
  const [mapType, setMapType] = useState<BaseMapType>('hybrid');
  const [fitTrigger, setFitTrigger] = useState(0);

  // Refit bounds every time the modal opens
  useEffect(() => {
    if (!open) return;
    setFitTrigger((n) => n + 1);
  }, [open]);

  // Close on Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const detectedZone = useMemo(
    () => guessMoroccoLambertZone(data.coordinates),
    [data.coordinates],
  );

  const latLngPoints = useMemo(
    () => convertLambertPointsToLatLng(data.coordinates, detectedZone),
    [data.coordinates, detectedZone],
  );

  const areaM2 = useMemo(() => computePolygonAreaM2(data.coordinates), [data.coordinates]);

  const initialCenter = useMemo(() => {
    if (latLngPoints.length === 0) return DEFAULT_CENTER;
    const avgLat = latLngPoints.reduce((s, p) => s + p.lat, 0) / latLngPoints.length;
    const avgLng = latLngPoints.reduce((s, p) => s + p.lng, 0) / latLngPoints.length;
    return { lat: avgLat, lng: avgLng };
  }, [latLngPoints]);

  if (!open) return null;

  const titleText = data.mapTitle.trim() || 'Aperçu carte réelle';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={titleText}
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[88dvh] sm:h-[84dvh] bg-white border border-black shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar: Title & Close */}
        <div className="shrink-0 border-b border-black px-3 sm:px-4 h-12 flex items-center justify-between gap-3 bg-white">
          <div className="min-w-0 flex items-center gap-2">
            <h2 className="text-sm sm:text-base font-bold text-black truncate">{titleText}</h2>
            {areaM2 !== null && (
              <span className="hidden sm:inline text-xs font-mono-tabular text-neutral-500 whitespace-nowrap shrink-0">
                · {formatAreaM2(areaM2)}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la carte"
            className="inline-flex items-center justify-center gap-1.5 border border-black bg-white text-black px-3 min-h-[38px] text-xs font-medium hover:bg-black hover:text-white active:bg-neutral-800 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Fermer</span>
          </button>
        </div>

        {/* Minimal controls strip: Satellite / Carte & Recenter */}
        <div className="shrink-0 border-b border-neutral-300 px-3 sm:px-4 py-2 bg-neutral-50 flex items-center justify-between gap-2">
          <div className="inline-flex border border-neutral-300 bg-white">
            {(
              [
                { id: 'hybrid', label: 'Satellite' },
                { id: 'roadmap', label: 'Carte' },
              ] as const
            ).map((item, idx) => {
              const active = mapType === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMapType(item.id)}
                  className={`min-h-[36px] px-3.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                    idx > 0 ? 'border-l border-neutral-300' : ''
                  } ${
                    active ? 'bg-black text-white' : 'bg-white text-black hover:bg-neutral-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {latLngPoints.length > 0 && (
            <button
              type="button"
              onClick={() => setFitTrigger((n) => n + 1)}
              title="Recentrer sur la parcelle"
              aria-label="Recentrer sur la parcelle"
              className="min-h-[36px] px-2.5 inline-flex items-center gap-1.5 border border-neutral-300 bg-white text-black text-xs font-medium hover:border-black hover:bg-neutral-100 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5" strokeWidth={2} />
              <span className="hidden sm:inline">Recentrer</span>
            </button>
          )}
        </div>

        {/* Interactive real-world map container */}
        <div className="flex-1 min-h-0 w-full relative bg-neutral-200">
          {!MAPS_API_KEY ? (
            <div className="w-full h-full flex items-center justify-center p-6 text-center text-sm text-neutral-700">
              Clé Google Maps non configurée.
            </div>
          ) : (
            <APIProvider apiKey={MAPS_API_KEY} language="fr" region="MA">
              <GoogleMap
                className="w-full h-full"
                mapId="DEMO_MAP_ID"
                defaultCenter={initialCenter}
                defaultZoom={latLngPoints.length > 0 ? 15 : 6}
                mapTypeId={mapType}
                gestureHandling="greedy"
                streetViewControl={false}
                fullscreenControl={false}
                mapTypeControl={false}
                internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              >
                <ParcelOverlay
                  points={latLngPoints}
                  fillEnabled={data.fillEnabled}
                  fillColor={data.fillColor}
                  fillOpacity={data.fillOpacity}
                  fitTrigger={fitTrigger}
                />
              </GoogleMap>
            </APIProvider>
          )}

          {latLngPoints.length === 0 && MAPS_API_KEY && (
            <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 bg-white/95 border border-black px-3 py-1.5 text-xs font-medium text-black shadow-sm whitespace-nowrap">
              Ajoutez des coordonnées X / Y pour afficher la parcelle
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
