import Link from "next/link";
import { getEntityById, getEntityTimeline } from "@/lib/data";
import { entityHref, pct } from "@/lib/format";
import PageHeader from "@/components/PageHeader";
import YearColumns from "@/components/YearColumns";

interface NarrativeEntity {
  id: string;
  heading: string;
  paragraphs: string[];
}

// Figures in these paragraphs were checked against src/data/dataset.json.
// The headline stats line under each heading is computed from the data.
const NARRATIVES: NarrativeEntity[] = [
  {
    id: "ENT_000001",
    heading: "Jeffrey Epstein",
    paragraphs: [
      "The most central figure in the corpus. Appears as actor in 1,166 events and recipient in 584; dated events span 1981–2019.",
      "Over 40% of all events involving Epstein were flagged for trafficking indicators, the highest absolute count of any entity. His top co-occurring entity is the unnamed accuser (685 interactions, 65% flagged), followed by Michael Wolff (113) and John Sullivan (110). He shares 48 interactions with Ghislaine Maxwell (69% flagged).",
      "Top recurring indicators include procurement of young women, massage/entertainment pretexts, and transportation logistics for unnamed individuals.",
      "Most active years in the dated record: 2015–2017 (media exposure period), followed by 2011.",
    ],
  },
  {
    id: "ENT_000015",
    heading: "Ghislaine Maxwell",
    paragraphs: [
      "Two-thirds of the events involving her are flagged, the highest share among these five entities. About half of those flagged events are reported allegations by third parties.",
      "Appears predominantly in reported allegations (49 events) and communicative events (37). Shares 48 interactions with Epstein and 40 with the unnamed accuser.",
      "Top indicators: “alleged procurer of young women,” “instruction to appear pre-pubescent,” “procurement.”",
      "Dated events span 1990–2019, concentrated in 2011 and 2015 (the civil litigation period).",
    ],
  },
  {
    id: "ENT_000009",
    heading: "Donald Trump",
    paragraphs: [
      "Appears mostly in reported allegations (128 of 172 events), largely as the actor named in media coverage and civil filings referencing past social ties to Epstein.",
      "64 events have confirmed dates, spanning 1993–2019 and peaking in 2016. Trafficking-flagged events are concentrated in the reported allegation category rather than direct communicative or realized events, suggesting most flagged language comes from third-party accounts rather than direct documented interaction.",
      "Top co-entities: the unnamed accuser (107 interactions) and Jeffrey Epstein (39).",
    ],
  },
  {
    id: "ENT_000011",
    heading: "John Sullivan",
    paragraphs: [
      "Appears primarily in communicative events (86), logistics, scheduling, and correspondence. 133 events have confirmed dates spanning 2003–2019.",
      "Flagged rate (about a quarter) is relatively low, suggesting a more administrative role. Co-occurs frequently with Epstein (110 interactions) in email threads but events are largely operational in nature.",
      "Trafficking indicators where present tend to involve contextual proximity (same threads as procurement events) rather than direct flagging language.",
    ],
  },
  {
    id: "ENT_000070",
    heading: "Michael Wolff",
    paragraphs: [
      "Primarily appears as a journalist/author source figure, 90 of his 118 events are communicative, nearly all of them with Epstein (113 interactions).",
      "Active 2004–2019, with a concentration around 2015–2016 during the media scrutiny period. The flagged rate largely reflects the content he reported on (e.g., accounts of Epstein’s behavior) rather than direct involvement.",
      "The lowest flagged share among the five (about a fifth), consistent with a media intermediary role.",
    ],
  },
];

export default function NarrativePage() {
  return (
    <>
      <PageHeader title="Narrative">
        What the extracted events say about five people who appear often in the emails. Select a year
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
                  {n.paragraphs.map((p, i) => (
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
