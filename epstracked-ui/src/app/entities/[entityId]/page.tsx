import {
  getEntityById,
  getEventsByEntity,
  getConnectionsForEntity,
  getEntityName,
  entityIdsOf,
  resolveLegacyId,
} from "@/lib/data";
import { EVENT_TYPE_LABELS } from "@/lib/types";
import { notFound, permanentRedirect } from "next/navigation";
import { decodeParam, entityHref } from "@/lib/format";
import Link from "next/link";
import ShowMore from "@/components/ShowMore";
import EventsTable from "@/components/EventsTable";
import PageHeader from "@/components/PageHeader";
import SplitBar from "@/components/SplitBar";

interface Props {
  params: Promise<{ entityId: string }>;
  searchParams: Promise<{ with?: string | string[] }>;
}

export default async function EntityDetailPage({ params, searchParams }: Props) {
  const entityId = decodeParam((await params).entityId);
  const entity = getEntityById(entityId);
  if (!entity) {
    const currentId = resolveLegacyId(entityId);
    if (currentId) permanentRedirect(entityHref(currentId));
    return notFound();
  }

  const allEvents = getEventsByEntity(entityId);
  const connections = [...getConnectionsForEntity(entityId)].sort(
    (a, b) => b.count - a.count
  );

  // ?with=<entityId> narrows the events to those shared with another entity.
  const withParam = (await searchParams).with;
  const withId = typeof withParam === "string" ? withParam : undefined;
  const withEntity = withId ? getEntityById(resolveLegacyId(withId) ?? withId) : undefined;
  const events = withEntity
    ? allEvents.filter((e) => entityIdsOf(e).includes(withEntity.id))
    : allEvents;
  const pageHref = entityHref(entityId);

  const maxShared = connections[0]?.count ?? 1;
  const types = Object.entries(entity.eventTypes).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <PageHeader title={entity.name}>
        {entity.totalEvents.toLocaleString()} {entity.totalEvents === 1 ? "event" : "events"}: the
        actor in {entity.asActor.toLocaleString()} and the recipient in{" "}
        {entity.asRecipient.toLocaleString()}. The text of {entity.flaggedEvents.toLocaleString()} was
        flagged, which describes the passages and not the person.
      </PageHeader>

      <div className="grid lg:grid-cols-[1fr_20rem] gap-x-16 gap-y-10 mb-16">
        {connections.length > 0 && (
          <section className="min-w-0">
            <h2 className="text-2xl font-bold tracking-tight">Shares events with</h2>
            <p className="text-soft mt-1 mb-3">
              Select a name to list only the events the two have in common.
            </p>
            <ShowMore>
              {connections.map((conn) => {
                const otherId = conn.source === entityId ? conn.target : conn.source;
                const active = otherId === withEntity?.id;
                return (
                  <li key={`${conn.source}-${conn.target}`} className="flex items-center">
                    <Link
                      href={`${pageHref}?with=${encodeURIComponent(otherId)}#events`}
                      scroll={false}
                      aria-current={active || undefined}
                      className={`flex-1 min-w-0 grid grid-cols-[minmax(0,8.5rem)_1fr_2.5rem] md:grid-cols-[16rem_1fr_3rem] items-center gap-4 px-3 py-2 ${
                        active ? "bg-ink text-sheet" : "hover:bg-sheet"
                      }`}
                    >
                      <span className="font-semibold truncate">{getEntityName(otherId)}</span>
                      <SplitBar total={conn.count} flagged={conn.flaggedCount} max={maxShared} />
                      <span className=" text-right">{conn.count}</span>
                    </Link>
                    <Link
                      href={entityHref(otherId)}
                      className="link px-3 py-2"
                      aria-label={`Open the page for ${getEntityName(otherId)}`}
                    >
                      Open
                    </Link>
                  </li>
                );
              })}
            </ShowMore>
          </section>
        )}

        <section>
          <h2 className="text-2xl font-bold tracking-tight mb-3">Types of event</h2>
          <dl className="space-y-1.5">
            {types.map(([type, count]) => (
              <div key={type} className="flex justify-between gap-4">
                <dt>{EVENT_TYPE_LABELS[type] ?? type}</dt>
                <dd className="text-soft">{count}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section id="events">
        <div className="flex items-baseline gap-x-5 gap-y-1 flex-wrap mb-4">
          <h2 className="text-2xl font-bold tracking-tight">
            {withEntity ? `Events shared with ${withEntity.name}` : "All events"}
          </h2>
          {withEntity && (
            <Link href={`${pageHref}#events`} scroll={false} className="link">
              Show all events
            </Link>
          )}
        </div>
        <EventsTable key={withEntity?.id ?? "all"} events={events} />
      </section>
    </>
  );
}
