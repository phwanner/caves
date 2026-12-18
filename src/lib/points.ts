import { getCollection } from 'astro:content';
import raw from '../data/points.json';

export interface MapPoint { slug: string; name: string; lat: number; lng: number; href?: string }

// All dived entrances, with a link when the site has its own page.
export async function allPoints(): Promise<MapPoint[]> {
  const pages = new Set((await getCollection('sites')).map((s) => s.id));
  return (raw as MapPoint[]).map((p) => ({ ...p, href: pages.has(p.slug) ? `/sites/${p.slug}` : undefined }));
}

export function fmtCoord(lat: number, lng: number) {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}
