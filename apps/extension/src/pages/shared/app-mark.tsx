import { cn } from "@better-onetab/ui";

/** The Better OneTab mark: a folder holding saved tabs, drawn in the current accent. */
export function AppMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" aria-hidden="true" className={cn("shrink-0 text-accent", className)}>
      <rect width="128" height="128" rx="30" fill="currentColor" />
      <path
        className="fill-accent-fg"
        d="M26 40a8 8 0 0 1 8-8h20.7a8 8 0 0 1 6.2 3l4.6 5.6H94a8 8 0 0 1 8 8V94a8 8 0 0 1-8 8H34a8 8 0 0 1-8-8z"
      />
      <rect x="38" y="60" width="52" height="8" rx="4" fill="currentColor" />
      <rect x="38" y="76" width="34" height="8" rx="4" fill="currentColor" />
    </svg>
  );
}
