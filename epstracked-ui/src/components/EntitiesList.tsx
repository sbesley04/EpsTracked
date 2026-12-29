"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import type { Entity } from "@/lib/types";
import { entityHref } from "@/lib/format";
import Pager from "./Pager";
import SplitBar from "./SplitBar";

type EntityListItem = Pick<
  Entity,
  "id" | "name" | "totalEvents" | "flaggedEvents" | "connectionCount"
>;

interface EntitiesListProps {
  entities: EntityListItem[];
}

type SortField = "totalEvents" | "flaggedEvents" | "connectionCount" | "name";

const PAGE_SIZE = 50;

export default function EntitiesList({ entities }: EntitiesListProps) {
  const [search, setSearch] = useState("");
  const [sortField, setSortField] = useState<SortField>("totalEvents");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return entities
      .filter((e) => e.name.toLowerCase().includes(q))
      .sort((a, b) =>
        sortField === "name" ? a.name.localeCompare(b.name) : b[sortField] - a[sortField]
      );
  }, [entities, search, sortField]);

  const max = Math.max(...entities.map((e) => e.totalEvents));
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <input
          type="search"
          aria-label="Search entities"
          placeholder="Search names"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="control w-full md:w-auto md:flex-1"
        />
        <select
          aria-label="Sort entities"
          value={sortField}
          onChange={(e) => {
            setSortField(e.target.value as SortField);
            setPage(1);
          }}
          className="control"
        >
          <option value="totalEvents">Most events</option>
          <option value="flaggedEvents">Most flagged events</option>
          <option value="connectionCount">Most connections</option>
          <option value="name">Name, A to Z</option>
        </select>
      </div>

      {pageItems.length === 0 && (
        <p className="bg-sheet px-4 py-10 text-center">No names match. Try part of the name.</p>
      )}
      <ul>
        {pageItems.map((entity) => (
          <li key={entity.id} className="odd:bg-sheet/50">
            <Link
              href={entityHref(entity.id)}
              className="grid md:grid-cols-[20rem_1fr_19rem] items-center gap-x-8 gap-y-1.5 px-3 md:px-4 py-3 hover:bg-sheet"
            >
              <span className="font-semibold break-words first-letter:uppercase">{entity.name}</span>
              <SplitBar total={entity.totalEvents} flagged={entity.flaggedEvents} max={max} />
              <span className="text-[0.9375rem] text-soft">
                {entity.totalEvents.toLocaleString()} {entity.totalEvents === 1 ? "event" : "events"},{" "}
                {entity.flaggedEvents} flagged, {entity.connectionCount}{" "}
                {entity.connectionCount === 1 ? "connection" : "connections"}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <Pager
        page={page}
        totalPages={totalPages}
        onChange={(next) => {
          setPage(next);
          window.scrollTo({ top: 0 });
        }}
      />
    </div>
  );
}
