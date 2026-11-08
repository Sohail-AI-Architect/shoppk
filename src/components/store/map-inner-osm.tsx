"use client";

// Leaflet + OpenStreetMap fallback map (used when no Google Maps API key is
// configured): draggable/red pin, click-to-pin. Reverse geocoding is handled
// by src/lib/geo.ts, which falls back to the free Nominatim/BigDataCloud
// chain when the Google Maps script is not loaded.
import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { FALLBACK_CENTER, type Coords } from "@/lib/geo";

const pinIcon = L.divIcon({
  className: "",
  html: `<svg width="30" height="42" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 2px 3px rgba(0,0,0,.35))">
    <path d="M12 21S4 13.5 4 8.5C4 4.9 7.1 1.8 10.8 1.8h2.4C16.9 1.8 20 4.9 20 8.5 20 13.5 12 21 12 21Z" fill="#EA2E0E"/>
    <circle cx="12" cy="8.5" r="3.2" fill="white"/>
  </svg>`,
  iconSize: [30, 42],
  iconAnchor: [15, 42],
});

type Props = {
  value: Coords | null;
  onSelect: (coords: Coords) => void;
  className?: string;
  heightClass?: string;
};

export default function MapInnerOsm({ value, onSelect, className, heightClass = "h-56" }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  // Latest callback refs so map handlers always call the freshest props.
  const onSelectRef = useRef(onSelect);
  const valueRef = useRef(value);

  useEffect(() => {
    onSelectRef.current = onSelect;
    valueRef.current = value;
  });

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, { center: [FALLBACK_CENTER.lat, FALLBACK_CENTER.lng], zoom: 12, attributionControl: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    map.on("click", (e: L.LeafletMouseEvent) => onSelectRef.current({ lat: e.latlng.lat, lng: e.latlng.lng }));
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (valueRef.current) {
      map.setView([valueRef.current.lat, valueRef.current.lng], map.getZoom() < 11 ? 16 : map.getZoom());
    } else if (!markerRef.current) {
      map.setView([FALLBACK_CENTER.lat, FALLBACK_CENTER.lng], 12);
    }

    if (valueRef.current) {
      const coords = valueRef.current;
      if (!markerRef.current) {
        markerRef.current = L.marker([coords.lat, coords.lng], { icon: pinIcon, draggable: true, keyboard: false })
          .on("dragend", () => {
            const latlng = markerRef.current?.getLatLng();
            if (latlng) onSelectRef.current({ lat: latlng.lat, lng: latlng.lng });
          })
          .addTo(map);
      } else {
        markerRef.current.setLatLng([coords.lat, coords.lng]);
      }
    }
  }, [value]);

  return (
    <div className={className}>
      <div ref={containerRef} className={`w-full ${heightClass} rounded-xl`} />
    </div>
  );
}
