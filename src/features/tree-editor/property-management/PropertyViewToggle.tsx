"use client";
import { Eye, EyeOff, Pin, PinOff, Tag } from "lucide-react";
import { propertyViewBooleanIds, propertyViewMeta as m } from "../../../domain/properties/property-tree";

const names = new Set<string>([m.gridFrontName, m.gridBackName, m.slidesFrontName, m.slidesBackName]);

export function isPropertyViewToggleColumn(key: string) {
  return key.startsWith("p:") && propertyViewBooleanIds.has(key.slice(2));
}

export default function PropertyViewToggle({ id, label, active, disabled, onToggle }: {
  id: string; label: string; active: boolean; disabled?: boolean; onToggle: () => void;
}) {
  const isName = names.has(id);
  const Icon = id === m.tablePinned ? (active ? PinOff : Pin) : active ? Eye : EyeOff;
  return <button type="button" className="icon-button property-view-toggle" aria-label={label}
    title={label} aria-pressed={active} disabled={disabled}
    onClick={event => { event?.stopPropagation(); if (!disabled) onToggle(); }}
    onDoubleClick={event => event.stopPropagation()}>
    {isName ? <Tag size={16} aria-hidden="true" data-property-name-icon={active ? "shown" : "hidden"}>
      {!active && <path d="M2 22 22 2" data-property-name-slash="" />}
    </Tag> : <Icon size={16} aria-hidden="true" />}
  </button>;
}
