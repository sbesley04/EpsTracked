"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { threadHref } from "@/lib/format";
import Pager from "./Pager";
import SplitBar from "./SplitBar";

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

  const maxEvents = Math.max(...threads.map((t) => t.eventCount));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <input
          type="search"
          aria-label="Search threads"
          placeholder="Search subjects and names"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="control w-full md:w-auto md:flex-1"
        />
        <select
          aria-label="Sort threads"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value as ThreadSort);
            setPage(1);
          }}
          className="control"
        >
          <option value="maxLikelihood">Highest likelihood</option>
          <option value="flaggedCount">Most flagged events</option>
          <option value="eventCount">Most events</option>
        </select>
        <label className="control flex items-center gap-2">
          <input
            type="checkbox"
            className="accent-carbon"
            checked={flaggedOnly}
            onChange={(e) => {
              setFlaggedOnly(e.target.checked);
              setPage(1);
            }}
          />
          Flagged only
        </label>
      </div>

      <p className="text-soft mb-3" role="status">
        Showing {filtered.length === 0 ? 0 : pageStart + 1} to {pageStart + pageItems.length} of{" "}
        {filtered.length.toLocaleString()} threads
      </p>

      {pageItems.length === 0 && (
        <p className="bg-sheet px-4 py-10 text-center">
          No threads match. Try a shorter search or clear “Flagged only”.
        </p>
      )}
      <ul>
        {pageItems.map((thread) => (
          <li key={thread.threadId} className="odd:bg-sheet/50">
            <Link
              href={threadHref(thread.threadId)}
              className="grid md:grid-cols-[1fr_16rem] gap-x-10 gap-y-2 px-3 md:px-4 py-3.5 hover:bg-sheet"
            >
              <span className="min-w-0">
                <span className="block font-doc text-lg leading-snug break-words">
                  {thread.subject || "No subject"}
                </span>
                <span className="block text-[0.9375rem] text-soft mt-1 line-clamp-2">
                  {thread.entityNames.join(", ")}
                  {thread.entityCount > thread.entityNames.length &&
                    ` and ${thread.entityCount - thread.entityNames.length} more`}
                </span>
              </span>
              <span className="self-center">
                <SplitBar total={thread.eventCount} flagged={thread.flaggedCount} max={maxEvents} />
                <span className="block text-[0.9375rem] text-soft mt-1">
                  {thread.eventCount} {thread.eventCount === 1 ? "event" : "events"}, {thread.flaggedCount} flagged
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Pager page={page} totalPages={totalPages} onChange={goToPage} />
    </div>
  );
}
