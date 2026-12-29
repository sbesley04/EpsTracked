import { getAllEntities } from "@/lib/data";
import EntitiesList from "@/components/EntitiesList";
import PageHeader from "@/components/PageHeader";

export default function EntitiesPage() {
  // Send only what the list shows; per-person averages stay off the page.
  const entities = getAllEntities().map(
    ({ id, name, totalEvents, flaggedEvents, connectionCount }) => ({
      id,
      name,
      totalEvents,
      flaggedEvents,
      connectionCount,
    })
  );

  return (
    <>
      <PageHeader title="Entities">
        {entities.length} people, groups and organizations named in the events. The yellow part of a
        bar counts events whose text was flagged; it says nothing about the person.
      </PageHeader>
      <EntitiesList entities={entities} />
    </>
  );
}
