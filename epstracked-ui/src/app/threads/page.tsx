import { getAllEvents } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import ThreadsList from "@/components/ThreadsList";

export default function ThreadsPage() {
  const events = getAllEvents();

  // Group by thread
  const threadMap: Record<string, {
    threadId: string;
    subject: string;
    eventCount: number;
    flaggedCount: number;
    maxLikelihood: number;
    entities: Set<string>;
  }> = {};

  events.forEach((e) => {
    if (!threadMap[e.threadId]) {
      threadMap[e.threadId] = {
        threadId: e.threadId,
        subject: e.subject,
        eventCount: 0,
        flaggedCount: 0,
        maxLikelihood: 0,
        entities: new Set(),
      };
    }
    const t = threadMap[e.threadId];
    t.eventCount++;
    if (e.traffickingFlag) t.flaggedCount++;
    t.maxLikelihood = Math.max(t.maxLikelihood, e.traffickingLikelihood);
    if (e.actor) t.entities.add(e.actor);
    if (e.recipient) t.entities.add(e.recipient);
  });

  const threads = Object.values(threadMap).map(({ entities, ...t }) => ({
    ...t,
    entityCount: entities.size,
    entityNames: Array.from(entities).slice(0, 5),
  }));

  return (
    <>
      <PageHeader title="Threads">
        The {threads.length} email threads the events were drawn from.
      </PageHeader>
      <ThreadsList threads={threads} />
    </>
  );
}
