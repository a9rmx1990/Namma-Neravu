import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { AdvancedMarker, Pin, useMap } from '@vis.gl/react-google-maps';
import { MapFrame, CENTER, CITY_ZOOM, AREA_ZOOM } from './community-map/CommunityMap.jsx';
import { useLocal } from './PostCard.jsx';
import { spreadPins, pinBounds } from '../lib/mapPins.js';
import { AREAS } from '../../functions/src/lib/areas.js';

const hasPlace = (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng);

/**
 * Activities as Google pins at their public venues (never a volunteer's location, S11). `area` null → all of Bengaluru;
 * an area id → fitted to that area and the pins. Tapping a pin calls `onOpen(postId)` (the page opens the activity to claim it).
 * `numbered`: pins show 1, 2, 3… in the order of `posts` (to match a ranked list).
 * @param {{ apiKey?: string, mapId: string, posts: object[], area: string|null, onOpen: (id: string) => void, numbered?: boolean }} props
 */
export default function PostsMap({ apiKey, mapId, posts, area, onOpen, numbered = false }) {
  const { t } = useTranslation();
  return (
    <MapFrame apiKey={apiKey} mapId={mapId} noKeyText={t('feed.map.noKey')} failedText={t('feed.map.failed')}>
      <Pins posts={posts.filter(hasPlace)} area={area} onOpen={onOpen} numbered={numbered} />
    </MapFrame>
  );
}

function Pins({ posts, area, onOpen, numbered }) {
  const local = useLocal();
  const map = useMap();
  const pins = spreadPins(posts); // activities sharing one point (area-centre fallback) fan out, so every pin shows
  const pinKey = pins.map((p) => p.post.id).join();
  useEffect(() => {
    if (!map) return;
    if (AREAS[area] && pins.length) {
      map.fitBounds(pinBounds([...pins, AREAS[area]]), 32); // the area and every pin, just far enough apart to tap
      return;
    }
    map.panTo(AREAS[area] ? { lat: AREAS[area].lat, lng: AREAS[area].lng } : CENTER);
    map.setZoom(AREAS[area] ? AREA_ZOOM : CITY_ZOOM);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-fit when the area or its pins change, not on every render
  }, [map, area, pinKey]);
  const rank = (post) => posts.indexOf(post) + 1;
  return pins.map(({ post, lat, lng }) => (
    <AdvancedMarker key={post.id} position={{ lat, lng }} title={numbered ? `${rank(post)}. ${local(post.title)}` : local(post.title)} onClick={() => onOpen(post.id)}>
      <Pin glyph={numbered ? String(rank(post)) : undefined} />
    </AdvancedMarker>
  ));
}
