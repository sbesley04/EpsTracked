import dataset from "@/data/dataset.json";
import { yearOf } from "./format";
import type { Dataset, EpsEvent, Entity, Connection, Summary } from "./types";

const data = dataset as unknown as Dataset;
const eventsById = new Map(data.events.map((e) => [e.eventId, e]));

const entitiesById = new Map(data.entities.map((e) => [e.id, e]));

export function getAllEvents(): EpsEvent[] {
  return data.events;
}

export function getFlaggedEvents(): EpsEvent[] {
  return data.events.filter((e) => e.traffickingFlag);
}

export function getEventById(eventId: string): EpsEvent | undefined {
  return eventsById.get(eventId);
}

const eventsByThread = new Map<string, EpsEvent[]>();
data.events.forEach((e) => {
  const list = eventsByThread.get(e.threadId);
  if (list) list.push(e);
  else eventsByThread.set(e.threadId, [e]);
});

export function getEventsByThread(threadId: string): EpsEvent[] {
  return eventsByThread.get(threadId) ?? [];
}

/** The profiles involved in an event, without repeats, actors first. */
export function entityIdsOf(event: EpsEvent): string[] {
  return [...new Set([...event.actorIds, ...event.recipientIds])];
}

export function getEventsByEntity(entityId: string): EpsEvent[] {
  return data.events.filter(
    (e) => e.actorIds.includes(entityId) || e.recipientIds.includes(entityId)
  );
}

export function getAllEntities(): Entity[] {
  return data.entities;
}

export function getEntityById(entityId: string): Entity | undefined {
  return entitiesById.get(entityId);
}

/** The current id for a profile id used before profiles were rebuilt. */
export function resolveLegacyId(id: string): string | undefined {
  return Object.hasOwn(data.legacyIds, id) ? data.legacyIds[id] : undefined;
}

export function getConnectionsForEntity(entityId: string): Connection[] {
  return data.connections.filter(
    (c) => c.source === entityId || c.target === entityId
  );
}

export function getSummary(): Summary {
  return data.summary;
}

export function getEntityName(entityId: string): string {
  const entity = getEntityById(entityId);
  return entity?.name ?? entityId;
}

/** Dated events per year in which the entity is the actor or recipient. */
export function getEntityTimeline(entityId: string): {
  year: string;
  total: number;
  flagged: number;
}[] {
  const events = getEventsByEntity(entityId);
  const map: Record<string, { total: number; flagged: number }> = {};
  events.forEach((e) => {
    const year = yearOf(e.dateNormalized);
    if (!year) return;
    if (!map[year]) map[year] = { total: 0, flagged: 0 };
    map[year].total++;
    if (e.traffickingFlag) map[year].flagged++;
  });
  return Object.entries(map)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, v]) => ({ year, ...v }));
}
