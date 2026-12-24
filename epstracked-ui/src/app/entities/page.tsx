import { getAllEntities } from "@/lib/data";
import EntitiesList from "@/components/EntitiesList";

export default function EntitiesPage() {
  const entities = getAllEntities();

  // Send only what the list shows; per-person averages stay off the page.
  const listItems = entities.map(
    ({ id, name, asActor, totalEvents, flaggedEvents, connectionCount, eventTypes }) => ({
      id, name, asActor, totalEvents, flaggedEvents, connectionCount, eventTypes,
    })
  );

  return (
    <div className="p-4 md:p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold" style={{ color: "#e4e4ef" }}>
          Entities
        </h1>
        <p className="text-sm mt-1" style={{ color: "#9999b5" }}>
          {entities.length.toLocaleString()} unique actors and recipients extracted from the document corpus
        </p>
      </div>
      <EntitiesList entities={listItems} />
    </div>
  );
}
