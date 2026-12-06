"use client";
import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { useWorkspaceController } from "../controller";

export type WorkspaceState = ReturnType<typeof useWorkspaceController>;

// A feature gets only the operations and state listed in its own contract.
export function defineFeature<K extends keyof WorkspaceState>(
  name: string,
  ...keys: K[]
) {
  const context = createContext<Pick<WorkspaceState, K> | null>(null);
  context.displayName = name;
  return {
    useState() {
      const value = useContext(context);
      if (!value) throw new Error(name + " provider missing");
      return value;
    },
    provide(workspace: WorkspaceState, children: ReactNode) {
      const value = {} as Pick<WorkspaceState, K>;
      for (const key of keys) value[key] = workspace[key];
      return <context.Provider value={value}>{children}</context.Provider>;
    },
  };
}
