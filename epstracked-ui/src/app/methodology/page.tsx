import evaluation from "@/data/evaluation.json";
import { getSummary } from "@/lib/data";
import { FlaskConical, ShieldAlert } from "lucide-react";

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

const CARD = { background: "#1a1a2e", borderColor: "#2a2a3e" };

const STAGES: { title: string; body: string }[] = [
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
    body: "Each thread gets a prior; each event gets a 0–1 likelihood anchored to that prior, a confidence score, the triggering indicators and a short rationale. Events scoring 0.5 or more are flagged.",
  },
  {
    title: "Deduplication",
    body: "Events describing the same real-world occurrence across threads are collapsed so widely reported allegations are not counted many times.",
  },
];

function pct(x: number): string {
  return `${(x * 100).toFixed(0)}%`;
}

export default function MethodologyPage() {
  const summary = getSummary();
  const evalData = evaluation as unknown as Evaluation;
  const agreement = evalData.round7.agreement;

  return (
    <div className="p-4 md:p-8 max-w-4xl">
      <div className="mb-6 md:mb-8">
        <div className="flex items-center gap-3 mb-1">
          <FlaskConical size={22} style={{ color: "#a5b4fc" }} />
          <h1 className="text-2xl font-bold" style={{ color: "#e4e4ef" }}>
            Methodology
          </h1>
        </div>
        <p className="text-sm" style={{ color: "#9999b5" }}>
          How the {summary.totalEvents.toLocaleString()} events in this dashboard
          were produced, how accurate the trafficking flag is, and how to read it.
        </p>
      </div>

      {/* How to read the scores */}
      <section
        className="rounded-xl border p-5 mb-6"
        style={{ background: "rgba(239, 68, 68, 0.06)", borderColor: "rgba(239, 68, 68, 0.25)" }}
      >
        <h2 className="text-sm font-semibold flex items-center gap-2 mb-2" style={{ color: "#fca5a5" }}>
          <ShieldAlert size={16} /> Scores describe text, not people
        </h2>
        <p className="text-sm leading-relaxed" style={{ color: "#c4c4d4" }}>
          A flag or likelihood score means a passage contains trafficking-related
          language. It is not a finding that any named person was involved in
          trafficking, and many people in these documents are not accused of any
          crime. Scores come from LLM prompting: they are not calibrated
          probabilities and may vary between runs. Allegations are labeled as
          reported allegations, and every event links to its source thread so it
          can be checked against the original text.
        </p>
      </section>

      {/* Pipeline */}
      <section className="rounded-xl border p-5 mb-6" style={CARD}>
        <h2 className="text-sm font-semibold mb-4" style={{ color: "#e4e4ef" }}>
          Pipeline
        </h2>
        <ol className="space-y-3">
          {STAGES.map((s, i) => (
            <li key={s.title} className="flex gap-3">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                style={{ background: "rgba(99, 102, 241, 0.15)", color: "#a5b4fc" }}
              >
                {i + 1}
              </span>
              <div>
                <p className="text-sm font-medium" style={{ color: "#e4e4ef" }}>
                  {s.title}
                </p>
                <p className="text-xs leading-relaxed mt-0.5" style={{ color: "#9999b5" }}>
                  {s.body}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Evaluation */}
      <section className="rounded-xl border p-5 mb-6" style={CARD}>
        <h2 className="text-sm font-semibold mb-1" style={{ color: "#e4e4ef" }}>
          How accurate is the flag?
        </h2>
        <p className="text-xs mb-4" style={{ color: "#9999b5" }}>
          The model&apos;s flag compared with hand labels on samples of 20–25
          threads per calibration round; prompts were revised between rounds. Precision: share of flagged events a
          human also flagged. Recall: share of human-flagged events the model
          caught.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid #2a2a3e", color: "#9999b5" }}>
                {["Round", "Annotator", "Labeled events", "Precision", "Recall", "F1"].map((h) => (
                  <th key={h} className="text-left px-3 py-2 text-xs font-semibold uppercase tracking-wider">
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
                    <tr key={`${key}-${who}`} style={{ borderBottom: "1px solid #2a2a3e", color: "#c4c4d4" }}>
                      <td className="px-3 py-2">{label}</td>
                      <td className="px-3 py-2">{who.replace("annotator_", "Annotator ")}</td>
                      <td className="px-3 py-2">{s.labeled}</td>
                      <td className="px-3 py-2">{pct(s.precision)}</td>
                      <td className="px-3 py-2">{pct(s.recall)}</td>
                      <td className="px-3 py-2 font-semibold" style={{ color: "#e4e4ef" }}>
                        {s.f1.toFixed(2)}
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
        <p className="text-xs mt-3 leading-relaxed" style={{ color: "#9999b5" }}>
          In Round 7, the final configuration, the two annotators independently agreed on{" "}
          {pct(agreement.agreement)} of {agreement.events}{" "}
          events (Cohen&apos;s
          κ = {agreement.kappa.toFixed(2)}). In practice the flag is precise but
          misses some events a human would flag, so an unflagged event is not
          evidence that a passage is irrelevant.
        </p>
      </section>

      {/* Limitations */}
      <section className="rounded-xl border p-5" style={CARD}>
        <h2 className="text-sm font-semibold mb-3" style={{ color: "#e4e4ef" }}>
          Limitations
        </h2>
        <ul className="space-y-2 text-xs leading-relaxed list-disc pl-4" style={{ color: "#c4c4d4" }}>
          <li>
            Coverage: {summary.totalThreads.toLocaleString()} email threads from a
            single release of estate documents — a small part of the public
            material, which also includes financial records, flight logs, legal
            filings and images that were not processed.
          </li>
          <li>
            Extraction errors: coreference, deduplication and actor attribution
            are error-prone and errors compound across stages. An event may be
            attributed to the wrong person or a reported claim stored without
            enough context.
          </li>
          <li>
            Evaluation samples are small and, except in Round 7, labeled by a
            single annotator.
          </li>
        </ul>
      </section>
    </div>
  );
}
