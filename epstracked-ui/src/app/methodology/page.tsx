import evaluation from "@/data/evaluation.json";
import { getAllEvents, getSummary } from "@/lib/data";
import { pct } from "@/lib/format";
import PageHeader from "@/components/PageHeader";

// Copied from results/trafficking_eval.json (produced by
// scripts/eval_metrics.py); refresh it when the results are regenerated.
interface Scores {
  labeled: number;
  threads: number;
  precision: number;
  recall: number;
  f1: number;
}
interface Evaluation {
  round3: Record<string, Scores>;
  round4: Record<string, Scores>;
  round6: Record<string, Scores>;
  round7: Record<string, Scores> & {
    agreement: { kappa: number; agreement: number; events: number };
  };
}

const ROUNDS: { key: "round3" | "round4" | "round6" | "round7"; label: string }[] = [
  { key: "round3", label: "Round 3" },
  { key: "round4", label: "Round 4" },
  { key: "round6", label: "Round 6" },
  { key: "round7", label: "Round 7 (final)" },
];

const FLAG_THRESHOLD = 0.5;

const stages = (total: number, offRule: number): { title: string; body: string }[] => [
  {
    title: "Relevance filtering",
    body: "A sample of threads from the House Oversight release was scored for trafficking relevance on a 1–5 scale; threads scoring 3 or higher were kept.",
  },
  {
    title: "Event and entity extraction",
    body: "An LLM extracts discrete events (actor, recipient, description, quoted evidence) and the people and organizations they involve, resolving coreference within each thread.",
  },
  {
    title: "Time and place normalization",
    body: "Dates are normalized to ISO 8601 and locations to “Venue, City, Country”, each with a confidence label (exact, approximate, inferred, unknown).",
  },
  {
    title: "Trafficking-likelihood scoring",
    body: `Each thread gets a prior; each event gets a 0–1 likelihood anchored to that prior, a confidence score, the triggering indicators and a short rationale. Events scoring 0.5 or more are meant to be flagged; ${offRule} of the ${total.toLocaleString()} do not follow that rule.`,
  },
  {
    title: "Deduplication",
    body: "The model was asked to merge events that describe the same occurrence. Many repeats remain, because the same message or news story often appears in several threads. Counts of events are not counts of separate incidents.",
  },
];

export default function MethodologyPage() {
  const summary = getSummary();
  const corrected = getAllEvents().filter((e) => e.correction).length;
  const evalData = evaluation as unknown as Evaluation;
  const agreement = evalData.round7.agreement;
  const offRule = getAllEvents().filter(
    (e) => e.traffickingLikelihood >= FLAG_THRESHOLD !== e.traffickingFlag
  ).length;

  return (
    <>
      <PageHeader title="Methodology">
        How the {summary.totalEvents.toLocaleString()} events were made, how often the flag is right,
        and how to read it.
      </PageHeader>

      <div className="max-w-3xl space-y-16 text-lg leading-relaxed">
        <section>
          <h2 className="text-2xl font-bold tracking-tight mb-3">
            <span className="hl hl-draw">Scores describe text, not people</span>
          </h2>
          <p>
            A flag means a passage contains trafficking-related language. It is not a finding that
            any named person was involved in trafficking, and many people in these documents are not
            accused of any crime. Scores come from prompting a language model: they are not
            calibrated probabilities and may vary between runs. Every event links to its source
            thread and shows the passage the model cited.
          </p>
          <p className="mt-4">
            On this site, text in <span className="font-doc">this serif typeface</span> is quoted
            from the documents. Everything else was written by the model or by the authors.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-tight mb-4">From emails to events</h2>
          <ol className="list-decimal pl-6 space-y-4 marker:font-semibold">
            {stages(summary.totalEvents, offRule).map((stage) => (
              <li key={stage.title} className="pl-2">
                <h3 className="font-semibold">{stage.title}</h3>
                <p className="text-soft">{stage.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-tight mb-3">How often is the flag right?</h2>
          <p>
            Annotators labeled samples of 20 to 25 threads by hand in each round, and the prompts were
            revised between rounds. Precision is the share of flagged events a person also flagged.
            Recall is the share of events a person flagged that the model caught.
          </p>
          <div className="overflow-x-auto my-6">
            <table className="w-full text-base text-left">
              <thead>
                <tr className="text-soft">
                  {["Round", "Annotator", "Events", "Precision", "Recall", "F1"].map((h) => (
                    <th key={h} className="font-normal px-3 py-2 whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROUNDS.flatMap(({ key, label }) =>
                  Object.entries(evalData[key] as Record<string, Scores>)
                    .filter(([who]) => who.startsWith("annotator"))
                    .map(([who, s]) => (
                      <tr key={`${key}-${who}`} className="odd:bg-sheet">
                        <td className="px-3 py-2.5 whitespace-nowrap">{label}</td>
                        <td className="px-3 py-2.5">{who.replace("annotator_", "")}</td>
                        <td className="px-3 py-2.5">{s.labeled}</td>
                        <td className="px-3 py-2.5">{pct(s.precision)}</td>
                        <td className="px-3 py-2.5">{pct(s.recall)}</td>
                        <td className="px-3 py-2.5 font-semibold">{s.f1.toFixed(2)}</td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
          <p>
            In Round 7, the final configuration, the two annotators agreed on{" "}
            {pct(agreement.agreement)} of {agreement.events} events (Cohen&apos;s κ ={" "}
            {agreement.kappa.toFixed(2)}). The flag is precise but misses some events a person would
            flag, so an unflagged event is not evidence that a passage is irrelevant.
          </p>
        </section>

        <section>
          <h2 className="text-2xl font-bold tracking-tight mb-3">What to keep in mind</h2>
          <ul className="list-disc pl-6 space-y-3 marker:text-soft">
            <li>
              These {summary.totalThreads} email threads come from a single release and are a small part
              of the public material. Financial records, flight logs, legal filings and images were not
              processed.
            </li>
            <li>
              The model makes mistakes about who did what. An event may be attributed to the wrong
              person, or a reported claim stored without enough context.
            </li>
            <li>
              The evaluation samples are small and, except in Round 7, were labeled by one person.
            </li>
          </ul>
        </section>

        <section id="corrections">
          <h2 className="text-2xl font-bold tracking-tight mb-3">Corrections</h2>
          <p className="text-soft mb-4">
            <time dateTime="2026-12-24">December 24, 2026</time>
          </p>
          <ul className="list-disc pl-6 space-y-3 marker:text-soft">
            <li>
              Some profiles combined events about different people, because the extraction step gave
              them the same ID. All {summary.totalEntities} profiles were rebuilt from the names on
              each event, using a reviewed table of names. Names that could mean several people no
              longer have a profile.
            </li>
            <li>
              {corrected} events credited or described the wrong person and were corrected after
              reading their threads. Their pages say what changed. Not every event has been read
              against its thread, so more errors may remain.
            </li>
            <li>
              People described as victims or accusers no longer have a profile. Their names are shown
              only if they have spoken publicly under them.
            </li>
            <li>
              Every quotation was compared with its source thread.{" "}
              {summary.quoteMatches.exact.toLocaleString()} match, {summary.quoteMatches.close} differ in
              wording or leave parts out, and {summary.quoteMatches.unmatched} were not found. The last two groups are
              labeled wherever they appear.
            </li>
            <li>
              The model read only the first 4,000 characters of {summary.truncatedThreads} of the{" "}
              {summary.totalThreads} threads. Their pages now say so.
            </li>
          </ul>
        </section>
      </div>
    </>
  );
}
