import Link from "next/link";
import { entityHref } from "@/lib/format";

interface YearColumnsProps {
  entityId: string;
  data: { year: string; total: number; flagged: number }[];
}

/** Dated events per year for one entity; each column opens that year. */
export default function YearColumns({ entityId, data }: YearColumnsProps) {
  const first = Number(data[0].year);
  const last = Number(data[data.length - 1].year);
  const byYear = new Map(data.map((d) => [Number(d.year), d]));
  const max = Math.max(...data.map((d) => d.total));
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);

  return (
    <div>
      <div className="flex items-end gap-px md:gap-0.5 h-40">
        {years.map((year) => {
          const d = byYear.get(year);
          if (!d) return <span key={year} className="flex-1" />;
          return (
            <Link
              key={year}
              href={`${entityHref(entityId)}?year=${year}#events`}
              title={`${year}: ${d.total} events, ${d.flagged} flagged`}
              aria-label={`${year}: ${d.total} events, ${d.flagged} flagged`}
              className="group flex-1 h-full flex flex-col justify-end"
            >
              <span
                className="bg-unmarked group-hover:bg-carbon"
                style={{ height: `${((d.total - d.flagged) / max) * 100}%` }}
              />
              <span className="bg-mark" style={{ height: `${(d.flagged / max) * 100}%` }} />
            </Link>
          );
        })}
      </div>
      <div className="flex justify-between text-sm text-soft mt-1.5">
        <span>{first}</span>
        <span>{last}</span>
      </div>
    </div>
  );
}
