"use client";
import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { Node } from "../../domain/trees/model";
import type { LucideIcon } from "lucide-react";
export const SystemNodeContext = createContext<{
  iconFor?: (id: string) => LucideIcon | undefined;
  activate?: (node: Node) => void;
  openFile?: (path: string) => void;
  canDragLayout?: boolean;
  branchActions?: (id: string) => ReactNode;
  movable?: (id: string) => boolean;
  hidden?: (id: string) => boolean;
} | null>(null);
export const useSystemNodeContext = () => useContext(SystemNodeContext);
