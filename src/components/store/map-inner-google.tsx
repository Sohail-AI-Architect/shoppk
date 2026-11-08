"use client";

// Interactive Google Maps (Maps JavaScript API) with place search, click /
// drag pin placement and click-to-pin geocoding support. Loads in English,
// biased to Pakistan, defaulted to Gulshan-e-Iqbal, Karachi. Rendered only
// when NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is set (see map-picker.tsx).
import { useCallback, useEffect, useRef } from "react";
import { GoogleMap, LoadScript, Marker, Autocomplete } from "@react-google-maps/api";
import { FALLBACK_CENTER, type Coords } from "@/lib/geo";

const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

type Props = {
  value: Coords | null;
  onSelect: (coords: Coords) => void;
  className?: string;
  heightClass?: string;
};

export default function MapInnerGoogle({ value, onSelect, heightClass = "h-56" }: Props) {
  // Latest callback ref so map handlers always call the freshest prop.
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  return <GoogleMapShell value={value} onSelect={onSelect} heightClass={heightClass} />;
}

function GoogleMapShell({ value, onSelect, heightClass }: Omit<Props, "className">) {
  const mapRef = useRef<google.maps.Map | null>(null);
  const autocompleteRef = useRef<google.maps.places.Autocomplete | null>(null);
  const onSelectRef = useRef(onSelect);
  useEffect(() => {
    onSelectRef.current = onSelect;
  });

  const pick = useCallback((coords: Coords | null) => {
    if (coords) onSelectRef.current({ lat: coords.lat, lng: coords.lng });
  }, []);

  // Re-center whenever the pin moves programmatically (e.g. GPS detection).
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !value) return;
    map.panTo({ lat: value.lat, lng: value.lng });
    if ((map.getZoom() ?? 0) < 15) map.setZoom(16);
  }, [value]);

  // Recenters once the map finishes loading if a pin was already detected.
  const handleMapLoaded = useCallback(
    (map: google.maps.Map) => {
      mapRef.current = map;
      if (value) {
        map.panTo({ lat: value.lat, lng: value.lng });
        map.setZoom(16);
      }
    },
    [value]
  );

  const handlePlaceChanged = useCallback(() => {
    const place = autocompleteRef.current?.getPlace();
    if (place?.geometry?.location) {
      onSelectRef.current({ lat: place.geometry.location.lat(), lng: place.geometry.location.lng() });
    }
  }, []);

  return (
    <LoadScript
      googleMapsApiKey={GOOGLE_MAPS_KEY}
      language="en"
      region="pk"
      libraries={["places"]}
      loadingElement={
        <div className={`flex ${heightClass} w-full items-center justify-center rounded-xl bg-zinc-100 text-sm text-zinc-400`}>
          Loading map…
        </div>
      }
    >
      <div className="relative">
        <GoogleMap
          mapContainerClassName={`w-full ${heightClass} rounded-xl`}
          center={value ?? FALLBACK_CENTER}
          zoom={value ? 16 : 12}
          onLoad={handleMapLoaded}
          onClick={(e) => pick({ lat: e.latLng?.lat() ?? FALLBACK_CENTER.lat, lng: e.latLng?.lng() ?? FALLBACK_CENTER.lng })}
          options={{
            disableDefaultUI: false,
            clickableIcons: true,
            streetViewControl: false,
            mapTypeControl: false,
            fullscreenControl: false,
            gestureHandling: "greedy",
          }}
        >
          {value && (
            <Marker
              position={value}
              draggable
              onDragEnd={(e) => {
                const lat = e.latLng?.lat();
                const lng = e.latLng?.lng();
                if (lat !== undefined && lng !== undefined) pick({ lat, lng });
              }}
            />
          )}
        </GoogleMap>

        {/* Places search over the map — type a locality and pick a suggestion. */}
        <div className="absolute left-2 top-2 z-10 w-[240px] max-w-[calc(100%-16px)]">
          <Autocomplete onLoad={(ac) => (autocompleteRef.current = ac)} onPlaceChanged={handlePlaceChanged}>
            <input
              type="text"
              placeholder="Search area, street or landmark…"
              className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm shadow-md outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            />
          </Autocomplete>
        </div>
      </div>
    </LoadScript>
  );
}
