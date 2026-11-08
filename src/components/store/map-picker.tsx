"use client";

import dynamic from "next/dynamic";

type MapProps = {
  value: { lat: number; lng: number } | null;
  onSelect: (coords: { lat: number; lng: number }) => void;
  className?: string;
  heightClass?: string;
};

function LoadingMap() {
  return (
    <div className="flex h-56 items-center justify-center rounded-xl bg-zinc-100 text-sm text-zinc-400">
      Loading map…
    </div>
  );
}

// Interactive map: Google Maps when an API key is configured, otherwise a
// Leaflet/OpenStreetMap fallback — the map always loads, never errors out.
const hasGoogleKey = Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY);

const GoogleMapInner = dynamic(() => import("./map-inner-google"), {
  ssr: false,
  loading: LoadingMap,
});

const OsmMapInner = dynamic(() => import("./map-inner-osm"), {
  ssr: false,
  loading: LoadingMap,
});

export default function MapPicker(props: MapProps) {
  return hasGoogleKey ? <GoogleMapInner {...props} /> : <OsmMapInner {...props} />;
}
