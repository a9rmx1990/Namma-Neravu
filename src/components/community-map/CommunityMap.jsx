import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { APIProvider, Map, AdvancedMarker, AdvancedMarkerAnchorPoint, Circle, useMap, useApiLoadingStatus, APILoadingStatus } from '@vis.gl/react-google-maps';
import { LocateFixed } from 'lucide-react';
import { Notice } from '../ui.jsx';
import { useLocal } from '../PostCard.jsx';
import { AREAS } from '../../../functions/src/lib/areas.js';
import { areaHeat } from '../../../functions/src/lib/communityMap.js';
import { spreadPins } from '../../lib/mapPins.js';

export const CENTER = { lat: 12.97, lng: 77.6 };
const BOUNDS = { north: 13.2, south: 12.75, east: 77.85, west: 77.35 }; // Bengaluru: the 12 seed areas
export const CITY_ZOOM = 11;
export const AREA_ZOOM = 13; // close enough to read the area, wide enough to see its neighbours
const HEAT_RINGS = [1, 0.66, 0.33]; // stacked rings fade towards the edge: a soft blob from plain circles
const HEAT_TOKEN = { requests: '--color-orange', volunteers: '--color-blue' };

/** The map draws on a canvas, which can't read CSS variables: resolve the design token. */
const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || 'gray';

/**
 * Google map of Bengaluru, shared by the community map and the volunteer feed. Without `apiKey`, or when Google refuses
 * to load, it shows a notice instead (the page always has a list with the same content).
 */
export function MapFrame({ apiKey, mapId, center = CENTER, zoom = CITY_ZOOM, noKeyText, failedText, children }) {
  const { i18n } = useTranslation();
  // The Maps API loads once per page in one language: later language switches change our labels, not the base map.
  const [language] = useState(() => (i18n.language === 'kn' ? 'kn' : 'en'));
  if (!apiKey) return <Notice>{noKeyText}</Notice>;
  return (
    <APIProvider apiKey={apiKey} language={language} region="IN" onError={(e) => console.warn('Google Maps failed to load', e)}>
      <Frame mapId={mapId} center={center} zoom={zoom} failedText={failedText}>{children}</Frame>
    </APIProvider>
  );
}

function Frame({ mapId, center, zoom, failedText, children }) {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) return <Notice tone="error">{failedText}</Notice>;
  return (
    <div className="h-80 w-full overflow-hidden rounded-2xl border border-line sm:h-[28rem]">
      <Map mapId={mapId} defaultCenter={center} defaultZoom={zoom} minZoom={10} restriction={{ latLngBounds: BOUNDS }}
        gestureHandling="cooperative" disableDefaultUI zoomControl clickableIcons={false} style={{ width: '100%', height: '100%' }}>
        {children}
      </Map>
    </div>
  );
}

/**
 * Community map (D-030, D-032): heat for the view's measure (`heat`: 'requests' | 'volunteers' | null) from area totals,
 * one pill per area centre, and upcoming activities at their venues with a locate icon. Never a person or a home.
 * `items`: [{ id, name, short, long, tone, requests, volunteers }]; `programs`: posts with lat/lng.
 */
export default function CommunityMap({ apiKey, mapId, items, selected, onSelect, heat = null, programs = [], onProgram }) {
  const { t } = useTranslation();
  return (
    <MapFrame apiKey={apiKey} mapId={mapId} noKeyText={t('community.noKey')} failedText={t('community.mapUnavailable')}>
      <CommunityLayers items={items} selected={selected} onSelect={onSelect} heat={heat} programs={programs} onProgram={onProgram} />
    </MapFrame>
  );
}

function CommunityLayers({ items, selected, onSelect, heat, programs, onProgram }) {
  const local = useLocal();
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(selected ? { lat: AREAS[selected].lat, lng: AREAS[selected].lng } : CENTER);
    map.setZoom(selected ? AREA_ZOOM : CITY_ZOOM);
  }, [map, selected]);
  return (
    <>
      {heat && areaHeat(items, heat).map((h) => HEAT_RINGS.map((ring) => (
        <Circle key={`${h.id}-${ring}`} center={{ lat: h.lat, lng: h.lng }} radius={(800 + 2200 * h.weight) * ring} clickable={false}
          strokeWeight={0} fillColor={token(HEAT_TOKEN[heat])} fillOpacity={0.1 + 0.12 * h.weight} />
      )))}
      {spreadPins(programs).map(({ post: p, lat, lng }) => (
        <AdvancedMarker key={p.id} position={{ lat, lng }} title={local(p.title)} onClick={() => onProgram?.(p.id)}
          anchorPoint={AdvancedMarkerAnchorPoint.CENTER} zIndex={5}>
          <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-navy text-white shadow">
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
          </span>
        </AdvancedMarker>
      ))}
      {items.map((it) => (
        <AdvancedMarker key={it.id} position={{ lat: AREAS[it.id].lat, lng: AREAS[it.id].lng }} title={`${it.name}: ${it.long}`}
          onClick={() => onSelect(it.id)} zIndex={selected === it.id ? 20 : 10}>
          <span className={`block whitespace-nowrap rounded-full border px-2 py-1 text-xs font-bold shadow ${it.tone} ${selected === it.id ? 'ring-2 ring-navy' : ''}`}>
            {it.name} · {it.short}
          </span>
        </AdvancedMarker>
      ))}
    </>
  );
}
