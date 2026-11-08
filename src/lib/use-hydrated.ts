"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** SSR-safe hydration flag: false on the server & first paint, true on the client. */
export function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}
