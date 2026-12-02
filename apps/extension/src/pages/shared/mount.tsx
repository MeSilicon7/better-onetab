import "@better-onetab/ui/fonts";
import "../../styles.css";
import { applyCachedTheme, ToastProvider } from "@better-onetab/ui";
import { StrictMode, type ComponentType } from "react";
import { createRoot } from "react-dom/client";

/** Entry point shared by every page: theme first (no flash), then React. */
export async function mount(App: ComponentType): Promise<void> {
  applyCachedTheme();

  // `bun run dev:ui` opens the pages as plain web pages: swap in a fake
  // `browser` API. This branch is removed from production builds.
  if (import.meta.env.DEV && typeof browser === "undefined") {
    const { installPreview } = await import("../../dev/preview");
    await installPreview();
  }

  const root = document.getElementById("root");
  if (!root) throw new Error("Missing #root element.");
  createRoot(root).render(
    <StrictMode>
      <ToastProvider>
        <App />
      </ToastProvider>
    </StrictMode>,
  );
}
