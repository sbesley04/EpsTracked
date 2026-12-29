import { getAllEvents } from "@/lib/data";
import EventsTable from "@/components/EventsTable";
import PageHeader from "@/components/PageHeader";

export default function EventsPage() {
  const events = getAllEvents();

  return (
    <>
      <PageHeader title="Events">
        Everything the model extracted: {events.length.toLocaleString()} messages, allegations and
        actions. Select one to read the text it came from.
      </PageHeader>
      <EventsTable events={events} />
    </>
  );
}
