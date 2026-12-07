"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Survives client-side navigations; used as the "referrer" for in-site moves.
let previousPath: string | null = null;
let lastSent = { path: "", at: 0 };

function send(payload: Record<string, unknown>, beacon = false) {
  const body = JSON.stringify(payload);
  if (beacon && navigator.sendBeacon) {
    navigator.sendBeacon("/api/track", new Blob([body], { type: "application/json" }));
    return;
  }
  fetch("/api/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
  }).catch(() => {});
}

/** Records one page view per route and how long the visitor stayed. */
export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    // React dev StrictMode runs effects twice — skip the duplicate.
    const now = Date.now();
    if (lastSent.path === pathname && now - lastSent.at < 1000) return;
    lastSent = { path: pathname, at: now };

    const id = crypto.randomUUID();
    const start = now;

    // Read & strip ?ref=... so shared URLs stay clean.
    const url = new URL(window.location.href);
    const ref = url.searchParams.get("ref");
    if (ref) {
      url.searchParams.delete("ref");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }

    send({
      type: "view",
      id,
      path: pathname,
      referrer: previousPath ? `internal:${previousPath}` : document.referrer || null,
      ref,
      language: navigator.language,
      screen: `${window.screen.width}x${window.screen.height}`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    });
    previousPath = pathname;

    const leave = () =>
      send({ type: "leave", id, seconds: Math.round((Date.now() - start) / 1000) }, true);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") leave();
    };

    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", onVisibility);
      leave();
    };
  }, [pathname]);

  return null;
}
