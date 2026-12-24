"use client";

import { useState, useMemo, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import type { EpsEvent } from "@/lib/types";
import { EVENT_TYPE_LABELS } from "@/lib/types";
import EventTypeBadge from "./EventTypeBadge";
import LikelihoodBadge from "./LikelihoodBadge";
import { eventHref, truncate, yearOf } from "@/lib/format";
import {
  Search,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";

interface EventsTableProps {
  events: EpsEvent[];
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

function SortIcon({
  field,
  sortField,
  sortDir,
}: {
  field: SortField;
  sortField: SortField;
  sortDir: SortDir;
}) {
  if (sortField !== field) return null;
  return sortDir === "desc" ? <ChevronDown size={14} /> : <ChevronUp size={14} />;
}

/**
 * Searchable, sortable, paginated events table. Filters are mirrored in the
 * URL so a filtered view can be bookmarked or shared.
 */
export default function EventsTable({ events }: EventsTableProps) {
  // Prerendering has no query string: render the default view until the
  // browser can read the URL.
  return (
    <Suspense fallback={<EventsTableView events={events} initial={DEFAULT_STATE} syncUrl={false} />}>
      <UrlSyncedEventsTable events={events} />
    </Suspense>
  );
}

function UrlSyncedEventsTable({ events }: EventsTableProps) {
  const params = useSearchParams();
  const [initial] = useState(() => stateFromParams(new URLSearchParams(params.toString())));
  return <EventsTableView events={events} initial={initial} syncUrl />;
}

function EventsTableView({
  events,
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
        cmp = (a.dateNormalized || "").localeCompare(b.dateNormalized || "");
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

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === "desc" ? "asc" : "desc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
    setPage(1);
  };

  return (
    <div>
      {/* Filters */}
      <div className="flex flex-wrap gap-2 md:gap-3 mb-4">
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-lg border flex-1 min-w-[180px]"
          style={{ background: "#1a1a2e", borderColor: "#2a2a3e" }}
        >
          <Search size={16} style={{ color: "#9999b5" }} />
          <input
            type="text"
            placeholder="Search events, actors, evidence..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="bg-transparent text-sm outline-none flex-1 min-w-0"
            style={{ color: "#e4e4ef" }}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border text-sm outline-none cursor-pointer"
          style={{ background: "#1a1a2e", borderColor: "#2a2a3e", color: "#e4e4ef" }}
        >
          <option value="all">All Types</option>
          {eventTypes.map((t) => (
            <option key={t} value={t}>
              {EVENT_TYPE_LABELS[t] || t}
            </option>
          ))}
        </select>
        <select
          value={flagFilter}
          onChange={(e) => {
            setFlagFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border text-sm outline-none cursor-pointer"
          style={{ background: "#1a1a2e", borderColor: "#2a2a3e", color: "#e4e4ef" }}
        >
          <option value="all">All Events</option>
          <option value="flagged">Flagged Only</option>
          <option value="unflagged">Unflagged Only</option>
        </select>
        <select
          aria-label="Filter by year"
          value={yearFilter}
          onChange={(e) => {
            setYearFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 rounded-lg border text-sm outline-none cursor-pointer"
          style={{ background: "#1a1a2e", borderColor: "#2a2a3e", color: "#e4e4ef" }}
        >
          <option value="all">All Years</option>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </div>

      {/* Results count + export */}
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-xs" style={{ color: "#9999b5" }}>
          Showing {filtered.length === 0 ? 0 : pageStart + 1}–{pageEnd} of{" "}
          {filtered.length.toLocaleString()} events
          {filtered.length !== events.length && (
            <> (filtered from {events.length.toLocaleString()})</>
          )}
        </p>
        <button
          onClick={() => downloadCsv(filtered)}
          disabled={filtered.length === 0}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "#1a1a2e", borderColor: "#2a2a3e", color: "#e4e4ef" }}
          title="Download the filtered events as CSV"
        >
          <Download size={14} /> Export CSV
        </button>
      </div>

      {/* Mobile card list */}
      <div className="md:hidden space-y-2">
        {pageItems.map((event, index) => (
          <Link
            key={`${event.eventId}-${index}`}
            href={eventHref(event.eventId)}
            className="block rounded-xl border p-3 transition-colors hover:bg-[#1e1e35]"
            style={{ background: "#1a1a2e", borderColor: "#2a2a3e" }}
          >
            <div className="flex items-start gap-2 mb-2">
              <span
                className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5"
                style={{
                  background: event.traffickingFlag ? "#ef4444" : "#2a2a3e",
                  animation: event.traffickingFlag
                    ? "pulse-dot 2s ease-in-out infinite"
                    : undefined,
                }}
              />
              <div className="min-w-0 flex-1">
                <p
                  className="text-sm font-medium leading-tight"
                  style={{ color: "#e4e4ef" }}
                >
                  {event.actor}
                </p>
                <p className="text-xs mt-0.5" style={{ color: "#9999b5" }}>
                  → {event.recipient}
                </p>
              </div>
              <LikelihoodBadge value={event.traffickingLikelihood} />
            </div>
            <p
              className="text-xs leading-relaxed mb-2"
              style={{ color: "#9999b5" }}
            >
              {truncate(event.eventDescription, 140)}
            </p>
            <div className="flex items-center justify-between gap-2">
              <EventTypeBadge type={event.eventType} />
              <span className="text-xs" style={{ color: "#9999b5" }}>
                {event.dateNormalized || "—"}
              </span>
            </div>
          </Link>
        ))}
        {pageItems.length === 0 && (
          <div
            className="rounded-xl border p-6 text-center text-sm"
            style={{ background: "#1a1a2e", borderColor: "#2a2a3e", color: "#9999b5" }}
          >
            No events match your filters.
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div
        className="hidden md:block rounded-xl border overflow-hidden"
        style={{ background: "#1a1a2e", borderColor: "#2a2a3e" }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: "1px solid #2a2a3e" }}>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "#9999b5" }}
                >
                  Flag
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
                  style={{ color: "#9999b5" }}
                  onClick={() => toggleSort("actor")}
                >
                  <span className="flex items-center gap-1">
                    Actor → Recipient{" "}
                    <SortIcon field="actor" sortField={sortField} sortDir={sortDir} />
                  </span>
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
                  style={{ color: "#9999b5" }}
                  onClick={() => toggleSort("eventType")}
                >
                  <span className="flex items-center gap-1">
                    Type{" "}
                    <SortIcon
                      field="eventType"
                      sortField={sortField}
                      sortDir={sortDir}
                    />
                  </span>
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider"
                  style={{ color: "#9999b5" }}
                >
                  Description
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
                  style={{ color: "#9999b5" }}
                  onClick={() => toggleSort("traffickingLikelihood")}
                >
                  <span className="flex items-center gap-1">
                    Likelihood{" "}
                    <SortIcon
                      field="traffickingLikelihood"
                      sortField={sortField}
                      sortDir={sortDir}
                    />
                  </span>
                </th>
                <th
                  className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
                  style={{ color: "#9999b5" }}
                  onClick={() => toggleSort("dateNormalized")}
                >
                  <span className="flex items-center gap-1">
                    Date{" "}
                    <SortIcon
                      field="dateNormalized"
                      sortField={sortField}
                      sortDir={sortDir}
                    />
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((event, index) => (
                <tr
                  key={`${event.eventId}-${index}`}
                  className="transition-colors hover:bg-[#1e1e35] cursor-pointer"
                  style={{ borderBottom: "1px solid #2a2a3e" }}
                >
                  <td className="px-4 py-3">
                    {event.traffickingFlag ? (
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{
                          background: "#ef4444",
                          animation: "pulse-dot 2s ease-in-out infinite",
                        }}
                      />
                    ) : (
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ background: "#2a2a3e" }}
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={eventHref(event.eventId)} className="block">
                      <p
                        className="font-medium text-sm"
                        style={{ color: "#e4e4ef" }}
                      >
                        {event.actor}
                      </p>
                      <p className="text-xs" style={{ color: "#9999b5" }}>
                        → {event.recipient}
                      </p>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <EventTypeBadge type={event.eventType} />
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    <Link href={eventHref(event.eventId)}>
                      <p className="text-xs" style={{ color: "#9999b5" }}>
                        {truncate(event.eventDescription, 120)}
                      </p>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <LikelihoodBadge
                      value={event.traffickingLikelihood}
                      showBar
                    />
                  </td>
                  <td
                    className="px-4 py-3 text-xs whitespace-nowrap"
                    style={{ color: "#9999b5" }}
                  >
                    {event.dateNormalized || "—"}
                  </td>
                </tr>
              ))}
              {pageItems.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-sm"
                    style={{ color: "#9999b5" }}
                  >
                    No events match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-between mt-4 gap-3">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            className="flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: "#1a1a2e",
              borderColor: "#2a2a3e",
              color: "#e4e4ef",
            }}
          >
            <ChevronLeft size={14} /> Prev
          </button>
          <span className="text-xs" style={{ color: "#9999b5" }}>
            Page {safePage} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            className="flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              background: "#1a1a2e",
              borderColor: "#2a2a3e",
              color: "#e4e4ef",
            }}
          >
            Next <ChevronRight size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
