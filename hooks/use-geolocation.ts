"use client";

import { useState, useCallback } from "react";

interface GeoPosition {
  latitude: number;
  longitude: number;
}

/**
 * Where the request for the device's location stands.
 *
 *   idle         not asked yet
 *   pending      asked, no answer yet
 *   granted      `position` is set
 *   denied       the person, or the browser's settings, said no
 *   unavailable  no location support, or the device could not get a fix
 *
 * Location is optional, but a refusal used to be swallowed without a word:
 * the member lost regional species filtering and was never told.
 */
export type GeoStatus =
  "idle" | "pending" | "granted" | "denied" | "unavailable";

export function useGeolocation() {
  const [position, setPosition] = useState<GeoPosition | null>(null);
  const [status, setStatus] = useState<GeoStatus>("idle");

  const requestPosition = useCallback(() => {
    if (!navigator.geolocation) {
      setStatus("unavailable");
      return;
    }

    setStatus("pending");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPosition({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setStatus("granted");
      },
      (error) => {
        setStatus(
          error.code === error.PERMISSION_DENIED ? "denied" : "unavailable",
        );
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  return { position, status, requestPosition };
}
