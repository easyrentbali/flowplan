// Inline creation reuses native database pages and linkedDatabase blocks.
// Parent ancestry owns sidebar placement, space moves, trash and restoration.
import type { Field, View } from "./types";
import { viewTypeNames } from "./view-display";
import { NEW_TIMELINE } from "./database-timeline";
import { newGallery } from "./database-gallery";
import type { Translate } from "./database-setup";
export const inlineViewTypes = ["table", "board", "calendar", "gallery", "list", "timeline", "form", "chart", "feed"] as const;
export type InlineViewType = (typeof inlineViewTypes)[number];
export type InlineViewOptions = { type?: InlineViewType; name?: string };
export function inlineDatabaseSetup(tr: Translate, options: InlineViewOptions = {}): { fields: Field[]; views: View[] } {
  const type = options.type ?? "table";
  const dated = type === "calendar" || type === "timeline";
  return {
    fields: [
      { id: "title", name: tr("Titel", "Title"), type: "text" },
      { id: "status", name: "Status", type: "select", options: [tr("Nicht begonnen", "Not started"), tr("In Arbeit", "In progress"), tr("Erledigt", "Done")] },
      ...(dated ? [{ id: "date", name: tr("Datum", "Date"), type: "date" as const }] : []),
    ],
    views: [{ id: type, name: options.name?.trim() || tr(...viewTypeNames[type]), type, filters: [], sorts: [],
      ...(type === "board" ? { groupBy: "status" } : {}),
      ...(dated ? { dateField: "date" } : {}),
      ...(type === "timeline" ? { timeline: NEW_TIMELINE } : {}),
      ...(type === "gallery" ? { gallery: newGallery } : {}),
    }],
  };
}
