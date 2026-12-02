import type { ComponentProps } from "react";
import { cn } from "../cn";

const VARIANTS = {
  primary: "bg-accent text-accent-fg shadow-paper hover:bg-accent/90",
  secondary:
    "border border-line bg-surface text-ink shadow-paper hover:border-line-strong hover:bg-sunken",
  ghost: "text-ink-muted hover:bg-sunken hover:text-ink",
  soft: "bg-accent-soft text-accent-ink hover:bg-accent-soft/70",
  danger: "bg-danger text-danger-fg hover:bg-danger/90",
} as const;

const SIZES = {
  sm: "h-8 gap-1.5 px-2.5 text-meta [&_svg]:size-3.5",
  md: "h-9 gap-2 px-3.5 text-body [&_svg]:size-4",
  lg: "h-11 gap-2 px-4 text-body [&_svg]:size-[1.125rem]",
} as const;

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg font-semibold whitespace-nowrap transition-[background-color,border-color,color] duration-100 select-none active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  );
}

export interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label"> {
  /** Accessible name; also shown as the tooltip. */
  label: string;
  size?: "sm" | "md";
  /** For toggles (star, lock): sets aria-pressed and the "on" colour. */
  pressed?: boolean;
}

export function IconButton({
  label,
  size = "md",
  pressed,
  className,
  type = "button",
  title,
  ...props
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      aria-pressed={pressed}
      title={title ?? label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-lg text-ink-subtle transition-colors hover:bg-sunken hover:text-ink disabled:pointer-events-none disabled:opacity-40 [&_svg]:shrink-0",
        size === "sm" ? "size-7 [&_svg]:size-3.5" : "size-8 [&_svg]:size-4",
        pressed && "text-accent-ink hover:text-accent-ink",
        className,
      )}
      {...props}
    />
  );
}
