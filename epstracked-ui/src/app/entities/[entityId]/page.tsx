import {
  getEntityById,
  getEventsByEntity,
  getConnectionsForEntity,
  getEntityName,
} from "@/lib/data";
import { EVENT_TYPE_COLORS, EVENT_TYPE_LABELS } from "@/lib/types";
import { notFound } from "next/navigation";
import { decodeParam, entityHref } from "@/lib/format";
import Link from "next/link";
import EventsTable from "@/components/EventsTable";
import LikelihoodBadge from "@/components/LikelihoodBadge";
import { ArrowLeft, ArrowUpRight, Users, Activity, X } from "lucide-react";

interface Props {
  params: Promise<{ entityId: string }>;
  searchParams: Promise<{ with?: string | string[] }>;
}

export default async function EntityDetailPage({ params, searchParams }: Props) {
  const entityId = decodeParam((await params).entityId);
  const entity = getEntityById(entityId);
  if (!entity) return notFound();

  const allEvents = getEventsByEntity(entityId);
  const connections = [...getConnectionsForEntity(entityId)].sort(
    (a, b) => b.count - a.count
  );

  // ?with=<entityId> narrows the events to those shared with another entity.
  const withParam = (await searchParams).with;
  const withId = typeof withParam === "string" ? withParam : undefined;
  const withEntity = withId ? getEntityById(withId) : undefined;
  const events = withEntity
    ? allEvents.filter(
        (e) => e.actorEntityId === withEntity.id || e.recipientEntityId === withEntity.id
      )
    : allEvents;
  const pageHref = entityHref(entityId);

  const CARD = { background: "#1a1a2e", borderColor: "#2a2a3e" };

  return (
    <div className="p-4 md:p-8 max-w-6xl">
      <Link
        href="/entities"
        className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors"
        style={{ color: "#9999b5" }}
      >
        <ArrowLeft size={16} /> Back to Entities
      </Link>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: "#e4e4ef" }}>
          {entity.name}
        </h1>
        <p className="text-sm font-mono mt-1" style={{ color: "#9999b5" }}>
          {entity.id}
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        <div className="rounded-xl border p-4" style={CARD}>
          <p className="text-xs uppercase tracking-wider" style={{ color: "#9999b5" }}>Total Events</p>
          <p className="text-xl font-bold mt-1" style={{ color: "#6366f1" }}>{entity.totalEvents}</p>
        </div>
        <div className="rounded-xl border p-4" style={CARD}>
          <p className="text-xs uppercase tracking-wider" style={{ color: "#9999b5" }}>Flagged</p>
          <p className="text-xl font-bold mt-1" style={{ color: "#ef4444" }}>{entity.flaggedEvents}</p>
        </div>
        <div className="rounded-xl border p-4" style={CARD}>
          <p className="text-xs uppercase tracking-wider" style={{ color: "#9999b5" }}>As Actor</p>
          <p className="text-xl font-bold mt-1" style={{ color: "#10b981" }}>{entity.asActor}</p>
        </div>
        <div className="rounded-xl border p-4" style={CARD}>
          <p className="text-xs uppercase tracking-wider" style={{ color: "#9999b5" }}>As Recipient</p>
          <p className="text-xl font-bold mt-1" style={{ color: "#f59e0b" }}>{entity.asRecipient}</p>
        </div>
        <div className="rounded-xl border p-4" style={CARD}>
          <p className="text-xs uppercase tracking-wider" style={{ color: "#9999b5" }}>Avg Risk</p>
          <p className="text-xl font-bold mt-1" style={{ color: entity.avgTraffickingLikelihood >= 0.5 ? "#ef4444" : "#f59e0b" }}>
            {(entity.avgTraffickingLikelihood * 100).toFixed(0)}%
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Connections */}
        <div className="lg:col-span-2 rounded-xl border p-5" style={CARD}>
          <h2 className="text-sm font-semibold flex items-center gap-2 mb-1" style={{ color: "#e4e4ef" }}>
            <Users size={16} style={{ color: "#8b5cf6" }} />
            Connections ({connections.length})
          </h2>
          <p className="text-xs mb-3" style={{ color: "#9999b5" }}>
            Select a connection to see only the events the two share.
          </p>
          <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
            {connections.map((conn) => {
              const otherId = conn.source === entityId ? conn.target : conn.source;
              const active = otherId === withEntity?.id;
              return (
                <div
                  key={`${conn.source}-${conn.target}`}
                  className="flex items-center gap-2 rounded-lg transition-colors hover:bg-[#1e1e35]"
                  style={active ? { background: "rgba(99, 102, 241, 0.12)" } : undefined}
                >
                  <Link
                    href={`${pageHref}?with=${encodeURIComponent(otherId)}#events`}
                    scroll={false}
                    className="flex-1 min-w-0 flex items-center justify-between gap-3 p-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: active ? "#a5b4fc" : "#e4e4ef" }}>
                        {getEntityName(otherId)}
                      </p>
                      <p className="text-xs" style={{ color: "#9999b5" }}>
                        {conn.count} interactions
                        {conn.flaggedCount > 0 && (
                          <span style={{ color: "#fca5a5" }}> · {conn.flaggedCount} flagged</span>
                        )}
                      </p>
                    </div>
                    <LikelihoodBadge value={conn.avgLikelihood} />
                  </Link>
                  <Link
                    href={entityHref(otherId)}
                    className="p-2 mr-1 rounded-md flex-shrink-0"
                    style={{ color: "#9999b5" }}
                    title={`Open ${getEntityName(otherId)}`}
                    aria-label={`Open ${getEntityName(otherId)}`}
                  >
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              );
            })}
          </div>
        </div>

        {/* Event type breakdown */}
        <div className="rounded-xl border p-5" style={CARD}>
          <h2 className="text-sm font-semibold mb-3" style={{ color: "#e4e4ef" }}>
            Event Types
          </h2>
          <div className="space-y-2">
            {Object.entries(entity.eventTypes).map(([type, count]) => (
              <div key={type} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ background: EVENT_TYPE_COLORS[type] || "#6b7280" }} />
                  <span className="text-xs" style={{ color: "#c4c4d4" }}>
                    {EVENT_TYPE_LABELS[type] || type}
                  </span>
                </div>
                <span className="text-xs font-bold" style={{ color: "#e4e4ef" }}>{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Events */}
      <section id="events" className="scroll-mt-20">
        <div className="flex items-center gap-3 flex-wrap mb-3">
          <h2 className="text-sm font-semibold flex items-center gap-2" style={{ color: "#e4e4ef" }}>
            <Activity size={16} style={{ color: "#6366f1" }} />
            {withEntity
              ? `Events shared with ${withEntity.name} (${events.length})`
              : `Events (${events.length})`}
          </h2>
          {withEntity && (
            <Link
              href={`${pageHref}#events`}
              scroll={false}
              className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded-md border"
              style={{ borderColor: "#2a2a3e", color: "#9999b5" }}
            >
              <X size={12} /> Show all events
            </Link>
          )}
        </div>
        <EventsTable key={withEntity?.id ?? "all"} events={events} />
      </section>
    </div>
  );
}
