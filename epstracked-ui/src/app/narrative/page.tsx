import Link from "next/link";
import {
  getConnectionsForEntity,
  getEntityById,
  getEntityName,
  getEntityTimeline,
  getEventsByEntity,
  getSummary,
} from "@/lib/data";
import { entityHref, pct } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import YearColumns from "@/components/YearColumns";

/** Everything the paragraphs count, so that no figure is typed in by hand. */
function factsAbout(id: string) {
  const events = getEventsByEntity(id);
  const flagged = events.filter((e) => e.traffickingFlag);
  const partners = getConnectionsForEntity(id)
    .map((c) => ({ id: c.source === id ? c.target : c.source, count: c.count }))
    .sort((a, b) => b.count - a.count);
  return {
    total: events.length,
    flagged: flagged.length,
    ofType: (type: string) => events.filter((e) => e.eventType === type).length,
    flaggedOfType: (type: string) => flagged.filter((e) => e.eventType === type).length,
    sharedWith: (other: string) => partners.find((p) => p.id === other)?.count ?? 0,
    topPartners: partners.slice(0, 2).map((p) => ({ name: getEntityName(p.id), count: p.count })),
    /** The years with the most dated events, in order of time. */
    busiestYears: (n: number) =>
      [...getEntityTimeline(id)]
        .sort((a, b) => b.total - a.total)
        .slice(0, n)
        .sort((a, b) => a.year.localeCompare(b.year)),
  };
}
type Facts = ReturnType<typeof factsAbout>;

interface NarrativeEntity {
  id: string;
  heading: string;
  paragraphs: (facts: Facts) => string[];
}

const NARRATIVES: NarrativeEntity[] = [
  {
    id: "jeffrey-epstein",
    heading: "Jeffrey Epstein",
    paragraphs: (f) => [
      `He is involved in ${f.total.toLocaleString()} of the ${getSummary().totalEvents.toLocaleString()} events, more than anyone else.`,
      `${f.flaggedOfType("reported_allegation")} of his ${f.flagged} flagged events are reported allegations: the text says what someone else claims happened.`,
      `The people he shares the most events with are ${f.topPartners.map((p) => `${p.name} (${p.count})`).join(" and ")}.`,
      `His dated events are most frequent in ${f.busiestYears(3).map((y) => y.year).join(", ")}.`,
    ],
  },
  {
    id: "ghislaine-maxwell",
    heading: "Ghislaine Maxwell",
    paragraphs: (f) => [
      `${f.ofType("reported_allegation")} of her ${f.total} events are reported allegations. News stories and an accuser’s lawsuit describe her as finding young women and girls for Epstein.`,
      `Another ${f.ofType("communicative")} are messages. Many are with Epstein, her lawyers and her press agents about how to answer those stories.`,
      `Her dated events are most frequent in ${f.busiestYears(2).map((y) => `${y.year} (${y.total})`).join(" and ")}, when newspapers were asking her for comment.`,
    ],
  },
  {
    id: "donald-trump",
    heading: "Donald Trump",
    paragraphs: (f) => [
      `${f.ofType("reported_allegation")} of his ${f.total} events are reported allegations, mostly from news stories and court filings that the emails quote or forward.`,
      `So are ${f.flaggedOfType("reported_allegation")} of his ${f.flagged} flagged events. The flagged text is mostly other people’s accounts, plus his own published remarks about Epstein.`,
      `The same stories and filings were forwarded many times, so one allegation can account for many events.`,
      `He shares ${f.sharedWith("jeffrey-epstein")} events with Jeffrey Epstein.`,
    ],
  },
  {
    id: "michael-wolff",
    heading: "Michael Wolff",
    paragraphs: (f) => [
      `A journalist and author. ${f.sharedWith("jeffrey-epstein")} of his ${f.total} events also involve Epstein, and ${f.ofType("communicative")} are messages.`,
      `${f.flagged} are flagged. In most of those, the two discuss how to respond to press coverage of the allegations, and in some Wolff suggests what Epstein should say.`,
    ],
  },
];

export default function NarrativePage() {
  return (
    <>
      <PageHeader title="Narrative">
        What the extracted events say about four people who appear often in the emails. Select a year
        to read its events.
      </PageHeader>

      <div className="space-y-20">
        {NARRATIVES.map((n) => {
          const entity = getEntityById(n.id);
          const timeline = getEntityTimeline(n.id);
          if (!entity) return null;

          return (
            <section key={n.id} className="grid lg:grid-cols-[1fr_1fr] gap-x-16 gap-y-8">
              <div className="max-w-2xl">
                <h2 className="text-3xl font-bold tracking-tight">
                  <Link href={entityHref(n.id)} className="hover:underline decoration-2 underline-offset-4">
                    {n.heading}
                  </Link>
                </h2>
                <p className="text-soft mt-1 mb-5">
                  {entity.totalEvents.toLocaleString()} events, {entity.flaggedEvents.toLocaleString()} with
                  flagged text ({pct(entity.flaggedEvents / entity.totalEvents)})
                </p>
                <div className="space-y-4 leading-relaxed">
                  {n.paragraphs(factsAbout(n.id)).map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </div>
              {timeline.length > 0 && (
                <div className="lg:sticky lg:top-24 self-start">
                  <h3 className="font-semibold mb-4">
                    {timeline.reduce((sum, d) => sum + d.total, 0).toLocaleString()} dated events by year
                  </h3>
                  <YearColumns entityId={n.id} data={timeline} />
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
