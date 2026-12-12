// Map pin layout: activities that share one point (e.g. the area-centre fallback, geoApprox) fan out so each can be tapped.
const STEP_M = 120; // spacing between neighbouring pins in a group, in metres
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // sunflower spiral: even spacing for any group size
const M_PER_DEG = 111320;

/**
 * Display positions for posts: a post alone at its point keeps it; posts sharing a point spread on a spiral around it,
 * ordered by id so positions are stable. Display only: the post's stored location is unchanged.
 * @param {{ id: string, lat: number, lng: number }[]} posts
 * @returns {{ post: object, lat: number, lng: number }[]}
 */
export function spreadPins(posts) {
  const groups = new Map();
  for (const p of posts) groups.set(`${p.lat},${p.lng}`, [...(groups.get(`${p.lat},${p.lng}`) ?? []), p]);
  return [...groups.values()].flatMap((group) => [...group].sort((a, b) => a.id.localeCompare(b.id)).map((post, i) => {
    if (group.length === 1) return { post, lat: post.lat, lng: post.lng };
    const r = STEP_M * Math.sqrt(i + 1);
    const a = i * GOLDEN;
    return { post, lat: post.lat + (r * Math.sin(a)) / M_PER_DEG, lng: post.lng + (r * Math.cos(a)) / (M_PER_DEG * Math.cos((post.lat * Math.PI) / 180)) };
  }));
}

/** Bounds around pins plus a margin (degrees) so a tight group doesn't zoom in to street level. */
export function pinBounds(pins, margin = 0.004) {
  if (!pins.length) return null;
  const lats = pins.map((p) => p.lat);
  const lngs = pins.map((p) => p.lng);
  return { north: Math.max(...lats) + margin, south: Math.min(...lats) - margin, east: Math.max(...lngs) + margin, west: Math.min(...lngs) - margin };
}
