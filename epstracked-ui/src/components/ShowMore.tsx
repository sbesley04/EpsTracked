"use client";

import { Children, useState, type ReactNode } from "react";

const COLLAPSED = 8;

/** Shows the strongest connections first, with the rest a click away. */
export default function ShowMore({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const items = Children.toArray(children);
  const rest = items.slice(COLLAPSED);

  return (
    <>
      <ul className="-mx-3">{items.slice(0, COLLAPSED)}</ul>
      {rest.length > 0 && (
        <>
          <div className="fold" data-open={open} inert={!open}>
            <div>
              <ul className="-mx-3">{rest}</ul>
            </div>
          </div>
          <button className="control mt-3" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Show fewer" : `Show ${rest.length} more`}
          </button>
        </>
      )}
    </>
  );
}
