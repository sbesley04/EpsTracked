/** A bar scaled against `max`, with the flagged part highlighted. */
export default function SplitBar({
  total,
  flagged,
  max,
}: {
  total: number;
  flagged: number;
  max: number;
}) {
  const width = (n: number) => `${(n / max) * 100}%`;
  return (
    <span className="flex h-2.5 w-full" aria-hidden="true">
      <span className="bg-mark" style={{ width: width(flagged) }} />
      <span className="bg-unmarked" style={{ width: width(total - flagged) }} />
    </span>
  );
}
