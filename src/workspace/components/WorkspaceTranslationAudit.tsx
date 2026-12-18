"use client";
import { useManagementConfig } from "../../features/app-management/useManagementConfig";
import { shortcutControlProps } from "../../features/tree-editor/editor-shortcuts";
import { navigateRegion } from "../../shared/ui/focus-controls";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Languages } from "lucide-react";
import Dialog from "../../shared/ui/Dialog";
import { useDataLanguages } from "../../shared/ui/DataLanguagePicker";
import { supportedLanguages } from "../../shared/i18n/locales";
import { definitionColumns } from "../../domain/properties/tree-properties";
import { messages } from "../../shared/i18n/translations";
import { isMetaTree } from "../../domain/meta/meta-tree";
import type { LibraryNameItem } from "../../domain/library/localized-library-name";
import { findNodeProperty } from "../../domain/properties/localized-tree-properties";
import type { Node } from "../../domain/trees/model";
import {
  definitionTranslationFields,
  findTranslation,
  nodeTranslationFields,
  nodeTranslationValue,
} from "../../domain/trees/manual-data-translations";
import { usePreferences } from "../../features/preferences/preferences";
import { useWorkspace } from "../context";

type Fields = ReturnType<typeof nodeTranslationFields>;
type Audit = {
  code: string;
  select: (code: string) => void;
  nodeMissingField: (node: Node, key: string) => boolean;
  nodeMissingFields: (node: Node, prefix: string) => boolean;
  definitionMissing: (id: string, source: string) => boolean;
  treeMissing: boolean;
  treeName: string;
  schemaMissing: ReturnType<typeof definitionTranslationFields>;
  rows: () => { node: Node; fields: Fields }[];
};
const Context = createContext<Audit | null>(null);
export const useTranslationAudit = () => useContext(Context);

export function WorkspaceTranslationAuditProvider({ children }: { children: ReactNode }) {
  const { tree, trees, definitions } = useWorkspace();
  const { languagePacks } = usePreferences();
  const [selected, select] = useState("");
  const code =
    supportedLanguages.some((language) => language === selected) ||
    languagePacks.some((pack) => pack.code === selected)
      ? selected
      : "";
  const dictionary = languagePacks.find((pack) => pack.code === code)?.data;
  const itemName =
    tree?.localizedName ?? trees.find((entry) => entry.id === tree?.id)?.localizedName;
  const context = useMemo<Audit>(() => {
    const meta = isMetaTree(tree);
    const nodeFields = new WeakMap<Node, Fields>();
    const defMap = code
      ? new Map(definitionColumns(definitions).map(({ definition }) => [definition.id, definition]))
      : undefined;
    const missing = (node: Node) => {
      let fields = nodeFields.get(node);
      if (!fields) {
        fields = code
          ? nodeTranslationFields(node, definitions).filter(({ source, key }) => {
              if (meta)
                return key === "name" && !findTranslation(node.dataTranslations, source, code);
              const property = key.startsWith("property.")
                ? findNodeProperty(node.props, key.slice(9))
                : undefined;
              const values = property?.translations;
              const legacy = values && Object.hasOwn(values, code) ? values[code] : undefined;
              const definition = property && defMap?.get(property.id);
              const preset =
                definition?.defaultMode === "constant" &&
                definition.defaultValue === property?.value
                  ? findTranslation(definition.dataTranslations, source, code)
                  : "";
              return !legacy && !preset && !nodeTranslationValue(node, source, code, dictionary);
            })
          : [];
        nodeFields.set(node, fields);
      }
      return fields;
    };
    const schemaMissing = code
      ? definitionTranslationFields(definitions).filter(
          ({ source, definitionId }) =>
            !findTranslation(defMap?.get(definitionId)?.dataTranslations, source, code),
        )
      : [];
    const schemaSources = new Map<string, Set<string>>();
    for (const { definitionId, source } of schemaMissing) {
      const fields = schemaSources.get(definitionId) || new Set<string>();
      fields.add(source.trim());
      schemaSources.set(definitionId, fields);
    }
    const libraryMissing = ({ name, localizedName }: LibraryNameItem) =>
      !!code &&
      (localizedName?.source !== name ||
        !Object.hasOwn(localizedName.variants, code) ||
        !localizedName.variants[code]?.trim());
    const treeMissing =
      !!tree && !isMetaTree(tree) && libraryMissing({ name: tree.name, localizedName: itemName });
    const treeName = tree?.name ?? "";
    return {
      code,
      select,
      treeMissing,
      treeName,
      schemaMissing,
      nodeMissingField: (node, key) => missing(node).some((field) => field.key === key),
      nodeMissingFields: (node, prefix) =>
        missing(node).some((field) => field.key.startsWith(prefix)),
      definitionMissing: (id, source) => schemaSources.get(id)?.has(source.trim()) ?? false,
      rows: () =>
        code && tree
          ? tree.nodes.flatMap((node) => {
              const fields = missing(node);
              return fields.length ? [{ node, fields }] : [];
            })
          : [],
    };
  }, [code, definitions, dictionary, itemName, tree]);
  return <Context.Provider value={context}>{children}</Context.Provider>;
}

