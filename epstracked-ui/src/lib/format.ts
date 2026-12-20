// Dataset-free helpers, safe to import from client components.
// (Importing "@/lib/data" in a "use client" file ships the whole 5 MB
// dataset to the browser.)

export function getLikelihoodLevel(likelihood: number): {
  label: string;
  color: string;
  bg: string;
} {
  if (likelihood >= 0.7)
    return { label: "High", color: "text-red-400", bg: "bg-red-500/20" };
  if (likelihood >= 0.4)
    return {
      label: "Medium",
      color: "text-amber-400",
      bg: "bg-amber-500/20",
    };
  if (likelihood >= 0.2)
    return { label: "Low", color: "text-blue-400", bg: "bg-blue-500/20" };
  return {
    label: "Minimal",
    color: "text-slate-400",
    bg: "bg-slate-500/20",
  };
}

export function truncate(text: string, n: number): string {
  if (!text) return "";
  return text.length > n ? `${text.slice(0, n).trimEnd()}…` : text;
}

/** URL path for an entity; some entity IDs contain spaces, ";", "," or "|". */
export function entityHref(entityId: string): string {
  return `/entities/${encodeURIComponent(entityId)}`;
}

/** URL path for an event. */
export function eventHref(eventId: string): string {
  return `/events/${encodeURIComponent(eventId)}`;
}

/** Decode a dynamic route segment; Next.js passes it percent-encoded. */
export function decodeParam(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Four-digit year of a normalized date, or null if it has none. */
export function yearOf(dateNormalized: string): string | null {
  const year = (dateNormalized || "").substring(0, 4);
  return /^\d{4}$/.test(year) ? year : null;
}

/** URL path for a source thread. */
export function threadHref(threadId: string): string {
  return `/threads/${encodeURIComponent(threadId)}`;
}
