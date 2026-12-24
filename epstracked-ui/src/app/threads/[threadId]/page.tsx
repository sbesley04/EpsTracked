import { entityIdsOf, getEventsByThread, getEntityById } from "@/lib/data";
import { notFound } from "next/navigation";
import Link from "next/link";
import Likelihood from "@/components/Likelihood";
import PageHeader from "@/components/PageHeader";
import Quote from "@/components/Quote";
import { EVENT_TYPE_LABELS } from "@/lib/types";
import { decodeParam, entityHref, eventHref, parties, pct, TRUNCATED_NOTE } from "@/lib/format";

interface Props {
  params: Promise<{ threadId: string }>;
}

export default async function ThreadDetailPage({ params }: Props) {
  const threadId = decodeParam((await params).threadId);
  const events = [...getEventsByThread(threadId)].sort((a, b) =>
    a.eventId.localeCompare(b.eventId)
  );
  if (events.length === 0) return notFound();

  const flagged = events.filter((e) => e.traffickingFlag).length;

  // Entities involved in this thread, as actor or recipient, by frequency.
  const entityCounts = new Map<string, number>();
  events.forEach((e) => {
    entityIdsOf(e).forEach((id) => {
      entityCounts.set(id, (entityCounts.get(id) ?? 0) + 1);
    });
  });
  const entities = [...entityCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .flatMap(([id, count]) => {
      const entity = getEntityById(id);
      return entity ? [{ id, count, name: entity.name }] : [];
    });

  return (
    <>
      <PageHeader title={events[0].subject || "No subject"}>
        <p>
          {events.length} {events.length === 1 ? "event" : "events"} extracted, {flagged} flagged. The
          model scored the thread as a whole at {pct(events[0].threadTraffickingLikelihood)}.
        </p>
        {events[0].sourceTruncated && <p className="mt-2">{TRUNCATED_NOTE}</p>}
        <p className="text-base mt-2 break-all">Source file: {threadId}</p>
      </PageHeader>

      <div className="grid lg:grid-cols-[1fr_18rem] gap-x-16 gap-y-10">
        <ol className="space-y-3">
          {events.map((event) => (
            <li key={event.eventId} className="bg-sheet px-4 md:px-7 py-6">
              {event.quotedEvidence && (
                <Quote
                  text={event.quotedEvidence}
                  match={event.quoteMatch}
                  flagged={event.traffickingFlag}
                  stroke="hl-scroll"
                  className="text-lg md:text-xl mb-5"
                />
              )}
              <div className="flex items-start gap-4">
                <Likelihood value={event.traffickingLikelihood} flagged={event.traffickingFlag} />
                <div className="min-w-0">
                  <h2 className="font-semibold break-words">
                    {event.eventId ? (
                      <Link href={eventHref(event.eventId)} className="link">
                        {parties(event)}
                      </Link>
                    ) : (
                      parties(event)
                    )}
                  </h2>
                  <p className="mt-1 leading-relaxed">{event.eventDescription}</p>
                  <p className="mt-1 text-[0.9375rem] text-soft">
                    {[
                      EVENT_TYPE_LABELS[event.eventType],
                      event.dateNormalized
                        ? `${event.dateNormalized} (${event.dateConfidence})`
                        : "no date",
                      event.locationNormalized,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>

        {entities.length > 0 && (
          <aside>
            <h2 className="text-xl font-bold tracking-tight mb-3">In this thread</h2>
            <ul className="space-y-1.5">
              {entities.map(({ id, count, name }) => (
                <li key={id} className="flex justify-between gap-4">
                  <Link href={entityHref(id)} className="link">
                    {name}
                  </Link>
                  <span className="text-soft whitespace-nowrap">
                    {count} {count === 1 ? "event" : "events"}
                  </span>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </>
  );
}
