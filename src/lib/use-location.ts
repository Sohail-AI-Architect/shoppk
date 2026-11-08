// Shared client hook: detect the user's location via the browser Geolocation
// API (with GPS accuracy), then reverse geocode the coordinates (debounced)
// into structured address fields. Guarantees:
//  - a failed GPS fix NEVER results in a (fake) pin — callers get an error,
//    so manual map pinning stays the only source of a location;
//  - a slow/old geocode response can never overwrite a newer selection
//    (token guard + AbortController);
//  - after the first fix a watchPosition refinement may deliver a materially
//    better fix, but any manual pin (map click / drag) stops the watch and a
//    generation counter keeps late GPS results from overwriting a newer pin;
//  - the map / marker is the single source of truth (coords state).
import { useCallback, useEffect, useRef, useState } from "react";
import {
  getCurrentPosition,
  startAccuracyRefinement,
  type RefinementHandle,
  reverseGeocode,
  GeoLocationError,
  type Coords,
  type GeocodedAddress,
} from "@/lib/geo";

function keyOf(c: Coords) {
  return `${c.lat.toFixed(6)},${c.lng.toFixed(6)}`;
}

export type PickSource = "gps" | "map" | "drag";

export function useLocationPicker(
  onGeo: (geo: GeocodedAddress, coords: Coords, source: PickSource) => void
) {
  const [coords, setCoords] = useState<Coords | null>(null);
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abort = useRef<AbortController | null>(null);
  const lastKey = useRef("");
  // Incremented on every pick; a geocode response may only commit itself when
  // it still owns the latest token — this kills stale-response overwrites
  // even if the AbortController race ever slips.
  const token = useRef(0);
  // Bumped on every pin selection (GPS or manual). Late GPS results compare
  // against the generation they started with and are dropped when a newer
  // (manual) pin has taken over.
  const generation = useRef(0);
  // Active watchPosition refinement (stopped on manual picks / unmount).
  const refinement = useRef<RefinementHandle | null>(null);
  const onGeoRef = useRef(onGeo);
  useEffect(() => {
    onGeoRef.current = onGeo;
  });

  const stopRefinement = useCallback(() => {
    refinement.current?.stop();
    refinement.current = null;
  }, []);

  const geocode = useCallback((c: Coords, source: PickSource) => {
    const myToken = ++token.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setGeocoding(true);
    setError(null);
    reverseGeocode(c, controller.signal)
      .then((geo) => {
        if (myToken !== token.current) return; // a newer pin was chosen meanwhile
        lastKey.current = keyOf(c);
        onGeoRef.current(geo, c, source);
      })
      .catch((err) => {
        if (err.name !== "AbortError" && myToken === token.current) {
          setError("Couldn't fetch an address for that pin. Please type the details manually.");
        }
      })
      .finally(() => {
        if (myToken === token.current && abort.current === controller) setGeocoding(false);
      });
  }, []);

  /** Select coordinates on the map (click, drag or GPS) and resolve the address. */
  const pick = useCallback(
    (c: Coords, source: PickSource = "map", immediate = false) => {
      // Manual selections take over: end any running accuracy watch so a late
      // GPS update can never move the user's deliberately chosen pin.
      if (source === "map" || source === "drag") stopRefinement();
      generation.current++;
      setCoords(c);
      if (typeof c.accuracy === "number") setAccuracy(Math.round(c.accuracy));
      else if (source === "map" || source === "drag") setAccuracy(null);
      setError(null);
      if (keyOf(c) === lastKey.current) return;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => geocode(c, source), immediate ? 0 : 350);
    },
    [geocode, stopRefinement]
  );

  /**
   * "Use My Current Location": asks for browser permission, gets a real GPS
   * fix (with accuracy), centers the map and reverse geocodes. When the first
   * fix is coarse, a watchPosition refines it while the user watches the map.
   * Returns whether it succeeded. On failure: error message + NO pin change.
   */
  const detect = useCallback(async (): Promise<boolean> => {
    if (locating) return false; // never overlap two GPS requests
    setLocating(true);
    setError(null);
    stopRefinement();
    try {
      const genBefore = generation.current;
      const c = await getCurrentPosition();
      // A manual map pin was chosen while GPS was running: keep it, drop the fix.
      if (generation.current !== genBefore) return false;
      lastKey.current = ""; // force re-resolve even if the pin is already there
      pick(c, "gps", true);
      // Better fixes may still arrive (coarse start): refine unless the user
      // has picked a pin manually in the meantime. GPS refinement picks bump
      // the generation too, so re-baseline after every applied update.
      let genMine = generation.current;
      refinement.current = startAccuracyRefinement(c, (better) => {
        if (generation.current !== genMine) {
          refinement.current?.stop();
          refinement.current = null;
          return;
        }
        lastKey.current = ""; // re-resolve for the improved position
        pick(better, "gps", false);
        genMine = generation.current;
      });
      return true;
    } catch (err) {
      setError(
        err instanceof GeoLocationError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Could not detect your location. Click the map to set it manually."
      );
      return false;
    } finally {
      setLocating(false);
    }
  }, [locating, pick, stopRefinement]);

  /** Abort pending geocoding work (e.g. when the dialog closes). */
  const cancel = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    abort.current?.abort();
    token.current++;
    lastKey.current = "";
    setGeocoding(false);
  }, []);

  /** Reset everything (pin, error, pending work). */
  const clear = useCallback(() => {
    cancel();
    setCoords(null);
    setAccuracy(null);
    setError(null);
  }, [cancel]);

  // Cleanup on unmount: never leave timers, watches or requests running.
  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
      abort.current?.abort();
      stopRefinement();
    };
  }, [stopRefinement]);

  return { coords, accuracy, locating, geocoding, error, detect, pick, cancel, clear };
}
