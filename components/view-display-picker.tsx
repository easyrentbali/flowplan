"use client";
// Shared by Add view and creation of a new inline database.
import { useId } from "react";
import { viewIcons } from "./ui";
import { useT } from "./i18n";
import { viewTypeNames, viewTypeHints } from "@/lib/view-display";
import type { View } from "@/lib/types";
export function ViewDisplayPicker({ value, types, onChange, disabled = false }: { disabled?: boolean; value: View["type"]; types: View["type"][]; onChange: (type: View["type"]) => void }) {
  const t = useT(), group = useId();
  return <fieldset className="view-type-picker" disabled={disabled}>
    <legend>{t("Darstellung", "Display")}</legend>
    <div role="radiogroup" aria-label={t("Darstellung", "Display")} className="view-type-grid">
      {types.map((type) => { const Icon = viewIcons[type]; return <label key={type} className="view-type-card" data-active={value === type}>
        <input type="radio" name={group} value={type} checked={value === type} onChange={() => onChange(type)} />
        <Icon size={20} aria-hidden /><strong>{t(...viewTypeNames[type])}</strong><small>{t(...viewTypeHints[type])}</small>
      </label>; })}
    </div>
  </fieldset>;
}
