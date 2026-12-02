import { Button, Kbd } from "@better-onetab/ui";
import { FolderDown, FolderInput } from "lucide-react";

interface EmptyStateProps {
  shortcut: string | undefined;
  onSaveWindow: () => void;
  onImport: () => void;
}

export function EmptyState({ shortcut, onSaveWindow, onImport }: EmptyStateProps) {
  return (
    <section className="mx-auto mt-[12vh] max-w-md text-center">
      <EmptyFolder className="mx-auto h-24 w-auto text-line-strong" />
      <h2 className="mt-6 text-display font-bold text-ink">Nothing saved yet</h2>
      <p className="mt-2 text-body text-ink-muted">
        Click Better OneTab in the toolbar to save this window’s tabs
        {shortcut ? (
          <>
            , or press <Kbd>{shortcut}</Kbd>
          </>
        ) : null}
        . They wait here until you restore them.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button variant="primary" onClick={onSaveWindow}>
          <FolderDown />
          Save this window’s tabs
        </Button>
        <Button onClick={onImport}>
          <FolderInput />
          Import
        </Button>
      </div>
    </section>
  );
}

function EmptyFolder({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 160 112" fill="none" aria-hidden="true" className={className}>
      <path
        d="M14 26a10 10 0 0 1 10-10h31.5a10 10 0 0 1 7.8 3.7l7.4 9.3H136a10 10 0 0 1 10 10v56a10 10 0 0 1-10 10H24a10 10 0 0 1-10-10z"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        d="M34 58h76M34 74h52"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="2 9"
      />
    </svg>
  );
}
