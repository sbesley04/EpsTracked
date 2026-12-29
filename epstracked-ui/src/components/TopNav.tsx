"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/events", label: "Events" },
  { href: "/flagged", label: "Flagged" },
  { href: "/entities", label: "Entities" },
  { href: "/threads", label: "Threads" },
  { href: "/narrative", label: "Narrative" },
  { href: "/methodology", label: "Methodology" },
];

export default function TopNav() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  // On narrow screens the nav scrolls; keep the current page's link in view.
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && current) {
      nav.scrollLeft = current.offsetLeft - (nav.clientWidth - current.offsetWidth) / 2;
    }
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 bg-page">
      <div className="max-w-[1360px] mx-auto px-4 md:px-10 pt-3 md:py-4 md:flex md:items-baseline md:justify-between gap-8">
        <Link href="/" className="text-xl font-extrabold tracking-tight">
          EpsTracked
        </Link>
        <nav
          ref={navRef}
          aria-label="Main"
          className="relative flex gap-1 overflow-x-auto -mx-4 px-3 md:mx-0 md:px-0 py-2 md:py-0 [scrollbar-width:none]"
        >
          {NAV_ITEMS.map(({ href, label }) => {
            const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`px-2 py-1 text-[0.9375rem] whitespace-nowrap ${
                  active ? "hl hl-nav font-semibold" : "text-soft hover:text-ink"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
