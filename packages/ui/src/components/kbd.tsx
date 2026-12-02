import type { ComponentProps } from "react";
import { cn } from "../cn";

/** A keyboard key, e.g. <Kbd>/</Kbd>. */
export function Kbd({ className, ...props }: ComponentProps<"kbd">) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-sunken px-1.5 font-sans text-2xs font-semibold text-ink-subtle",
        className,
      )}
      {...props}
    />
  );
}
