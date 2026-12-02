import { IconButton, Input, Kbd, cn } from "@better-onetab/ui";
import { Search, X } from "lucide-react";
import { useEffect, useRef } from "react";

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/** Filters saved tabs as you type. "/" focuses it; Escape clears it. */
export function SearchField({ value, onChange, className }: SearchFieldProps) {
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key !== "/" ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      if (
        event.target instanceof Element &&
        event.target.closest("input, textarea, [contenteditable='true']")
      )
        return;
      event.preventDefault();
      input.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <search className={cn("relative", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-subtle"
      />
      <Input
        ref={input}
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            onChange("");
            event.currentTarget.blur();
          }
        }}
        placeholder="Search saved tabs"
        aria-label="Search saved tabs"
        className="pr-10 pl-9 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {value ? (
        <IconButton
          size="sm"
          label="Clear search"
          className="absolute top-1/2 right-1 -translate-y-1/2"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        >
          <X />
        </IconButton>
      ) : (
        <Kbd
          className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
          aria-hidden="true"
        >
          /
        </Kbd>
      )}
    </search>
  );
}
