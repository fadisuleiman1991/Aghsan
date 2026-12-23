"use client";
import { navigateRegion } from "../../../shared/ui/focus-controls";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { LibraryBig, X } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import type { LibraryTree } from "../library-view";
import { useLibraryCatalogGroups, type StemTreeOption } from "../hooks/useLibraryCatalogGroups";
import LibraryCatalog from "./LibraryCatalog";
import LibraryGroupIcon from "./LibraryGroupIcon";
import LibraryTrees from "./LibraryTrees";
import LibrarySystemTrees from "./LibrarySystemTrees";
import type { SystemTreeDestination } from "../../app-management/system-tree-options";

type CollectionItem = { id: string; title: string; icon: ReactNode; trees: LibraryTree[] | null; stemTrees?: readonly StemTreeOption[] };

export default function CompactLibrary({ onOpenSystemTree, activeSystemTree }: {
  onOpenSystemTree?: (destination: SystemTreeDestination) => void;
  activeSystemTree?: SystemTreeDestination | null;
} = {}) {
  const { $tr, libraryItemDropProps } = useWorkspace();
  const visibility = useLibraryCatalogGroups("visibility", true).groups;
  const types = useLibraryCatalogGroups("type", true, !!onOpenSystemTree).groups;
  const names = {
    library: $tr(messages.mainLibrary),
    visibility: $tr(messages.visibility),
    type: $tr(messages.treeTypes),
  };
  const collections: { id: string; title: string; items: CollectionItem[] }[] = [
    {
      id: "library",
      title: names.library,
      items: [
        {
          id: "main",
          title: names.library,
          icon: <LibraryBig size={18} aria-hidden="true" />,
          trees: null,
        },
      ],
    },
    ...(["visibility", "type"] as const).map((kind) => ({
      id: kind,
      title: names[kind],
      items: (kind === "visibility" ? visibility : types).map((group) => ({
        id: kind + ":" + group.id,
        title: group.title,
        trees: group.trees,
        stemTrees: group.stemTrees,
        icon: <LibraryGroupIcon id={group.id} typeView={kind === "type"} type={group.type} />,
      })),
    })),
  ];
  const [openId, setOpenId] = useState<string | null>(null);
  const openItem = collections.flatMap((group) => group.items).find((item) => item.id === openId);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const groups = useRef<HTMLElement>(null);
  const panel = useRef<HTMLElement>(null);
  const id = useId();
  function close(restoreFocus: boolean) {
    setOpenId(null);
    if (restoreFocus) trigger.current?.focus();
  }
  useLayoutEffect(() => {
    const rail = root.current;
    const scroller = groups.current;
    const anchor = trigger.current;
    const popup = panel.current;
    if (!openItem || !rail || !scroller || !anchor || !popup) return;

    function align() {
      if (!rail || !anchor || !popup) return;
      const railTop = rail.getBoundingClientRect().top;
      const anchorTop = anchor.getBoundingClientRect().top;
      const viewportBottom = window.innerHeight - 8;
      popup.style.maxBlockSize = Math.max(0, viewportBottom - railTop) + "px";
      const bottomLimit = viewportBottom - popup.offsetHeight;
      // Match the pressed icon's top, moving up only if the list needs room.
      const offset = Math.max(0, Math.min(anchorTop, bottomLimit) - railTop);
      popup.style.insetBlockStart = offset + "px";
    }
    align();
    const observer = new ResizeObserver(align);
    observer.observe(rail);
    observer.observe(scroller);
    observer.observe(popup);
    scroller.addEventListener("scroll", align, { passive: true });
    window.addEventListener("resize", align);
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", align);
      window.removeEventListener("resize", align);
    };
  }, [openItem?.id]);
  useEffect(() => {
    if (!openItem) return;
    closeButton.current?.focus();
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpenId(null);
    }
    function onKey(event: KeyboardEvent) {
      if (
        event.key === "Escape" &&
        !event.defaultPrevented &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        close(true);
      }
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [openItem?.id]);
  return (
    <div className="compact-library" ref={root}>
      <nav ref={groups} className="compact-library-groups" aria-label={names.library}>
        {collections.map(({ id: groupId, title: groupTitle, items }) => (
          <div className="compact-library-group" key={groupId} role="group" aria-label={groupTitle}>
            {items.map(({ id: itemId, title, icon }) => (
              <button
                type="button"
                className="compact-library-trigger"
                key={itemId}
                title={title}
                aria-label={title}
                aria-expanded={openItem?.id === itemId}
                aria-controls={openItem?.id === itemId ? id : undefined}
                onClick={(event) => {
                  trigger.current = event.currentTarget;
                  setOpenId(openId === itemId ? null : itemId);
                }}
              >
                {icon}
              </button>
            ))}
          </div>
        ))}
      </nav>
      {openItem && (
        <section
          ref={panel}
          id={id}
          data-navigation-region=""
          onKeyDown={(event) => navigateRegion(event, event.currentTarget)}
          className="compact-library-panel"
          aria-label={openItem.title}
        >
          <div className="compact-library-panel-title">
            <strong>
              <bdi>{openItem.title}</bdi>
            </strong>
            <button
              ref={closeButton}
              type="button"
              className="icon-button"
              aria-label={$tr(messages.closeLibrary)}
              onClick={() => close(true)}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <nav
            {...libraryItemDropProps?.("")}
            className="library compact-library-scroll ui-scroll-region"
            aria-label={openItem.title}
            onClick={(event) => {
              if ((event.target as Element).closest("button.library-tree")) close(true);
            }}
          >
            {openItem.trees === null ? (
              <LibraryCatalog view="folders" />
            ) : openItem.trees.length || openItem.stemTrees?.length ? (
              <>
                <LibrarySystemTrees items={openItem.stemTrees ?? []} active={activeSystemTree} onOpen={onOpenSystemTree} />
                <LibraryTrees folder={null} items={openItem.trees} />
              </>
            ) : (
              <p className="sidebar-empty">{$tr(messages.noTreesInThisGroup)}</p>
            )}
          </nav>
        </section>
      )}
    </div>
  );
}
