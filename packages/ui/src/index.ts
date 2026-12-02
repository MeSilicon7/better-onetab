// Public API of @better-onetab/ui. Styles: import "@better-onetab/ui/theme.css" after Tailwind,
// and "@better-onetab/ui/fonts" once per page for the bundled typeface.

export { cn } from "./cn";
export {
  applyCachedTheme,
  applyTheme,
  onSystemThemeChange,
  type ColorMode,
  type ThemeChoice,
} from "./theme";

export { Button, IconButton, type ButtonProps, type IconButtonProps } from "./components/button";
export { Dialog, type DialogProps } from "./components/dialog";
export { Input, Textarea } from "./components/input";
export { Kbd } from "./components/kbd";
export {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
  MenuTrigger,
} from "./components/menu";
export { Segmented, type SegmentedOption, type SegmentedProps } from "./components/segmented";
export { Switch, type SwitchProps } from "./components/switch";
export { ToastProvider, useToast, type ToastOptions } from "./components/toast";
