import { Switch as RadixSwitch } from "radix-ui";
import { useId, type ReactNode } from "react";
import { cn } from "../cn";

export interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

/** A labelled on/off setting: label and help text on the left, toggle on the right. */
export function Switch({ checked, onCheckedChange, label, description, disabled }: SwitchProps) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  return (
    <div className="flex items-start justify-between gap-6 py-3">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-body font-semibold text-ink">{label}</span>
        {description ? (
          <span id={descriptionId} className="mt-0.5 block text-meta text-ink-muted">
            {description}
          </span>
        ) : null}
      </label>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-describedby={descriptionId}
        className={cn(
          "relative mt-0.5 inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border border-line-strong bg-sunken px-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
          "data-[state=checked]:border-accent data-[state=checked]:bg-accent",
        )}
      >
        <RadixSwitch.Thumb
          className={cn(
            "block size-[1.125rem] rounded-full bg-surface shadow-paper ring-1 ring-line-strong transition-transform duration-150",
            "data-[state=checked]:translate-x-4 data-[state=checked]:bg-accent-fg data-[state=checked]:ring-0",
          )}
        />
      </RadixSwitch.Root>
    </div>
  );
}
