export const DASH_TZ = "Africa/Cairo";

const regionNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

/** Flag image URL (Windows can't render flag emojis). */
export function flagUrl(code: string | null): string | null {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return null;
  return `https://flagcdn.com/20x15/${code.toLowerCase()}.png`;
}

export function countryName(code: string | null): string {
  if (!code) return "Unknown";
  try {
    return regionNames?.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", {
    timeZone: DASH_TZ,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

/** YYYY-MM-DD in the dashboard timezone. */
export function dayKey(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: DASH_TZ });
}

export function formatDuration(seconds: number | null): string {
  if (seconds == null) return "—";
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m}m ${seconds % 60}s`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

/** "linkedin.com", "direct", or "internal" for in-site navigation. */
export function referrerSource(referrer: string | null): string {
  if (!referrer) return "direct";
  if (referrer.startsWith("internal:")) return "internal";
  try {
    return new URL(referrer).hostname.replace(/^www\./, "");
  } catch {
    return referrer.slice(0, 40);
  }
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}
