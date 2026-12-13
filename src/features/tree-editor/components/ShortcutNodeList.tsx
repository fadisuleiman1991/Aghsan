"use client";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { Link2, Search, X } from "lucide-react";
import { nodePath, type Node } from "../../../domain/trees/model";
import { searchShortcutNodes, shortcutPage, shortcutsTo } from "../../../domain/trees/node-shortcuts";
import { translatedTreeText } from "../../../domain/trees/translated-tree-text";
import { messages as m } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";
import { usePreferences } from "../../preferences/preferences";
import ActionButton from "../../../shared/ui/ActionButton";
import KeyboardPopover from "../../../shared/ui/KeyboardPopover";

export function ShortcutSearch({ query, label, onChange }: {
  query: string; label: string; onChange: (value: string) => void;
}) {
  const { $tr } = useWorkspace();
  const input = useRef<HTMLInputElement>(null);
  const clear = $tr(m.clearNodeSearch);
  return <div className="search-control shortcut-search">
    <div className="workspace-search-field" data-has-value={!!query}>
      <Search className="workspace-search-icon" size={15} aria-hidden="true" />
      <input ref={input} type="search" aria-label={label} placeholder={label}
        value={query} onChange={event => onChange(event.target.value)}
        onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.preventDefault(); }} />
      {!!query && <button type="button" className="workspace-search-clear" title={clear} aria-label={clear}
        onClick={() => { onChange(""); input.current?.focus(); }}><X size={15} aria-hidden="true" /></button>}
    </div>
  </div>;
}

export function ShortcutNodeList({ nodes, selected, onChoose }: {
  nodes: readonly Node[]; selected?: string; onChoose: (node: Node) => void;
}) {
  const { tree, $tr } = useWorkspace();
  const { activeLanguage, dataDictionary } = usePreferences();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const title = (node: Node) => translatedTreeText(node, node.name, activeLanguage, dataDictionary);
  const matches = useMemo(() => searchShortcutNodes(nodes, query, title), [nodes, query, activeLanguage, dataDictionary]);
  const { page, pageCount, visible } = shortcutPage(matches, index);
  return <section className="shortcut-node-list">
    <ShortcutSearch label={$tr(m.searchNodes)} query={query} onChange={value => { setQuery(value); setIndex(0); }} />
    {visible.length ? <ul className="shortcut-results" aria-label={$tr(m.shortcutMatches)}>
      {visible.map(node => {
        const path = tree ? nodePath(tree.nodes, node.parentId).map(title).join(" / ") : "";
        return <li key={node.id}><button type="button" className="button" aria-current={selected === node.id || undefined}
          onClick={() => onChoose(node)}>
          <bdi>{title(node)}</bdi>
          {path && <small className="muted"><bdi>{path}</bdi></small>}
        </button></li>;
      })}
    </ul> : <p className="muted" role="status">{$tr(m.shortcutNoMatches)}</p>}
    {pageCount > 1 && <div className="inline shortcut-pages">
      <ActionButton type="button" disabled={page === 0} onClick={() => setIndex(page - 1)}>{$tr(m.shortcutPreviousPage)}</ActionButton>
      <bdi aria-live="polite">{page + 1} / {pageCount}</bdi>
      <ActionButton type="button" disabled={page + 1 >= pageCount} onClick={() => setIndex(page + 1)}>{$tr(m.shortcutNextPage)}</ActionButton>
    </div>}
  </section>;
}

export function ShortcutNodeMenu({ nodes, selected, onChoose, open, onOpenChange, label, disabled, actionStyle, children }: {
  nodes: readonly Node[]; selected?: string; onChoose: (node: Node) => void; open: boolean;
  onOpenChange: (open: boolean) => void; label: string; disabled?: boolean; actionStyle?: boolean; children: ReactNode;
}) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const bindTrigger = useCallback((button: HTMLButtonElement | null) => {
    setHost(button ? button.closest<HTMLElement>("dialog, [data-workspace-fullscreen]") ?? button.ownerDocument.body : null);
  }, []);
  return <Popover.Root open={open} onOpenChange={onOpenChange}>
    <Popover.Trigger asChild>
      <button ref={bindTrigger} type="button" className={(actionStyle ? "action-button" : "button") + " shortcut-menu-trigger"}
        disabled={disabled} onClick={event => event.stopPropagation()}>
        {children}
      </button>
    </Popover.Trigger>
    {open && host && <Popover.Portal container={host}>
      <KeyboardPopover ref={panel} className="preference-menu shortcut-choice-menu"
        aria-label={label} align="start" sideOffset={4} collisionPadding={8}
        onOpenAutoFocus={event => {
          const field = panel.current?.querySelector<HTMLInputElement>("input[type=search]");
          if (field) { event.preventDefault(); field.focus({ preventScroll: true }); }
        }}
        onClick={event => event.stopPropagation()}>
        <ShortcutNodeList nodes={nodes} selected={selected} onChoose={node => {
          onChoose(node);
          onOpenChange(false);
        }} />
      </KeyboardPopover>
    </Popover.Portal>}
  </Popover.Root>;
}

export function ShortcutBacklinks({ node, onNavigate }: {
  node: Node; onNavigate?: (target: Node) => void;
}) {
  const { tree, $tr, revealLinkedNode } = useWorkspace();
  const [open, setOpen] = useState(false);
  const links = tree && !node.shortcutTo ? shortcutsTo(tree.nodes, node.id) : [];
  if (!links.length) return null;
  const title = $tr(m.nodeShortcutsToOriginal) + " (" + links.length + ")";
  return <ShortcutNodeMenu actionStyle label={title} open={open} onOpenChange={setOpen} nodes={links} onChoose={target => {
    if (revealLinkedNode(target)) onNavigate?.(target);
  }}>
    <Link2 size={16} aria-hidden="true" />{title}
  </ShortcutNodeMenu>;
}
