"use client";
import { useSavedState } from "../../preferences/settings-store";

export function useShowArchivedLibrary() {
  const [showArchived, setShowArchived] = useSavedState("account:showArchivedLibrary", false);
  return { showArchived: showArchived === true, setShowArchived };
}
