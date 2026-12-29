import { getFlaggedEvents } from "@/lib/data";
import EventsTable from "@/components/EventsTable";
import PageHeader from "@/components/PageHeader";

export default function FlaggedPage() {
  const flagged = getFlaggedEvents();

  return (
    <>
      <PageHeader title="Flagged events">
        {flagged.length.toLocaleString()} events whose text the model linked to trafficking
        indicators. Most are allegations reported by someone else, and a flag is not a finding about
        anyone named.
      </PageHeader>
      <EventsTable events={flagged} flaggedOnly />
    </>
  );
}
