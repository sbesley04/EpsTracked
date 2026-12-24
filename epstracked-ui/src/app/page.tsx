import Link from "next/link";
import { getSummary, getAllEvents, getAllEntities } from "@/lib/data";
import { entityHref, pct, yearOf } from "@/lib/format";
import CorpusField, { type Mark } from "@/components/CorpusField";
import SplitBar from "@/components/SplitBar";

export default function OverviewPage() {
  const summary = getSummary();

  const marks: Mark[] = getAllEvents().map((e) => {
    const year = yearOf(e.dateNormalized);
    return {
      id: e.eventId,
      year: year ? Number(year) : null,
      type: e.eventType,
      likelihood: e.traffickingLikelihood,
      flagged: e.traffickingFlag,
      actor: e.actor,
      recipient: e.recipient,
    };
  });

  // Entities are not stored in rank order; rank by event count.
  const topEntities = [...getAllEntities()]
    .sort((a, b) => b.totalEvents - a.totalEvents)
    .slice(0, 10);
  const max = topEntities[0].totalEvents;

  return (
    <>
      <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.08] max-w-5xl text-balance mb-8 md:mb-12">
        {summary.totalEvents.toLocaleString()} events drawn from {summary.totalThreads} email
        threads.{" "}
        <span className="hl hl-draw px-1 -mx-1">
          {summary.flaggedEvents.toLocaleString()} contain trafficking-related language.
        </span>
      </h1>

      <CorpusField marks={marks} />

      <div className="grid lg:grid-cols-[1fr_2fr] gap-x-16 gap-y-6 mt-20">
        <div className="max-w-md">
          <h2 className="text-2xl font-bold tracking-tight">Who appears most often</h2>
          <p className="mt-3 text-soft leading-relaxed">
            Appearing here means being mentioned in the emails, sometimes by a journalist or in a
            news story. The yellow part of each bar is the share of those mentions whose text was
            flagged.
          </p>
          <p className="mt-4">
            <Link href="/entities" className="link">
              See all {summary.totalEntities} entities
            </Link>
          </p>
        </div>
        <ol>
          {topEntities.map((entity) => (
            <li key={entity.id}>
              <Link
                href={entityHref(entity.id)}
                className="grid grid-cols-[1fr_auto] md:grid-cols-[13rem_1fr_9rem] items-center gap-x-5 gap-y-1.5 px-3 -mx-3 py-2.5 hover:bg-sheet"
              >
                <span className="font-semibold first-letter:uppercase">{entity.name}</span>
                <span className="order-3 md:order-none col-span-2 md:col-span-1">
                  <SplitBar total={entity.totalEvents} flagged={entity.flaggedEvents} max={max} />
                </span>
                <span className="text-soft text-right">
                  {entity.totalEvents.toLocaleString()} events
                  <span className="sr-only">, {pct(entity.flaggedEvents / entity.totalEvents)} flagged</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
