"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import LikelihoodBadge from "./LikelihoodBadge";
import { threadHref } from "@/lib/format";
import { Search, FileText, ChevronLeft, ChevronRight } from "lucide-react";

interface Thread {
  threadId: string;
  subject: string;
  eventCount: number;
  flaggedCount: number;
  maxLikelihood: number;
  entityCount: number;
  entityNames: string[];
}

type ThreadSort = "maxLikelihood" | "flaggedCount" | "eventCount";

const PAGE_SIZE = 50;

const CONTROL = { background: "#1a1a2e", borderColor: "#2a2a3e", color: "#e4e4ef" };

interface ThreadsListProps {
  threads: Thread[];
}

export default function ThreadsList({ threads }: ThreadsListProps) {
  const [search, setSearch] = useState("");

  const [sort, setSort] = useState<ThreadSort>("maxLikelihood");
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return threads
      .filter(
        (t) =>
          (!flaggedOnly || t.flaggedCount > 0) &&
          (!q ||
            t.subject.toLowerCase().includes(q) ||
            t.threadId.toLowerCase().includes(q) ||
            t.entityNames.some((n) => n.toLowerCase().includes(q)))
      )
      .sort((a, b) => b[sort] - a[sort]);
  }, [threads, search, sort, flaggedOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageStart = (page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(pageStart, pageStart + PAGE_SIZE);

  const goToPage = (next: number) => {
    setPage(next);
    window.scrollTo({ top: 0 });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 md:gap-3 mb-4">
      <div
        className="flex items-center gap-2 px-3 py-2 rounded-lg border flex-1 min-w-[180px]"
        style={{ background: "#1a1a2e", borderColor: "#2a2a3e" }}
      >
        <Search size={16} style={{ color: "#9999b5" }} />
        <input
          type="text"
          placeholder="Search threads..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="bg-transparent text-sm outline-none flex-1 min-w-0"
          style={{ color: "#e4e4ef" }}
        />
      </div>

        <select
          aria-label="Sort threads"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as ThreadSort);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border text-sm outline-none cursor-pointer"
          style={CONTROL}
        >
          <option value="maxLikelihood">Highest likelihood</option>
          <option value="flaggedCount">Most flagged events</option>
          <option value="eventCount">Most events</option>
        </select>
        <label className="flex items-center gap-2 px-3 py-2 rounded-lg border text-sm cursor-pointer" style={CONTROL}>
          <input
            type="checkbox"
            checked={flaggedOnly}
            onChange={(e) => {
              setFlaggedOnly(e.target.checked);
              setPage(1);
            }}
          />
          Flagged only
        </label>
      </div>

      <p className="text-xs mb-3" style={{ color: "#9999b5" }}>
        Showing {filtered.length === 0 ? 0 : pageStart + 1}–{pageStart + pageItems.length} of{" "}
        {filtered.length.toLocaleString()} threads
      </p>

      <div className="space-y-3">
        {pageItems.map((thread) => (
          <Link
            key={thread.threadId}
            href={threadHref(thread.threadId)}
            className="block rounded-xl border p-5 transition-colors hover:bg-[#1e1e35]"
            style={{ background: "#1a1a2e", borderColor: "#2a2a3e" }}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <FileText size={16} style={{ color: "#6366f1" }} />
                  <h3 className="text-sm font-semibold truncate" style={{ color: "#e4e4ef" }}>
                    {thread.subject || "No subject"}
                  </h3>
                </div>
                <p className="text-xs font-mono mb-2 truncate" style={{ color: "#9999b5" }}>
                  {thread.threadId}
                </p>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {thread.entityNames.map((name, i) => (
                    <span
                      key={`${name}-${i}`}
                      className="text-xs px-2 py-0.5 rounded"
                      style={{ background: "rgba(139, 92, 246, 0.1)", color: "#c4b5fd" }}
                    >
                      {name}
                    </span>
                  ))}
                  {thread.entityCount > 5 && (
                    <span className="text-xs" style={{ color: "#9999b5" }}>
                      +{thread.entityCount - 5} more
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 flex-shrink-0">
                <LikelihoodBadge value={thread.maxLikelihood} />
                <div className="flex gap-3 text-xs" style={{ color: "#9999b5" }}>
                  <span>{thread.eventCount} events</span>
                  {thread.flaggedCount > 0 && (
                    <span style={{ color: "#fca5a5" }}>
                      {thread.flaggedCount} flagged
                    </span>
                  )}
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 gap-3">
          <button
            onClick={() => goToPage(page - 1)}
            disabled={page <= 1}
            className="flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed"
            style={CONTROL}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <span className="text-xs" style={{ color: "#9999b5" }}>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => goToPage(page + 1)}
            disabled={page >= totalPages}
            className="flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-medium disabled:opacity-40 disabled:cursor-not-allowed"
            style={CONTROL}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
