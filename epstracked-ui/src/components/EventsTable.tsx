"use client";

import { useId, useRef, useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import type { EpsEvent } from "@/lib/types";
import { EVENT_TYPE_LABELS } from "@/lib/types";
import Likelihood from "./Likelihood";
import Pager from "./Pager";
import Quote from "./Quote";
import { eventHref, parties, threadHref, yearOf } from "@/lib/format";

interface EventsTableProps {
  events: EpsEvent[];
  /** Hide the flag filter where every event is already flagged. */
  flaggedOnly?: boolean;
}

type SortField = "traffickingLikelihood" | "dateNormalized" | "actor" | "eventType";
type SortDir = "asc" | "desc";

interface TableState {
  search: string;
  type: string;
  flag: string;
  year: string;
  sort: SortField;
  dir: SortDir;
  page: number;
}

const DEFAULT_STATE: TableState = {
  search: "",
  type: "all",
  flag: "all",
  year: "all",
  sort: "traffickingLikelihood",
  dir: "desc",
  page: 1,
};

const SORT_FIELDS: SortField[] = ["traffickingLikelihood", "dateNormalized", "actor", "eventType"];

/** Read table state from URL query parameters (q, type, flag, year, sort, dir, page). */
function stateFromParams(params: URLSearchParams): TableState {
  const sort = params.get("sort") as SortField | null;
  const page = Number(params.get("page"));
  return {
    search: params.get("q") ?? DEFAULT_STATE.search,
    type: params.get("type") ?? DEFAULT_STATE.type,
    flag: ["flagged", "unflagged"].includes(params.get("flag") ?? "")
      ? (params.get("flag") as string)
      : DEFAULT_STATE.flag,
    year: yearOf(params.get("year") ?? "") ?? DEFAULT_STATE.year,
    sort: sort && SORT_FIELDS.includes(sort) ? sort : DEFAULT_STATE.sort,
    dir: params.get("dir") === "asc" ? "asc" : DEFAULT_STATE.dir,
    page: Number.isInteger(page) && page > 1 ? page : DEFAULT_STATE.page,
  };
}

/** Write table state into the URL without navigating, keeping other params. */
function writeStateToUrl(state: TableState) {
  const params = new URLSearchParams(window.location.search);
  const set = (key: string, value: string, fallback: string) => {
    if (value === fallback) params.delete(key);
    else params.set(key, value);
  };
  set("q", state.search, DEFAULT_STATE.search);
  set("type", state.type, DEFAULT_STATE.type);
  set("flag", state.flag, DEFAULT_STATE.flag);
  set("year", state.year, DEFAULT_STATE.year);
  set("sort", state.sort, DEFAULT_STATE.sort);
  set("dir", state.dir, DEFAULT_STATE.dir);
  set("page", String(state.page), String(DEFAULT_STATE.page));
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ""}`;
  if (url !== `${window.location.pathname}${window.location.search}`) {
    window.history.replaceState(window.history.state, "", url);
  }
}

const PAGE_SIZE = 50;

const CSV_COLUMNS: (keyof EpsEvent)[] = [
  "eventId",
  "threadId",
  "subject",
  "eventType",
  "actor",
  "recipient",
  "eventDescription",
  "quotedEvidence",
  "quoteMatch",
  "sourceTruncated",
  "dateNormalized",
  "dateConfidence",
  "locationNormalized",
  "traffickingFlag",
  "traffickingLikelihood",
  "judgementConfidence",
  "traffickingIndicators",
  "flagReasoning",
];

function csvCell(value: unknown): string {
  let text = String(value ?? "");
  // Text from the documents must not run as a spreadsheet formula.
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(events: EpsEvent[]) {
  const rows = [
    CSV_COLUMNS.join(","),
    ...events.map((e) => CSV_COLUMNS.map((c) => csvCell(e[c])).join(",")),
  ];
  // BOM so Excel opens the file as UTF-8.
  const blob = new Blob(["\ufeff" + rows.join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `epstracked-events-${events.length}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

const SORT_OPTIONS: { value: `${SortField}:${SortDir}`; label: string }[] = [
  { value: "traffickingLikelihood:desc", label: "Highest likelihood" },
  { value: "traffickingLikelihood:asc", label: "Lowest likelihood" },
  { value: "dateNormalized:desc", label: "Newest first" },
  { value: "dateNormalized:asc", label: "Oldest first" },
  { value: "actor:asc", label: "Actor, A to Z" },
  { value: "actor:desc", label: "Actor, Z to A" },
  { value: "eventType:asc", label: "Type, A to Z" },
  { value: "eventType:desc", label: "Type, Z to A" },
];

/** One event; opens in place to show the quoted text and the model's reasoning. */
function EventRow({ event }: { event: EpsEvent }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <li className={open ? "bg-sheet" : "odd:bg-sheet/50"}>
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={panelId}
        className="w-full text-left cursor-pointer px-3 md:px-4 py-3 grid grid-cols-[4rem_1fr] lg:grid-cols-[4rem_1fr_11rem_6.5rem] gap-x-4 md:gap-x-6 gap-y-1 hover:bg-sheet"
      >
        <Likelihood value={event.traffickingLikelihood} flagged={event.traffickingFlag} />
        <span className="min-w-0">
          <span className="block font-semibold break-words">{parties(event)}</span>
          <span className={`block text-[0.9375rem] text-soft leading-snug mt-0.5 ${open ? "" : "line-clamp-2"}`}>
            {event.eventDescription}
          </span>
        </span>
        <span className="col-start-2 lg:col-start-auto text-[0.9375rem] text-soft">
          {EVENT_TYPE_LABELS[event.eventType] ?? event.eventType}
        </span>
        <span className="col-start-2 lg:col-start-auto text-[0.9375rem] text-soft">
          {event.dateNormalized || "No date"}
        </span>
      </button>
      <div id={panelId} className="fold" data-open={open} inert={!open}>
        <div>
          <div className="px-3 md:px-4 lg:pl-[6.5rem] pb-6 pt-2 max-w-4xl space-y-4">
            {event.quotedEvidence && (
              <Quote
                text={event.quotedEvidence}
                match={event.quoteMatch}
                flagged={event.traffickingFlag}
                className="text-lg"
              />
            )}
            {event.flagReasoning && (
              <p className="text-[0.9375rem] leading-relaxed">
                <span className="font-semibold">Why the model scored it this way: </span>
                {event.flagReasoning}
              </p>
            )}
            <p className="flex flex-wrap gap-x-6 gap-y-1">
              {event.eventId && (
                <Link href={eventHref(event.eventId)} className="link">
                  Open event
                </Link>
              )}
              <Link href={threadHref(event.threadId)} className="link">
                Open thread
              </Link>
            </p>
          </div>
        </div>
      </div>
    </li>
  );
}

