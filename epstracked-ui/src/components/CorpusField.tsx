"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EVENT_TYPE_LABELS } from "@/lib/types";
import { eventHref, parties, pct } from "@/lib/format";

export interface Mark {
  id: string;
  year: number | null;
  type: string;
  likelihood: number;
  flagged: boolean;
  actor: string;
  recipient: string;
}

type Mode = "year" | "type" | "likelihood";

interface Group {
  label: string;
  /** Column width relative to the others. */
  span: number;
  href?: string;
  marks: number[];
}

interface Layout {
  size: number;
  x: Float32Array;
  y: Float32Array;
  columns: { left: number; width: number; group: Group }[];
}

const MODES: { mode: Mode; label: string }[] = [
  { mode: "year", label: "Year" },
  { mode: "type", label: "Type" },
  { mode: "likelihood", label: "Likelihood" },
];

const FIELD_HEIGHT = 400;
const GAP = 6;
const MOVE_MS = 750;
const MAX_DELAY_MS = 550;
const SWEEP_MS = 1500;

function groupMarks(marks: Mark[], mode: Mode, narrow: boolean): Group[] {
  const pick = (test: (m: Mark) => boolean) =>
    marks.flatMap((m, i) => (test(m) ? [i] : []));

  if (mode === "type") {
    return Object.keys(EVENT_TYPE_LABELS)
      .filter((type) => type !== "")
      .map((type) => ({
        label: EVENT_TYPE_LABELS[type],
        span: 1,
        href: `/events?type=${type}`,
        marks: pick((m) => m.type === type),
      }))
      .sort((a, b) => b.marks.length - a.marks.length);
  }

  if (mode === "likelihood") {
    const step = narrow ? 10 : 5;
    return Array.from({ length: 100 / step }, (_, i) => ({
      label: `${i * step}%`,
      span: 1,
      marks: pick(
        (m) => Math.min(Math.floor(Math.round(m.likelihood * 100) / step), 100 / step - 1) === i
      ),
    }));
  }

  const start = narrow ? 2009 : 2000;
  const last = Math.max(...marks.map((m) => m.year ?? 0));
  const years = Array.from({ length: last - start + 1 }, (_, i) => start + i);
  return [
    {
      label: narrow ? "Older" : `Before ${start}`,
      span: narrow ? 2 : 2,
      marks: pick((m) => m.year !== null && m.year < start),
    },
    ...years.map((year) => ({
      label: narrow ? `’${String(year).slice(2)}` : String(year),
      span: 1,
      href: `/events?year=${year}`,
      marks: pick((m) => m.year === year),
    })),
    { label: "No date", span: narrow ? 3 : 4, marks: pick((m) => m.year === null) },
  ];
}

