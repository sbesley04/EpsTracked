import { getEventById, getEventsByThread } from "@/lib/data";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import Likelihood from "@/components/Likelihood";
import PageHeader from "@/components/PageHeader";
import Quote from "@/components/Quote";
import { EVENT_TYPE_LABELS } from "@/lib/types";
import { decodeParam, entityHref, eventHref, parties, pct, threadHref, TRUNCATED_NOTE } from "@/lib/format";

interface Props {
  params: Promise<{ eventId: string }>;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.9375rem] text-soft">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

export default async function EventDetailPage({ params }: Props) {
  const eventId = decodeParam((await params).eventId);
  const event = getEventById(eventId);
  if (!event) return notFound();

  const otherThreadEvents = getEventsByThread(event.threadId).filter(
    (e) => e.eventId !== event.eventId
  );
  const indicators = (event.traffickingIndicators ?? "")
    .split(";")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <>
      <PageHeader title={parties(event)}>{event.eventDescription}</PageHeader>

      <div className="grid lg:grid-cols-[1fr_20rem] gap-x-16 gap-y-12">
        <div className="space-y-10 min-w-0">
          {event.correction && (
            <section className="max-w-3xl">
              <h2 className="text-2xl font-bold tracking-tight mb-3">Corrected</h2>
              <p className="leading-relaxed">
                The model credited or described this event wrongly. {event.correction}{" "}
                <Link href="/methodology#corrections" className="link">
                  About corrections
                </Link>
              </p>
            </section>
          )}

          {event.quotedEvidence && (
            <section className="bg-sheet px-5 md:px-10 py-8 md:py-10">
              <h2 className="text-soft mb-3">
                {event.quoteMatch === "unmatched" ? "What the model wrote" : "From the source document"}
              </h2>
              <Quote
                text={event.quotedEvidence}
                match={event.quoteMatch}
                flagged={event.traffickingFlag}
                stroke="hl-draw"
                className="text-xl md:text-2xl"
              />
            </section>
          )}

          <section className="max-w-3xl">
            <h2 className="text-2xl font-bold tracking-tight mb-3">
              {event.traffickingFlag ? "Why the model flagged it" : "Why the model did not flag it"}
            </h2>
            <p className="flex items-center gap-3 mb-4">
              <Likelihood value={event.traffickingLikelihood} flagged={event.traffickingFlag} />
              <span className="text-soft">
                likelihood. The model rated its own confidence {pct(event.judgementConfidence)} and the
                whole thread {pct(event.threadTraffickingLikelihood)}.
              </span>
            </p>
            {event.flagReasoning && <p className="leading-relaxed">{event.flagReasoning}</p>}
            {indicators.length > 0 && (
              <>
                <h3 className="font-semibold mt-6 mb-2">Indicators it cited</h3>
                <ul className="list-disc pl-5 space-y-1 marker:text-soft">
                  {indicators.map((indicator, i) => (
                    <li key={i}>{indicator}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <aside className="space-y-10">
          <dl className="space-y-4">
            <Fact label="Source thread">
              <Link href={threadHref(event.threadId)} className="link">
                {event.subject || "No subject"}
              </Link>
              {event.sourceTruncated && (
                <span className="block mt-1 text-[0.9375rem] text-soft">{TRUNCATED_NOTE}</span>
              )}
            </Fact>
            <Fact label="Type">{EVENT_TYPE_LABELS[event.eventType] ?? event.eventType}</Fact>
            <Fact label="Date">
              {event.dateNormalized ? `${event.dateNormalized} (${event.dateConfidence})` : "Not known"}
            </Fact>
            {event.locationNormalized && (
              <Fact label="Place">
                {event.locationNormalized} ({event.locationConfidence})
              </Fact>
            )}
            {event.namedInThread.length > 0 && (
              <Fact label="Named in this thread">
                <ul>
                  {event.namedInThread.map(({ id, name }) => (
                    <li key={name}>
                      {id ? (
                        <Link href={entityHref(id)} className="link">
                          {name}
                        </Link>
                      ) : (
                        name
                      )}
                    </li>
                  ))}
                </ul>
              </Fact>
            )}
            <Fact label="Event ID">{event.eventId}</Fact>
          </dl>

          {otherThreadEvents.length > 0 && (
            <section>
              <h2 className="text-xl font-bold tracking-tight mb-3">Also in this thread</h2>
              <ul className="space-y-3">
                {otherThreadEvents.slice(0, 5).map((other) => (
                  <li key={other.eventId}>
                    <Link href={eventHref(other.eventId)} className="link">
                      {parties(other)}
                    </Link>
                    <p className="text-[0.9375rem] text-soft line-clamp-2">{other.eventDescription}</p>
                  </li>
                ))}
              </ul>
              {otherThreadEvents.length > 5 && (
                <p className="mt-3">
                  <Link href={threadHref(event.threadId)} className="link">
                    See all {otherThreadEvents.length + 1} events
                  </Link>
                </p>
              )}
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