export function WorkspaceTranslationAuditButton({ labeled = false }: { labeled?: boolean } = {}) {
  const {
    config: { shortcuts },
  } = useManagementConfig();
  const audit = useTranslationAudit();
  const { t } = usePreferences();
  const languages = useDataLanguages();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const [report, setReport] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu || typeof document === "undefined") return;
    menuRef.current
      ?.querySelector<HTMLElement>("button:not(:disabled)")
      ?.focus({ preventScroll: true });
    function outside(event: PointerEvent) {
      // Do not swallow the pointer: the same tap or swipe still reaches the table.
      if (event.target instanceof Node && !root.current?.contains(event.target)) setMenu(false);
    }
    function escape(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        document.querySelector("dialog[open]")
      )
        return;
      setMenu(false);
      if (root.current?.contains(document.activeElement)) {
        event.preventDefault();
        trigger.current?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
    };
  }, [menu]);
  if (!audit) return null;
  const choose = (code: string) => {
    audit.select(code);
    setMenu(false);
    trigger.current?.focus({ preventScroll: true });
  };
  return (
    <div ref={root} className="workspace-translation-audit-picker">
      <button
        ref={trigger}
        type="button"
        className="icon-button workspace-translation-audit-trigger"
        data-active={!!audit.code || undefined}
        aria-expanded={menu}
        aria-controls={menu ? id : undefined}
        aria-label={t(messages.dataTranslationReview)}
        {...shortcutControlProps(t(messages.dataTranslationReview), "translation", shortcuts)}
        onClick={() => setMenu((value) => !value)}
      >
        <Languages size={18} aria-hidden="true" />
        {labeled && (
          <span className="workspace-action-label">{t(messages.dataTranslationReview)}</span>
        )}
      </button>
      {menu && (
        <div
          id={id}
          ref={menuRef}
          data-navigation-region=""
          onKeyDown={(event) => navigateRegion(event, event.currentTarget)}
          className="workspace-translation-audit-menu"
          role="group"
          aria-label={t(messages.dataTranslationReviewChoose)}
        >
          {languages.map((language) => (
            <button
              key={language.code}
              type="button"
              aria-pressed={language.code === audit.code}
              onClick={() => choose(language.code)}
            >
              <bdi lang={language.code}>{language.name}</bdi>
            </button>
          ))}
          {!!audit.code && (
            <>
              <hr className="workspace-translation-audit-divider" />
              <button
                type="button"
                onClick={() => {
                  setMenu(false);
                  setReport(true);
                }}
              >
                {t(messages.dataTranslationReviewReport)}
              </button>
              <button type="button" onClick={() => choose("")}>
                {t(messages.dataTranslationReviewOff)}
              </button>
            </>
          )}
        </div>
      )}
      {report && (
        <WorkspaceTranslationAuditReport
          onClose={() => {
            setReport(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        />
      )}
    </div>
  );
}

export function WorkspaceTranslationAuditReport({ onClose }: { onClose: () => void }) {
  const audit = useTranslationAudit();
  const { t } = usePreferences();
  const languages = useDataLanguages();
  const { $tr, editNode, owned } = useWorkspace();
  const [pageSize, setPageSize] = useState(100);
  if (!audit?.code) return null;
  const rows = audit.rows();
  const count =
    Number(audit.treeMissing) +
    audit.schemaMissing.length +
    rows.reduce((total, row) => total + row.fields.length, 0);
  const title = languages.find((language) => language.code === audit.code)?.name;
  return (
    <Dialog
      open
      title={
        <>
          {t(messages.dataTranslationReviewLanguage)}: <bdi>{title}</bdi>
        </>
      }
      className="workspace-translation-audit-report"
      onCloseRequest={onClose}
    >
      <p role="status">
        {count
          ? t(messages.dataTranslationReviewCount, count)
          : t(messages.dataTranslationReviewComplete)}
      </p>
      {count > 0 && (
        <div className="workspace-translation-audit-scroll">
          {audit.treeMissing && (
            <p>
              <strong>{$tr(messages.treeName)}: </strong>
              <bdi>{audit.treeName}</bdi>
            </p>
          )}
          {audit.schemaMissing.length > 0 && (
            <section>
              <strong>{$tr(messages.treeProperties)}</strong>
              <ul>
                {audit.schemaMissing.map((field) => (
                  <li key={field.key}>
                    {$tr(field.label)}: <bdi>{field.source}</bdi>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {rows.slice(0, pageSize).map(({ node, fields }) => (
            <section key={node.id}>
              {owned ? (
                <button
                  className="text-button"
                  type="button"
                  onClick={(event) => {
                    event.currentTarget.closest("dialog")?.close();
                    onClose();
                    editNode(node);
                  }}
                >
                  <bdi>{node.name}</bdi>
                </button>
              ) : (
                <strong>
                  <bdi>{node.name}</bdi>
                </strong>
              )}
              <ul>
                {fields.map((field) => (
                  <li key={field.key}>
                    {$tr(field.label)}: <bdi>{field.source}</bdi>
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {pageSize < rows.length && (
            <button
              className="text-button"
              type="button"
              onClick={() => setPageSize((size) => size + 100)}
            >
              {t(messages.dataTranslationReviewMore)}
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
}
