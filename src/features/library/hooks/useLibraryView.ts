"use client";
import { useSavedState } from "../../preferences/settings-store";
import type { LibraryView } from "../library-view";
export function useLibraryView(identity: string) {
  const [libraryView, setLibraryView] = useSavedState<LibraryView>(
    "account:library",
    "folders",
    "aghsan-library-view:" + identity,
  );
  return {
    libraryView: ["folders", "type", "visibility"].includes(libraryView)
      ? libraryView
      : ("folders" as LibraryView),
    setLibraryView,
  };
}
