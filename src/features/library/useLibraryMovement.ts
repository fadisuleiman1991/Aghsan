"use client";
import { useEffect, useRef, useState } from "react";
import { createDragCarry, dragHitAt, dragLayoutRect } from "../../shared/ui/drag-visual";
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
  const [libraryDrag, storeLibraryDrag] = useState<LibraryDrag | null>(null);
  const [libraryDropTarget, setLibraryDropTarget] = useState<string | null | undefined>(undefined);
  const sourceRow = useRef<HTMLElement | null>(null);
  const nativeCarry = useRef<ReturnType<typeof createDragCarry>>(null);
  const removeVisuals = () => {
    nativeCarry.current?.remove();
    nativeCarry.current = null;
    sourceRow.current?.removeAttribute("data-library-drag-source");
    sourceRow.current = null;
  };
  useEffect(() => removeVisuals, []);
  const setLibraryDrag = (item: LibraryDrag, element?: HTMLElement) => {
    removeVisuals();
    sourceRow.current = element ?? null;
    element?.setAttribute("data-library-drag-source", "");
    storeLibraryDrag(item);
  };
  const finishLibraryDrag = () => {
    removeVisuals();
    setLibraryZone(null);
    storeLibraryDrag(null);
    setLibraryDropTarget(undefined);
  };
  const sourceLibrary = () => sourceRow.current?.closest<HTMLElement>(".library");
  const rowsWithin = (library: HTMLElement) =>
    Array.from(library.querySelectorAll<HTMLElement>("[data-library-item]"))
      .filter((row) => row.getClientRects().length > 0);
  function pinLibraryHit(point: { clientX: number; clientY: number }, fallback?: HTMLElement) {
    const library = sourceLibrary();
    if (!library) return fallback;
    const bounds = library.getBoundingClientRect();
    if (point.clientX < bounds.left || point.clientX >= bounds.right ||
        point.clientY < bounds.top || point.clientY >= bounds.bottom) return;
    return dragHitAt(rowsWithin(library), point);
  }
  function placementAt(point: { clientX: number; clientY: number }, source: string, fallback?: HTMLElement) {
    const row = pinLibraryHit(point, fallback);
    if (!row?.dataset.libraryItem) return null;
    const rect = dragLayoutRect(row);
    return inspectLibraryRowPlacement(libraryNodeList, source, row.dataset.libraryItem,
      (point.clientY - rect.top) / rect.height);
  }
  function libraryItemDropProps(id: string) {
    return {
      "data-library-item": id || undefined,
      // Let the list receive dragover in the preview gap. Hit testing uses original slots.
      onDragLeave: (e: React.DragEvent<HTMLElement>) => {
        if (id) return;
        if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node | null))
          setLibraryZone(null);
      },
      "data-drop-invalid": (!!id && libraryZone?.id === id && !!libraryZone.reason) || undefined,
      "data-drop-zone": !!id && libraryZone?.id === id ? libraryZone.zone : undefined,
      onDragOver: (e: React.DragEvent<HTMLElement>) => {
        if (!libraryDrag || busy) return;
        e.preventDefault();
        e.stopPropagation();
        const placement = placementAt(e, libraryDrag.kind + ":" + libraryDrag.id, e.currentTarget);
        e.dataTransfer.dropEffect = placement && "parent" in placement ? "move" : "none";
        setLibraryDropTarget(undefined);
        setLibraryZone(placement ? { ...placement.marker, reason: placement.reason } : null);
      },
      onDrop: (e: React.DragEvent<HTMLElement>) => {
        const source = readLibraryDrag(e.dataTransfer.getData(libraryDragType));
        if (!source || busy) return;
        e.preventDefault();
        e.stopPropagation();
        const key = source.kind + ":" + source.id;
        const placement = placementAt(e, key, e.currentTarget);
        finishLibraryDrag();
        if (placement && "parent" in placement)
          void performLibraryMove(key, undefined, placement.parent, placement.before);
      },
    };
  }
  function startLibraryDrag(e: React.DragEvent<HTMLElement>, item: LibraryDrag) {
    if (busy || !user || user.must_change) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData(libraryDragType, JSON.stringify(item));
    e.dataTransfer.effectAllowed = "move";
    setLibraryDrag(item, e.currentTarget);
    if (e.dataTransfer.setDragImage) {
      const carry = createDragCarry(e.currentTarget, e, { className: "library-row-carry" });
      if (carry) {
        nativeCarry.current = carry;
        e.dataTransfer.setDragImage(carry.element, carry.offsetX, carry.offsetY);
        requestAnimationFrame(() => { carry.remove(); if (nativeCarry.current === carry) nativeCarry.current = null; });
      }
    }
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