/**
 * Searchable, sortable, paginated events table. Filters are mirrored in the
 * URL so a filtered view can be bookmarked or shared.
 */
export default function EventsTable(props: EventsTableProps) {
  // Prerendering has no query string: render the default view until the
  // browser can read the URL.
  return (
    <Suspense fallback={<EventsTableView {...props} initial={DEFAULT_STATE} syncUrl={false} />}>
      <UrlSyncedEventsTable {...props} />
    </Suspense>
  );
}

function UrlSyncedEventsTable(props: EventsTableProps) {
  const params = useSearchParams();
  const [initial] = useState(() => stateFromParams(new URLSearchParams(params.toString())));
  return <EventsTableView {...props} initial={initial} syncUrl />;
}

function EventsTableView({
  events,
  flaggedOnly = false,
  initial,
  syncUrl,
}: EventsTableProps & { initial: TableState; syncUrl: boolean }) {
  const [searchInput, setSearchInput] = useState(initial.search);
  const [search, setSearch] = useState(initial.search);
  const [typeFilter, setTypeFilter] = useState<string>(initial.type);
  const [flagFilter, setFlagFilter] = useState<string>(initial.flag);
  const [yearFilter, setYearFilter] = useState<string>(initial.year);
  const [sortField, setSortField] = useState<SortField>(initial.sort);
  const [sortDir, setSortDir] = useState<SortDir>(initial.dir);
  const [page, setPage] = useState(initial.page);
  const topRef = useRef<HTMLDivElement>(null);

  // Debounce search input (180ms); resetting pagination happens inline when
  // the debounced value actually changes, keeping setState out of effects.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch((prev) => {
        if (prev !== searchInput) setPage(1);
        return searchInput;
      });
    }, 180);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const eventTypes = useMemo(() => {
    const types = new Set(events.map((e) => e.eventType));
    return Array.from(types).filter(Boolean).sort();
  }, [events]);

  const years = useMemo(() => {
    const found = new Set(events.map((e) => yearOf(e.dateNormalized)));
    return Array.from(found).filter((y) => y !== null).sort().reverse();
  }, [events]);

  const filtered = useMemo(() => {
    let result = events;

    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (e) =>
          e.actor.toLowerCase().includes(q) ||
          e.recipient.toLowerCase().includes(q) ||
          e.eventDescription.toLowerCase().includes(q) ||
          e.subject.toLowerCase().includes(q) ||
          e.quotedEvidence.toLowerCase().includes(q)
      );
    }

    if (typeFilter !== "all") {
      result = result.filter((e) => e.eventType === typeFilter);
    }

    if (yearFilter !== "all") {
      result = result.filter((e) => yearOf(e.dateNormalized) === yearFilter);
    }

    if (flagFilter === "flagged") {
      result = result.filter((e) => e.traffickingFlag);
    } else if (flagFilter === "unflagged") {
      result = result.filter((e) => !e.traffickingFlag);
    }

    result = [...result].sort((a, b) => {
      let cmp = 0;
      if (sortField === "traffickingLikelihood") {
        cmp = a.traffickingLikelihood - b.traffickingLikelihood;
      } else if (sortField === "dateNormalized") {
        // Events without a real year go last in either direction.
        const undated =
          Number(!yearOf(a.dateNormalized)) - Number(!yearOf(b.dateNormalized));
        if (undated !== 0) return undated;
        cmp = a.dateNormalized.localeCompare(b.dateNormalized);
      } else if (sortField === "actor") {
        cmp = a.actor.localeCompare(b.actor);
      } else if (sortField === "eventType") {
        cmp = a.eventType.localeCompare(b.eventType);
      }
      return sortDir === "desc" ? -cmp : cmp;
    });

    return result;
  }, [events, search, typeFilter, flagFilter, yearFilter, sortField, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  useEffect(() => {
    if (!syncUrl) return;
    writeStateToUrl({
      search,
      type: typeFilter,
      flag: flagFilter,
      year: yearFilter,
      sort: sortField,
      dir: sortDir,
      page: safePage,
    });
  }, [syncUrl, search, typeFilter, flagFilter, yearFilter, sortField, sortDir, safePage]);
  const pageStart = (safePage - 1) * PAGE_SIZE;
  const pageEnd = Math.min(pageStart + PAGE_SIZE, filtered.length);
  const pageItems = filtered.slice(pageStart, pageEnd);

  return (
    <div ref={topRef}>
      <div className="grid grid-cols-2 md:flex md:flex-wrap gap-2 mb-4">
        <input
          type="search"
          aria-label="Search events"
          placeholder="Search names, descriptions and quotes"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="control col-span-2 md:flex-1 md:min-w-72"
        />
        <select
          aria-label="Filter by type"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="control"
        >
          <option value="all">All types</option>
          {eventTypes.map((t) => (
            <option key={t} value={t}>
              {EVENT_TYPE_LABELS[t] || t}
            </option>
          ))}
        </select>
        {!flaggedOnly && (
          <select
            aria-label="Filter by flag"
            value={flagFilter}
            onChange={(e) => {
              setFlagFilter(e.target.value);
              setPage(1);
            }}
            className="control"
          >
            <option value="all">Flagged or not</option>
            <option value="flagged">Flagged only</option>
            <option value="unflagged">Not flagged</option>
          </select>
        )}
        <select
          aria-label="Filter by year"
          value={yearFilter}
          onChange={(e) => {
            setYearFilter(e.target.value);
            setPage(1);
          }}
          className="control"
        >
          <option value="all">All years</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort events"
          value={`${sortField}:${sortDir}`}
          onChange={(e) => {
            const [field, dir] = e.target.value.split(":") as [SortField, SortDir];
            setSortField(field);
            setSortDir(dir);
            setPage(1);
          }}
          className="control"
        >
          {SORT_OPTIONS.map(({ value, label }) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-soft" role="status">
          Showing {filtered.length === 0 ? 0 : pageStart + 1} to {pageEnd} of{" "}
          {filtered.length.toLocaleString()} events
          {filtered.length !== events.length && (
            <> (filtered from {events.length.toLocaleString()})</>
          )}
        </p>
        <button
          onClick={() => downloadCsv(filtered)}
          disabled={filtered.length === 0}
          className="control flex-shrink-0"
        >
          Download CSV
        </button>
      </div>

      {pageItems.length > 0 ? (
        <ul>
          {pageItems.map((event) => (
            <EventRow key={`${event.threadId}/${event.eventId}`} event={event} />
          ))}
        </ul>
      ) : (
        <p className="bg-sheet px-4 py-10 text-center">
          No events match. Try a shorter search or set a filter back to “All”.
        </p>
      )}

      <Pager
        page={safePage}
        totalPages={totalPages}
        onChange={(next) => {
          setPage(next);
          topRef.current?.scrollIntoView();
        }}
      />
    </div>
  );
}
