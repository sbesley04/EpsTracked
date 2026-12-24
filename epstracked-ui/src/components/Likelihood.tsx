import { pct } from "@/lib/format";

/** An event's score, underlaid by a stroke as long as the score. */
export default function Likelihood({ value, flagged }: { value: number; flagged: boolean }) {
  return (
    <span
      className="relative inline-block w-16 h-6 bg-tint text-sm leading-6 font-semibold flex-shrink-0"
      title={`Likelihood ${pct(value)}, ${flagged ? "flagged" : "not flagged"}`}
    >
      <span
        className={`absolute inset-y-0 left-0 ${flagged ? "bg-mark" : "bg-unmarked/60"}`}
        style={{ width: pct(value) }}
      />
      <span className="relative pl-1.5">{pct(value)}</span>
      <span className="sr-only">{flagged ? " likelihood, flagged" : " likelihood"}</span>
    </span>
  );
}
