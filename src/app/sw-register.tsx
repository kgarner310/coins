"use client";

import { useEffect } from "react";

/** Registers the minimal service worker that makes the app installable. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Install prompt is a nice-to-have; the app works without it.
      });
    }
  }, []);
  return null;
}
