import Link from "next/link";
import { getEntityById, getEntityTimeline } from "@/lib/data";
import { entityHref } from "@/lib/format";
import EntityTimelineChart from "@/components/EntityTimelineChart";
import { BookOpen, ArrowUpRight } from "lucide-react";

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
      "Over 40% of all events involving Epstein were flagged for trafficking indicators — the highest absolute count of any entity. His top co-occurring entity is the unnamed accuser (685 interactions, 65% flagged), followed by Michael Wolff (113) and John Sullivan (110). He shares 48 interactions with Ghislaine Maxwell (69% flagged).",
      "Top recurring indicators include procurement of young women, massage/entertainment pretexts, and transportation logistics for unnamed individuals.",
      "Most active years in the dated record: 2015–2017 (media exposure period), followed by 2011.",
    ],
  },
  {
    id: "ENT_000015",
    heading: "Ghislaine Maxwell",
    paragraphs: [
      "The highest-risk profile among the top entities. Two-thirds of her events are flagged, and her average trafficking likelihood is the highest of any entity with 100 or more events.",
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
      "64 events have confirmed dates, spanning 1993–2019 and peaking in 2016. Trafficking-flagged events are concentrated in the reported allegation category rather than direct communicative or realized events, suggesting most risk comes from third-party accounts rather than direct documented interaction.",
      "Top co-entities: the unnamed accuser (107 interactions) and Jeffrey Epstein (39).",
    ],
  },
  {
    id: "ENT_000011",
    heading: "John Sullivan",
    paragraphs: [
      "Appears primarily in communicative events (86) — logistics, scheduling, and correspondence. 133 events have confirmed dates spanning 2003–2019.",
      "Flagged rate (about a quarter) is relatively low, suggesting a more administrative role. Co-occurs frequently with Epstein (110 interactions) in email threads but events are largely operational in nature.",
      "Trafficking indicators where present tend to involve contextual proximity (same threads as procurement events) rather than direct flagging language.",
    ],
  },
  {
    id: "ENT_000070",
    heading: "Michael Wolff",
    paragraphs: [
      "Primarily appears as a journalist/author source figure — 90 of his 118 events are communicative, nearly all of them with Epstein (113 interactions).",
      "Active 2004–2019, with a concentration around 2015–2016 during the media scrutiny period. The flagged rate largely reflects the content he reported on (e.g., accounts of Epstein’s behavior) rather than direct involvement.",
      "Lowest average risk score among the five, consistent with a media intermediary role.",
    ],
  },
];

function pct(x: number): string {
  return `${Math.round(x * 100)}%`;
}

export default function NarrativePage() {
  const CARD = { background: "#1a1a2e", borderColor: "#2a2a3e" };

  return (
    <div className="p-4 md:p-8 max-w-5xl">
      {/* Header */}
      <div className="mb-6 md:mb-8">
        <div className="flex items-center gap-3 mb-1">
          <BookOpen size={22} style={{ color: "#a5b4fc" }} />
          <h1 className="text-2xl font-bold" style={{ color: "#e4e4ef" }}>
            Narrative
          </h1>
        </div>
        <p className="text-sm" style={{ color: "#9999b5" }}>
          Contextual summaries and document timelines for the five most central
          entities in the corpus.
        </p>
      </div>

      <div className="space-y-6">
        {NARRATIVES.map((n) => {
          const entity = getEntityById(n.id);
          const timeline = getEntityTimeline(n.id);

          return (
            <section
              key={n.id}
              className="rounded-xl border p-4 md:p-6"
              style={CARD}
            >
              {/* Heading */}
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <h2
                    className="text-lg md:text-xl font-bold"
                    style={{ color: "#e4e4ef" }}
                  >
                    {n.heading}
                    <span
                      className="ml-2 text-xs font-mono font-normal"
                      style={{ color: "#9999b5" }}
                    >
                      {n.id}
                    </span>
                  </h2>
                  <p
                    className="text-xs md:text-sm mt-1 font-medium"
                    style={{ color: "#a5b4fc" }}
                  >
                    {entity
                      ? `${entity.totalEvents.toLocaleString()} total events · ${entity.flaggedEvents.toLocaleString()} flagged (${pct(entity.flaggedEvents / entity.totalEvents)}) · Avg risk: ${pct(entity.avgTraffickingLikelihood)}`
                      : "Entity not found in dataset"}
                  </p>
                </div>
                {entity && (
                  <Link
                    href={entityHref(n.id)}
                    className="flex items-center gap-1 text-xs font-medium flex-shrink-0 px-2.5 py-1.5 rounded-lg border transition-colors"
                    style={{
                      borderColor: "#2a2a3e",
                      color: "#a5b4fc",
                      background: "rgba(99, 102, 241, 0.08)",
                    }}
                  >
                    Profile <ArrowUpRight size={12} />
                  </Link>
                )}
              </div>

              {/* Paragraphs */}
              <div className="space-y-2 mt-4">
                {n.paragraphs.map((p, i) => (
                  <p
                    key={i}
                    className="text-sm leading-relaxed"
                    style={{ color: "#c4c4d4" }}
                  >
                    {p}
                  </p>
                ))}
              </div>

              {/* Timeline chart */}
              <div className="mt-5 pt-5 border-t" style={{ borderColor: "#2a2a3e" }}>
                <h3
                  className="text-sm font-semibold"
                  style={{ color: "#e4e4ef" }}
                >
                  Document Timeline
                </h3>
                <p className="text-xs mt-1 mb-3" style={{ color: "#9999b5" }}>
                  Events by year in which {n.heading} appears as a primary entity
                  {timeline.length > 0 && (
                    <>
                      {" "}— {timeline.reduce((s, x) => s + x.total, 0).toLocaleString()}{" "}
                      dated events
                    </>
                  )}
                </p>
                <EntityTimelineChart data={timeline} />
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
