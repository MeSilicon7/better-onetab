import type { ComponentProps } from "react";
import { cn } from "../cn";

const FIELD =
  "w-full min-w-0 rounded-lg border border-line bg-surface text-body text-ink shadow-paper transition-colors placeholder:text-ink-subtle hover:border-line-strong focus-visible:border-accent focus-visible:ring-3 focus-visible:ring-accent/20 focus-visible:outline-none disabled:opacity-50";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(FIELD, "h-9 px-3", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={cn(FIELD, "min-h-28 resize-y px-3 py-2", className)} {...props} />;
}
