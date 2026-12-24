import type { QuoteMatch } from "@/lib/types";

interface QuoteProps {
  text: string;
  match: QuoteMatch;
  flagged: boolean;
  /** Extra class controlling how the highlighter stroke is drawn. */
  stroke?: "hl-draw" | "hl-scroll" | "";
  className?: string;
}

const NOTES: Record<QuoteMatch, string | null> = {
  exact: null,
  close: "Wording differs from the source; parts may be left out.",
  unmatched: "Model’s paraphrase. These words were not found in the source text.",
};

/**
 * Text from the source documents: serif, and highlighted when flagged. Text
 * that is not in the source is shown as plain text, never as a quotation.
 */
export default function Quote({ text, match, flagged, stroke = "", className = "" }: QuoteProps) {
  const note = NOTES[match];
  return (
    <div className={className}>
      {match === "unmatched" ? (
        <p className="leading-relaxed">{text}</p>
      ) : (
        <blockquote className="font-doc leading-[1.65]">
          <span className={flagged ? `hl ${stroke}` : undefined}>{text}</span>
        </blockquote>
      )}
      {note && <p className="mt-2 text-[0.9375rem] text-soft">{note}</p>}
    </div>
  );
}
