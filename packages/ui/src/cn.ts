import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Teach tailwind-merge about the custom text sizes in theme.css, so that
// `text-meta` and `text-ink` aren't treated as the same kind of class.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["2xs", "meta", "body", "title", "display"],
    },
  },
});

/** Joins class names and lets later Tailwind classes win over earlier ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
