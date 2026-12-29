interface QuoteProps {
  text: string;
  flagged: boolean;
  /** Extra class controlling how the highlighter stroke is drawn. */
  stroke?: "hl-draw" | "hl-scroll" | "";
  className?: string;
}

/** Text from the source documents: always serif, highlighted when flagged. */
export default function Quote({ text, flagged, stroke = "", className = "" }: QuoteProps) {
  return (
    <blockquote className={`font-doc leading-[1.65] ${className}`}>
      <span className={flagged ? `hl ${stroke}` : undefined}>{text}</span>
    </blockquote>
  );
}
