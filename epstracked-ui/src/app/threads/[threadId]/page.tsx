import { getEventsByThread, getEntityById } from "@/lib/data";
import { notFound } from "next/navigation";
import Link from "next/link";
import EventTypeBadge from "@/components/EventTypeBadge";
import LikelihoodBadge from "@/components/LikelihoodBadge";
import { decodeParam, entityHref, eventHref } from "@/lib/format";
import { ArrowLeft, FileText, Quote, Users } from "lucide-react";

interface Props {
  params: Promise<{ threadId: string }>;
}

const CARD = { background: "#1a1a2e", borderColor: "#2a2a3e" };

export default async function ThreadDetailPage({ params }: Props) {
  const threadId = decodeParam((await params).threadId);
  const events = [...getEventsByThread(threadId)].sort((a, b) =>
    a.eventId.localeCompare(b.eventId)
  );
  if (events.length === 0) return notFound();

  const subject = events[0].subject || "No subject";
  const flagged = events.filter((e) => e.traffickingFlag).length;
  const threadPrior = events[0].threadTraffickingLikelihood;

  // Entities involved in this thread, as actor or recipient, by frequency.
  const entityCounts = new Map<string, number>();
  events.forEach((e) => {
    [e.actorEntityId, e.recipientEntityId].forEach((id) => {
      if (id) entityCounts.set(id, (entityCounts.get(id) ?? 0) + 1);
    });
  });
  const entities = [...entityCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => ({ id, count, entity: getEntityById(id) }));

  return (
    <div className="p-4 md:p-8 max-w-5xl">
      <Link
        href="/threads"
        className="inline-flex items-center gap-1.5 text-sm mb-6 transition-colors"
        style={{ color: "#9999b5" }}
      >
        <ArrowLeft size={16} /> Back to Threads
      </Link>

      <div className="mb-6">
        <div className="flex items-center gap-2 mb-1">
          <FileText size={20} style={{ color: "#6366f1" }} />
          <h1 className="text-xl md:text-2xl font-bold" style={{ color: "#e4e4ef" }}>
            {subject}
          </h1>
        </div>
        <p className="text-xs font-mono break-all" style={{ color: "#9999b5" }}>
          {threadId}
        </p>
        <p className="text-sm mt-2" style={{ color: "#9999b5" }}>
          {events.length} extracted {events.length === 1 ? "event" : "events"}
          {" · "}
          <span style={{ color: flagged > 0 ? "#fca5a5" : "#9999b5" }}>
            {flagged} flagged
          </span>
          {" · "}thread prior {(threadPrior * 100).toFixed(0)}%
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Events in extraction order */}
        <div className="lg:col-span-2 space-y-3">
          {events.map((event) => (
            <Link
              key={event.eventId}
              href={eventHref(event.eventId)}
              className="block rounded-xl border p-4 transition-colors hover:bg-[#1e1e35]"
              style={CARD}
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {event.traffickingFlag && (
                      <span
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                        style={{ background: "#ef4444" }}
                      />
                    )}
                    <span className="text-sm font-medium" style={{ color: "#e4e4ef" }}>
                      {event.actor} → {event.recipient}
                    </span>
                    <EventTypeBadge type={event.eventType} />
                  </div>
                  <p className="text-xs mt-1" style={{ color: "#9999b5" }}>
                    {event.dateNormalized
                      ? `${event.dateNormalized} (${event.dateConfidence})`
                      : "Undated"}
                    {event.locationNormalized && ` · ${event.locationNormalized}`}
                  </p>
                </div>
                <LikelihoodBadge value={event.traffickingLikelihood} />
              </div>
              <p className="text-sm leading-relaxed" style={{ color: "#c4c4d4" }}>
                {event.eventDescription}
              </p>
              {event.quotedEvidence && (
                <p
                  className="text-xs leading-relaxed italic mt-2 pl-3 border-l-2 flex gap-1.5"
                  style={{ color: "#9999b5", borderColor: "#6366f1" }}
                >
                  <Quote size={12} className="flex-shrink-0 mt-0.5" />
                  <span>{event.quotedEvidence}</span>
                </p>
              )}
            </Link>
          ))}
        </div>

        {/* Entities */}
        <div>
          <div className="rounded-xl border p-5" style={CARD}>
            <h2
              className="text-sm font-semibold flex items-center gap-2 mb-3"
              style={{ color: "#e4e4ef" }}
            >
              <Users size={16} style={{ color: "#8b5cf6" }} /> Entities ({entities.length})
            </h2>
            <div className="space-y-1">
              {entities.map(({ id, count, entity }) =>
                entity ? (
                  <Link
                    key={id}
                    href={entityHref(id)}
                    className="flex items-center justify-between p-2 rounded-lg transition-colors hover:bg-[#1e1e35]"
                  >
                    <span className="text-sm" style={{ color: "#e4e4ef" }}>
                      {entity.name}
                    </span>
                    <span className="text-xs" style={{ color: "#9999b5" }}>
                      {count}
                    </span>
                  </Link>
                ) : null
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
