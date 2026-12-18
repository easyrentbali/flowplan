"use client";
// One live preference for docked, overlay and nested record peeks. Modals
// are often mounted long before they open, so initial state becomes stale.
import { useCallback, useSyncExternalStore } from "react";
import { readSidePanelWidth, subscribeSidePanelWidth, writeSidePanelWidth, type SidePanelKind } from "@/lib/side-panel";
export function useSidePanelWidth(kind: SidePanelKind) {
  const read = useCallback(() => readSidePanelWidth(kind), [kind]);
  const width = useSyncExternalStore(subscribeSidePanelWidth, read, () => null);
  const choose = useCallback((value: number | null) => writeSidePanelWidth(kind, value), [kind]);
  return [width, choose] as const;
}
