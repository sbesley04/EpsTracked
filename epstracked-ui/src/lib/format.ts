// Dataset-free helpers, safe to import from client components.
// (Importing "@/lib/data" in a "use client" file ships the whole 5 MB
// dataset to the browser.)

export function truncate(text: string, n: number): string {
  if (!text) return "";
  return text.length > n ? `${text.slice(0, n).trimEnd()}…` : text;
}

/** URL path for an entity. */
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

/** "Actor to recipient", or only the actor when the recipient is not known. */
export function parties(event: { actor: string; recipient: string }): string {
  const actor = event.actor || "Unknown";
  return event.recipient && event.recipient !== "Unknown" ? `${actor} to ${event.recipient}` : actor;
}

export function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export const TRUNCATED_NOTE = "Only the first 4,000 characters of this thread were analyzed.";
