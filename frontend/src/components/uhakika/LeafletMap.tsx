import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { GOMA } from '../../utils/places';

export interface Pin { id: string; lat: number; lng: number; label: string; detail?: string }

export interface MapProps {
  pins: Pin[];
  label: string;
  className?: string;
  /** Un toucher sur la carte place le point. */
  onPick?: (lat: number, lng: number) => void;
  onOpen?: (id: string) => void;
}

const ICON = L.divIcon({
  className: '',
  html: '<svg width="36" height="46" viewBox="0 0 36 46" aria-hidden="true"><path d="M18 45C18 45 34 28.5 34 17.5A16 16 0 0 0 2 17.5C2 28.5 18 45 18 45Z" fill="#c2410c" stroke="#fff" stroke-width="2.5"/><circle cx="18" cy="17.5" r="5.5" fill="#fff"/></svg>',
  iconSize: [36, 46],
  iconAnchor: [18, 45],
  popupAnchor: [0, -40],
});

const LeafletMap = ({ pins, label, className = '', onPick, onOpen }: MapProps) => {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const layer = useRef<L.LayerGroup>();
  const actions = useRef({ onPick, onOpen });
  actions.current = { onPick, onOpen };
  const picking = Boolean(onPick);

  useEffect(() => {
    const created = L.map(box.current!, {
      center: GOMA,
      zoom: 13,
      scrollWheelZoom: false,
      // Sur téléphone, un doigt doit faire défiler la page, sauf quand on place un point.
      dragging: picking || !L.Browser.mobile,
      maxBounds: [[-14.5, 10.5], [6.5, 32.5]],
      minZoom: 5,
    });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(created);
    created.attributionControl.setPrefix(false);
    layer.current = L.layerGroup().addTo(created);
    created.on('click', (event) => actions.current.onPick?.(event.latlng.lat, event.latlng.lng));
    map.current = created;
    return () => { created.remove(); };
  }, [picking]);

  const key = JSON.stringify(pins);
  const previous = useRef('');
  useEffect(() => {
    if (!map.current || !layer.current) return;
    layer.current.clearLayers();
    pins.forEach((pin) => {
      const marker = L.marker([pin.lat, pin.lng], { icon: ICON, title: pin.label, alt: pin.label, interactive: !picking }).addTo(layer.current!);
      if (picking) return;
      // Construit sans HTML : ces textes viennent des vendeurs.
      const content = document.createElement('div');
      const name = document.createElement(actions.current.onOpen ? 'button' : 'strong');
      name.textContent = pin.label;
      if (actions.current.onOpen) {
        name.className = 'min-h-[44px] text-left text-[16px] font-bold underline underline-offset-4';
        name.addEventListener('click', () => actions.current.onOpen?.(pin.id));
      }
      content.append(name);
      if (pin.detail) {
        const detail = document.createElement('div');
        detail.textContent = pin.detail;
        content.append(detail);
      }
      marker.bindPopup(content);
    });
    // En plaçant un point, la carte ne bouge que s'il arrive hors de l'écran.
    const outside = pins.length === 1 && !map.current.getBounds().contains([pins[0].lat, pins[0].lng]);
    if (pins.length && (!picking || !previous.current || outside)) {
      if (pins.length === 1) map.current.setView([pins[0].lat, pins[0].lng], 16);
      else map.current.fitBounds(L.latLngBounds(pins.map((pin) => [pin.lat, pin.lng])), { padding: [45, 45], maxZoom: 16 });
    }
    previous.current = pins.length ? key : '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, picking]);

  // « isolate » garde les boutons de la carte sous l'en-tête du site.
  return <div ref={box} role="region" aria-label={label} className={`relative isolate z-0 overflow-hidden rounded-[18px] bg-sable font-texte ${picking ? 'cursor-crosshair' : ''} ${className}`} />;
};

export default LeafletMap;
