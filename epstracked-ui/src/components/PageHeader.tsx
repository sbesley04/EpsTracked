import type { ReactNode } from "react";

export default function PageHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-8 md:mb-10 max-w-3xl">
      <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight leading-[1.05] text-balance break-words">
        {title}
      </h1>
      {children && <div className="mt-3 text-lg text-soft leading-relaxed">{children}</div>}
    </div>
  );
}
