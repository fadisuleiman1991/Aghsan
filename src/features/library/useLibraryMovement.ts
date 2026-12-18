"use client";
import { useState } from "react";
import { messages } from "../../shared/i18n/translations";
import type { User } from "../../shared/accounts/user";
import type { Run, Setter } from "../../workspace/contracts";
import type { LibraryFolder } from "../../domain/library/library-folders";
import { libraryNodes, validateLibraryMovement } from "../../domain/library/library-movement";
import { inspectLibraryRowPlacement } from "./library-drop-placement";
import type { Tree } from "../../domain/trees/model";
import { branchMove, relocate } from "../../domain/trees/node-movement";
import type { BranchMove } from "../../domain/trees/node-movement";
import { libraryDragType, readLibraryDrag, planLibraryDrop } from "./library-drag";
import type { LibraryDrag } from "./library-drag";
import type { LibraryTree } from "./library-view";

type TreeMoveUpdate = {
  id: string;
  previousVersion: number;
  version: number;
  folder: string | null;
};

export function useLibraryMovement({
  trees,
  folders,
  libraryOrder,
  user,
  busy,
  latestTree,
  setTree,
  setFolderExpanded,
  folderRequest,
  run,
  setError,
  setNotice,
}: {
  trees: (LibraryTree & { version: number })[];
  folders: LibraryFolder[];
  libraryOrder: Record<string, number>;
  user: User | null;
  busy: boolean;
  latestTree: { current: Tree | null };
  setTree: Setter<Tree | null>;
  setFolderExpanded: Setter<Set<string>>;
  folderRequest: (body: Record<string, unknown>) => Promise<{ treeUpdates?: TreeMoveUpdate[] }>;
  run: Run;
  setError: (message: string) => void;
  setNotice: (message: string) => void;
}) {
  const [libraryZone, setLibraryZone] = useState<{
    id: string;
    zone: "before" | "inside" | "after";
    reason?: string;
  } | null>(null);
  const [libraryMovement, setLibraryMovement] = useState<string | null>(null);
  const libraryNodeList = libraryNodes(
    folders,
    trees.filter((t) => t.owner === user?.id || t.visibility === "public"),
    libraryOrder,
  );
  async function performLibraryMove(
    id: string,
    mode?: BranchMove,
    parent?: string | null,
    before?: string,
    dryRun = false,
  ) {
    if (!user || user.must_change || busy) return false;
    try {
      const next = validateLibraryMovement(
        mode
          ? branchMove(libraryNodeList, id, mode)
          : relocate(libraryNodeList, id, parent ?? null, before),
      );
      if (dryRun) return true;
      finishLibraryDrag();
      const success = await run(async () => {
        const result = await folderRequest({
          action: "moveLibrary",
          id,
          mode,
          parent,
          before,
          treeVersions: Object.fromEntries(
            trees.map((t) => [
              t.id,
              latestTree.current && latestTree.current.id === t.id
                ? latestTree.current.version
                : t.version,
            ]),
          ),
        });
        setLibraryMovement(null);
        const moved = next.find((n) => n.id === id);
        if (moved?.parentId) setFolderExpanded((s) => new Set([...s, moved.parentId!.slice(7)]));
        for (const update of result?.treeUpdates || [])
          setTree((current) =>
            current && current.id === update.id && current.version === update.previousVersion
              ? { ...current, folder: update.folder, version: update.version }
              : current,
          );
        setNotice(messages.movedInTheLibrary);
      });
      return success;
    } catch (e) {
      if (!dryRun) setError(e instanceof Error ? e.message : messages.anErrorOccurred);
      return false;
    }
  }
  function libraryItemDropProps(id: string) {
    return {
      "data-library-item": id,
      onDragLeave: (e: React.DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node | null))
          setLibraryZone(null);
      },
      "data-drop-invalid": (libraryZone?.id === id && !!libraryZone.reason) || undefined,
      "data-drop-zone": libraryZone?.id === id ? libraryZone.zone : undefined,
      onDragOver: (e: React.DragEvent) => {
        if (!libraryDrag || busy) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        const placement = inspectLibraryRowPlacement(
          libraryNodeList,
          libraryDrag.kind + ":" + libraryDrag.id,
          id,
          (e.clientY - rect.top) / rect.height,
        );
        e.dataTransfer.dropEffect = placement && "parent" in placement ? "move" : "none";
        setLibraryDropTarget(undefined);
        setLibraryZone(placement ? { ...placement.marker, reason: placement.reason } : null);
      },
      onDrop: (e: React.DragEvent) => {
        const source = readLibraryDrag(e.dataTransfer.getData(libraryDragType));
        if (!source || busy) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = e.currentTarget.getBoundingClientRect();
        const key = source.kind + ":" + source.id;
        const placement = inspectLibraryRowPlacement(
          libraryNodeList,
          key,
          id,
          (e.clientY - rect.top) / rect.height,
        );
        if (!placement || !("parent" in placement)) {
          finishLibraryDrag();
          return;
        }
        void performLibraryMove(key, undefined, placement.parent, placement.before);
      },
    };
  }
  const [libraryDrag, setLibraryDrag] = useState<LibraryDrag | null>(null);
  const [libraryDropTarget, setLibraryDropTarget] = useState<string | null | undefined>(undefined);
  const finishLibraryDrag = () => {
    setLibraryZone(null);
    setLibraryDrag(null);
    setLibraryDropTarget(undefined);
  };
  function startLibraryDrag(e: React.DragEvent, item: LibraryDrag) {
    if (busy || !user || user.must_change) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(libraryDragType, JSON.stringify(item));
    e.dataTransfer.effectAllowed = "move";
    setLibraryDrag(item);
  }
  async function moveLibraryItem(item: LibraryDrag, target: string | null) {
    await performLibraryMove(
      item.kind + ":" + item.id,
      undefined,
      target ? "folder:" + target : null,
    );
  }
  function libraryDropProps(target: string | null) {
    return {
      "data-library-folder": target || "root",
      "data-drop-invalid":
        (libraryZone?.id === "library-root" && !!libraryZone.reason) || undefined,
      "data-drop-zone": libraryZone?.id === "library-root" ? libraryZone.zone : undefined,
      onDragOver: (e: React.DragEvent) => {
        if (!libraryDrag || busy || !user) return;
        try {
          if (!planLibraryDrop(libraryDrag, target, folders, trees, user.id)) {
            setLibraryZone({
              id: "library-root",
              zone: "inside",
              reason: messages.dropSamePosition,
            });
            setLibraryDropTarget(undefined);
            return;
          }
        } catch (error) {
          setLibraryZone({
            id: "library-root",
            zone: "inside",
            reason: error instanceof Error ? error.message : messages.dropActionRejected,
          });
          setLibraryDropTarget(undefined);
          return;
        }
        setLibraryZone(null);
        e.preventDefault();
        e.stopPropagation();
        e.dataTransfer.dropEffect = "move";
        setLibraryDropTarget(target);
      },
      onDragLeave: (e: React.DragEvent) => {
        if (e.currentTarget.contains(e.relatedTarget as globalThis.Node | null)) return;
        setLibraryDropTarget(undefined);
        setLibraryZone(null);
      },
      onDrop: (e: React.DragEvent) => {
        const item = readLibraryDrag(e.dataTransfer.getData(libraryDragType));
        if (!item) return;
        e.preventDefault();
        e.stopPropagation();
        void moveLibraryItem(item, target);
      },
    };
  }

  return {
    libraryNodeList,
    libraryZone,
    setLibraryZone,
    libraryMovement,
    setLibraryMovement,
    performLibraryMove,
    libraryItemDropProps,
    libraryDrag,
    setLibraryDrag,
    libraryDropTarget,
    setLibraryDropTarget,
    startLibraryDrag,
    finishLibraryDrag,
    moveLibraryItem,
    libraryDropProps,
  };
}
