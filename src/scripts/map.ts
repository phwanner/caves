import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapPoint { name: string; lat: number; lng: number; href?: string; kind?: 'site' | 'access' | 'main' | 'private' }
export interface MapHandle { add(points: MapPoint[]): void }

const colors = { main: '#5fd3c6', site: '#5fd3c6', access: '#f2b04b', private: '#c58cff' };

// Builds a Leaflet map in `el` and returns a handle to add markers later (private points after login).
export function makeMap(el: HTMLElement, pts: MapPoint[], zoom?: number): MapHandle {
  const map = L.map(el, { scrollWheelZoom: false });
  const osm = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors',
  });
  const sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19,
    attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
  });
  sat.addTo(map);
  L.control.layers({ Satellite: sat, Map: osm }).addTo(map);

  const marker = (p: MapPoint) => {
    const kind = p.kind || 'site';
    const m = L.circleMarker([p.lat, p.lng], {
      radius: kind === 'access' ? 6 : 8,
      color: '#0a1314',
      weight: 2,
      fillColor: p.href || kind !== 'site' ? colors[kind] : '#9db3ad',
      fillOpacity: 0.95,
    });
    const label = p.href ? `<a href="${p.href}">${p.name}</a>` : p.name;
    m.bindPopup(`${label}${kind === 'private' ? '<br><small>Private</small>' : ''}<br><small>${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}</small>`);
    return m.addTo(map);
  };

  const markers = pts.map(marker);
  if (markers.length === 1) {
    map.setView(markers[0].getLatLng(), zoom || 16);
  } else if (markers.length) {
    map.fitBounds(L.featureGroup(markers).getBounds(), { padding: [30, 30], maxZoom: zoom || 17 });
  }
  el.addEventListener('click', () => map.scrollWheelZoom.enable(), { once: true });

  return { add: (more) => { more.forEach(marker); } };
}
