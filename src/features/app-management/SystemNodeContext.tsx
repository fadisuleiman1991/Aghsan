"use client";
import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { Node } from "../../domain/trees/model";
import type { LucideIcon } from "lucide-react";
export const SystemNodeContext = createContext<{
  iconFor?: (id: string) => LucideIcon | undefined;
  showIconProperty?: boolean;
  activate?: (node: Node) => void;
  openFile?: (path: string) => void;
  canDragLayout?: boolean;
  branchActions?: (id: string) => ReactNode;
  movable?: (id: string) => boolean;
  hidden?: (id: string) => boolean;
} | null>(null);
export const useSystemNodeContext = () => useContext(SystemNodeContext);

/** The node-name glyph and icon-property preview share exactly the same registry.
 * Keep the stable technical name alongside the SVG for accessible inspection,
 * filtering, sorting and identifying icons reused at several locations. */
export function SystemIconValue({ node, value }: { node: Node; value: string }) {
  const system = useSystemNodeContext();
  const Icon = system?.showIconProperty ? system.iconFor?.(node.id) : undefined;
  if (!Icon || !value || value === "—") return <bdi>{value}</bdi>;
  return <span className="system-icon-value" data-system-icon-value={value}>
    <Icon size={16} aria-hidden="true" />
    <bdi dir="ltr">{value}</bdi>
  </span>;
}
