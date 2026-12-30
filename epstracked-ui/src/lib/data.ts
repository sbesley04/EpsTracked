import dataset from "@/data/dataset.json";
import { yearOf } from "./format";
import type { Dataset, EpsEvent, Entity, Connection, Summary } from "./types";

const data = dataset as unknown as Dataset;
const eventsById = new Map(data.events.map((e) => [e.eventId, e]));

/**
 * Profiles that mix events about different people, because the extraction
 * step gave several people the same ID. They stay hidden until profiles are
 * rebuilt from the names on each event.
 */
const WITHHELD_ENTITY_IDS: ReadonlySet<string> = new Set([
  "ENT_000000",
  "ENT_000003",
  "ENT_000007",
  "ENT_000011",
  "ENT_000012",
  "ENT_000015",
  "ENT_000048",
  "ENT_000054",
  "ENT_000107",
  "ENT_000255",
  "ENT_000284",
  "null",
]);

const connections = data.connections.filter(
  (c) => !WITHHELD_ENTITY_IDS.has(c.source) && !WITHHELD_ENTITY_IDS.has(c.target)
);
const entities = data.entities
  .filter((e) => !WITHHELD_ENTITY_IDS.has(e.id))
  .map((e) => {
    const visible = e.connections.filter((id) => !WITHHELD_ENTITY_IDS.has(id));
    return { ...e, connections: visible, connectionCount: visible.length };
  });
const entitiesById = new Map(entities.map((e) => [e.id, e]));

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

export function getEventsByEntity(entityId: string): EpsEvent[] {
  return data.events.filter(
    (e) => e.actorEntityId === entityId || e.recipientEntityId === entityId
  );
}

export function getAllEntities(): Entity[] {
  return entities;
}

export function getEntityById(entityId: string): Entity | undefined {
  return entitiesById.get(entityId);
}

export function getConnectionsForEntity(entityId: string): Connection[] {
  return connections.filter(
    (c) => c.source === entityId || c.target === entityId
  );
}

export function getSummary(): Summary {
  return { ...data.summary, totalEntities: entities.length };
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
