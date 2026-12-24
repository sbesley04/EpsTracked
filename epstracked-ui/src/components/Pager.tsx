export default function Pager({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pages" className="flex items-center gap-4 mt-6">
      <button className="control" onClick={() => onChange(page - 1)} disabled={page <= 1}>
        Previous
      </button>
      <span className="text-soft">
        Page {page} of {totalPages}
      </span>
      <button className="control" onClick={() => onChange(page + 1)} disabled={page >= totalPages}>
        Next
      </button>
    </nav>
  );
}