function layOut(marks: Mark[], groups: Group[], width: number): Layout {
  const spans = groups.reduce((sum, g) => sum + g.span, 0);
  const unit = width / spans;

  // Largest mark size at which every column fits the field.
  let size = 13;
  const perRow = (g: Group) => Math.max(1, Math.floor((g.span * unit - GAP) / size));
  while (
    size > 1.5 &&
    groups.some((g) => Math.ceil(g.marks.length / perRow(g)) * size > FIELD_HEIGHT)
  ) {
    size -= 0.25;
  }

  const x = new Float32Array(marks.length).fill(-20);
  const y = new Float32Array(marks.length).fill(FIELD_HEIGHT);
  const columns: Layout["columns"] = [];
  let left = 0;
  groups.forEach((group) => {
    const n = perRow(group);
    // Flagged marks sit at the base so their share can be compared.
    const ordered = [...group.marks].sort(
      (a, b) => Number(marks[b].flagged) - Number(marks[a].flagged)
    );
    ordered.forEach((mark, i) => {
      x[mark] = left + (i % n) * size;
      y[mark] = FIELD_HEIGHT - (Math.floor(i / n) + 1) * size;
    });
    columns.push({ left, width: group.span * unit, group });
    left += group.span * unit;
  });
  return { size, x, y, columns };
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/**
 * Every event in the corpus as one mark. On load a highlighter passes over the
 * field and colors the flagged ones; regrouping moves each mark to its new place.
 */
export default function CorpusField({ marks }: { marks: Mark[] }) {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Where each mark is drawn right now, so a move can start mid-flight.
  const drawn = useRef<{ x: Float32Array; y: Float32Array; size: number } | null>(null);
  const swept = useRef(false);
  const [width, setWidth] = useState(0);
  const [mode, setMode] = useState<Mode>("year");
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(wrapRef.current!);
    return () => observer.disconnect();
  }, []);

  const layout = useMemo(
    () => (width ? layOut(marks, groupMarks(marks, mode, width < 700), width) : null),
    [marks, mode, width]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !layout) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = FIELD_HEIGHT * dpr;
    const css = getComputedStyle(document.documentElement);
    const colors = {
      mark: css.getPropertyValue("--color-mark").trim() || "#ffe04a",
      plain: css.getPropertyValue("--color-unmarked").trim() || "#a9b7c6",
      ink: css.getPropertyValue("--color-ink").trim() || "#1a2240",
    };
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const from = drawn.current && {
      x: drawn.current.x.slice(),
      y: drawn.current.y.slice(),
      size: drawn.current.size,
    };
    const now = { x: layout.x.slice(), y: layout.y.slice(), size: layout.size };
    drawn.current = now;

    const started = performance.now();
    const sweeping = !swept.current && !still;
    if (still) swept.current = true;
    const moving = from !== null && !still;
    let frame = 0;

    const draw = (time: number) => {
      const elapsed = Math.max(0, time - started);
      const sweepX = sweeping ? ease(Math.min(1, elapsed / SWEEP_MS)) * (width + 30) : Infinity;
      if (sweepX >= width + 30) swept.current = true;
      const settled = !moving || elapsed >= MOVE_MS + MAX_DELAY_MS;
      now.size = from && moving
        ? from.size + (layout.size - from.size) * ease(Math.min(1, elapsed / (MOVE_MS + MAX_DELAY_MS)))
        : layout.size;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, FIELD_HEIGHT);
      const side = Math.max(1, now.size - (now.size > 4 ? 1 : 0.5));
      for (let i = 0; i < marks.length; i++) {
        if (from && moving) {
          // Marks leave in order of destination, left to right.
          const delay = (layout.x[i] / width) * MAX_DELAY_MS;
          const t = ease(Math.min(1, Math.max(0, (elapsed - delay) / MOVE_MS)));
          now.x[i] = from.x[i] + (layout.x[i] - from.x[i]) * t;
          now.y[i] = from.y[i] + (layout.y[i] - from.y[i]) * t;
        }
        ctx.fillStyle = marks[i].flagged && now.x[i] < sweepX ? colors.mark : colors.plain;
        ctx.fillRect(now.x[i], now.y[i], side, side);
      }
      if (sweeping && sweepX < width + 30) {
        ctx.globalAlpha = 0.45;
        ctx.fillStyle = colors.mark;
        ctx.fillRect(sweepX - 26, 0, 26, FIELD_HEIGHT);
        ctx.globalAlpha = 1;
      }
      if (active !== null) {
        ctx.fillStyle = colors.ink;
        ctx.fillRect(now.x[active] - 2, now.y[active] - 2, side + 4, side + 4);
        ctx.fillStyle = marks[active].flagged ? colors.mark : colors.plain;
        ctx.fillRect(now.x[active], now.y[active], side, side);
      }
      if (!settled || (sweeping && !swept.current)) frame = requestAnimationFrame(draw);
    };
    draw(started);
    return () => cancelAnimationFrame(frame);
  }, [layout, marks, width, active]);

  const markAt = (e: React.MouseEvent): number | null => {
    if (!layout) return null;
    const box = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - box.left;
    const py = e.clientY - box.top;
    // Allow a little slack so small marks can be hit by touch.
    let best: number | null = null;
    let bestDistance = Math.max(10, layout.size);
    for (let i = 0; i < marks.length; i++) {
      const d = Math.hypot(
        layout.x[i] + layout.size / 2 - px,
        layout.y[i] + layout.size / 2 - py
      );
      if (d < bestDistance) {
        best = i;
        bestDistance = d;
      }
    }
    return best;
  };

  // Type names are wider than their columns on a phone: use two rows.
  const staggered = mode === "type" && width < 700;
  const shown = active !== null ? marks[active] : null;

  return (
    <section aria-label="All events">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-5">
        <span className="text-soft">Group by</span>
        <div className="flex gap-1">
          {MODES.map(({ mode: m, label }) => (
            <button
              key={m}
              onClick={() => {
                setMode(m);
                setActive(null);
              }}
              aria-pressed={mode === m}
              className={`px-3 py-1.5 rounded-md cursor-pointer ${
                mode === m ? "bg-ink text-sheet" : "hover:bg-tint"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div ref={wrapRef}>
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="block w-full cursor-pointer"
          style={{ height: FIELD_HEIGHT }}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse") setActive(markAt(e));
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setActive(null);
          }}
          onClick={(e) => {
            const hit = markAt(e);
            const touch = (e.nativeEvent as PointerEvent).pointerType !== "mouse";
            // Touch has no hover, so the first tap reads and the link opens.
            if (hit === null || touch) setActive(hit);
            else if (marks[hit].id) router.push(eventHref(marks[hit].id));
          }}
        />
        <ul className={`relative mt-2 ${staggered ? "h-24" : "h-16"}`}>
          {layout?.columns.map(({ left, width: w, group }, i) => (
            <li
              key={group.label}
              className="absolute text-xs md:text-sm leading-tight"
              style={{ left, width: w - 2, top: staggered && i % 2 ? 52 : 0 }}
            >
              {group.href && group.marks.length > 0 ? (
                <Link href={group.href} className="link" aria-label={`${group.label}: ${group.marks.length} events`}>
                  {group.label}
                </Link>
              ) : (
                <span className="text-soft">{group.label}</span>
              )}
              {mode !== "likelihood" && w > 40 && (
                <span className="block text-soft">{group.marks.length.toLocaleString()}</span>
              )}
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-sheet px-4 py-3 min-h-20 md:min-h-12">
        {shown ? (
          <p>
            <span className="font-semibold">{parties(shown)}.</span>{" "}
            <span className="text-soft">
              {EVENT_TYPE_LABELS[shown.type] ?? "Unknown type"}, {shown.year ?? "no date"}, likelihood{" "}
              {pct(shown.likelihood)}.
            </span>{" "}
            {shown.id && (
              <Link href={eventHref(shown.id)} className="link">
                Open event
              </Link>
            )}
          </p>
        ) : (
          <p className="text-soft">
            Each square is one event, and yellow ones are flagged. Point at or tap a square to see who
            is involved.
          </p>
        )}
      </div>
    </section>
  );
}
