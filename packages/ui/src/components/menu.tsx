import { Check, ChevronRight } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../cn";

/** Dropdown menu (keyboard navigation, typeahead and focus handling from Radix). */
export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;
export const MenuSub = DropdownMenu.Sub;
export const MenuRadioGroup = DropdownMenu.RadioGroup;

const PANEL =
  "z-50 min-w-52 rounded-xl border border-line bg-surface p-1 text-body text-ink shadow-pop data-[state=open]:animate-pop-in";

const ITEM =
  "flex h-9 cursor-default items-center gap-2.5 rounded-lg px-2.5 outline-none select-none data-[disabled]:opacity-45 data-[highlighted]:bg-sunken [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-ink-subtle";

export function MenuContent({
  className,
  align = "end",
  sideOffset = 6,
  ...props
}: ComponentProps<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={8}
        className={cn(PANEL, className)}
        {...props}
      />
    </DropdownMenu.Portal>
  );
}

interface MenuItemProps extends ComponentProps<typeof DropdownMenu.Item> {
  icon?: ReactNode;
  tone?: "default" | "danger";
}

export function MenuItem({ className, icon, tone = "default", children, ...props }: MenuItemProps) {
  return (
    <DropdownMenu.Item
      className={cn(
        ITEM,
        tone === "danger" &&
          "text-danger-ink data-[highlighted]:bg-danger-soft [&_svg]:text-danger-ink",
        className,
      )}
      {...props}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </DropdownMenu.Item>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="mx-1 my-1 h-px bg-line" />;
}

export function MenuSubTrigger({
  className,
  icon,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.SubTrigger> & { icon?: ReactNode }) {
  return (
    <DropdownMenu.SubTrigger
      className={cn(ITEM, "data-[state=open]:bg-sunken", className)}
      {...props}
    >
      {icon}
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <ChevronRight className="-mr-1" />
    </DropdownMenu.SubTrigger>
  );
}

export function MenuSubContent({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.SubContent>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.SubContent
        sideOffset={4}
        collisionPadding={8}
        className={cn(PANEL, "min-w-44", className)}
        {...props}
      />
    </DropdownMenu.Portal>
  );
}

export function MenuRadioItem({
  className,
  children,
  ...props
}: ComponentProps<typeof DropdownMenu.RadioItem>) {
  return (
    <DropdownMenu.RadioItem className={cn(ITEM, "relative pr-8", className)} {...props}>
      {children}
      <DropdownMenu.ItemIndicator className="absolute right-2.5 inline-flex">
        <Check className="text-accent-ink!" />
      </DropdownMenu.ItemIndicator>
    </DropdownMenu.RadioItem>
  );
}
