import { baseTypes, type Node, type Property } from "../../domain/trees/model";
import type { PropertyDefinition } from "../../domain/properties/tree-properties";
import { catalog, messages as m } from "../../shared/i18n/translations";
import type { Translate } from "../../workspace/contracts";
import { managedShortcutHint, treeShortcuts } from "../tree-editor/editor-shortcuts";
import { commandNames, utilityNames } from "./catalog";
import type {
  DesktopGroup,
  EditableCommand,
  ManagementConfig,
  ToolbarSize,
  Utility,
} from "../../shared/preferences/management-config";
import { interfaceItemHidden, placedUtilities } from "./interface-layout";
import { codeFileRole } from "../../shared/files/code-file-kind";
import {
  codeExtension,
  codeExtensions,
  fileRoleLabels,
  knownSystemCodePath,
} from "./system-code-catalog";
import { systemSourceReference } from "./system-source-ref";
import {
  capabilityProperty,
  interfaceCapabilities,
  interfaceCapabilityValues,
} from "./interface-capabilities";
import {
  interfaceSources as ui,
  operationSources as logic,
  type CatalogNode,
} from "./system-tree-catalog";

export type SystemTreeKind = "interface" | "operations" | "code";
export const systemTitles: Record<SystemTreeKind, string> = {
  interface: m.manageInterface,
  operations: m.systemSettingsOperations,
  code: m.manageCode,
};
export type SettingKey = "theme" | "locale" | "motion" | "library";
export type Binding =
  | { kind: "group"; id: DesktopGroup }
  | { kind: "utility"; id: Utility }
  | { kind: "shortcut"; id: EditableCommand }
  | { kind: "setting"; id: SettingKey };
export type SystemEntry = {
  glyph: string;
  binding?: Binding;
  path?: string;
  shortcutCommand?: EditableCommand;
};
export const systemTreeOwner = "aghsan-system";

type CommandId = keyof typeof treeShortcuts;
const commandDetails: Record<CommandId, [string, string]> = {
  add: ["Plus", m.systemOpAdd],
  save: ["Save", m.systemOpSave],
  undo: ["Undo2", m.systemOpUndo],
  redo: ["Redo2", m.systemOpUndo],
  search: ["Search", m.systemOpSearch],
  duplicate: ["CopyPlus", m.systemOpDuplicate],
  selectAll: ["ListChecks", m.systemOpSelect],
  nodeMenu: ["Ellipsis", m.systemOpMenu],
  copy: ["Copy", m.systemOpClip],
  cut: ["Scissors", m.systemOpClip],
  paste: ["Clipboard", m.systemOpClip],
};
const utilityDetail: Record<Utility, [string, string]> = {
  favorites: ["Star", m.systemOpFavorite],
  savedViews: ["Bookmark", m.systemOpViews],
  translation: ["Languages", m.systemOpTranslation],
  results: ["ChartNoAxesColumn", m.systemOpResults],
};
export const settings: [SettingKey, string, string, string][] = [
  ["theme", m.interfaceTheme, m.systemDescriptionTheme, "Palette"],
  ["locale", m.languageSettings, m.systemDescriptionLocale, "Languages"],
  ["motion", m.interfaceAnimations, m.systemDescriptionMotion, "Sparkles"],
  ["library", m.groupTreesBy, m.systemDescriptionGrouping, "ListTree"],
];
const systemCapabilityMessageKeys = {
  hide: "systemCapabilityHide",
  shortcut: "systemCapabilityShortcut",
  move: "systemCapabilityMove",
  edit: "systemCapabilityEdit",
  file: "systemCapabilityFile",
} as const;

export function createSystemTreeBuilder(
  kind: SystemTreeKind,
  t: Translate,
  config: ManagementConfig,
  currentValues: Partial<Record<SettingKey, string>> = {},
  canReadSource = false,
  layoutSize: ToolbarSize = "desktop",
  displayLanguage?: string,
) {
  const nodes: Node[] = [];
  const entries = new Map<string, SystemEntry>();
  const schema = new Map<string, PropertyDefinition>();
  const nextOrder = new Map<string | null, number>();
  const missingSources: { id: string; path: string }[] = [];
  let checkedSources = 0;
  function props(values: [string, string, string][]): Property[] {
    return values
      .filter(([, , value]) => !!value)
      .map(([id, name, value]) => {
        if (!schema.has(id)) {
          const definition: PropertyDefinition = {
            id,
            name: t(name),
            type: "text",
            options: [],
            children: [],
            readOnly: true,
          };
          if (id === "sys-extension") {
            definition.type = "select";
            definition.options = codeExtensions;
          } else if (id === "sys-file-role") {
            definition.type = "select";
            definition.options = Object.keys(fileRoleLabels);
            definition.dataTranslations = Object.entries(fileRoleLabels).map(
              ([source, labels]) => ({
                source,
                values: {
                  ...labels,
                  ...(displayLanguage ? { [displayLanguage]: t(labels.ar) } : {}),
                },
              }),
            );
          }
          schema.set(id, definition);
        }
        return { id, name: t(name), value, children: [] };
      });
  }
  function put(
    id: string,
    parentId: string | null,
    category: boolean,
    name: string,
    description: string,
    glyph: string,
    options: {
      binding?: Binding;
      path?: string;
      shortcut?: string;
      shortcutCommand?: EditableCommand;
      value?: string;
    } = {},
  ) {
    const order = nextOrder.get(parentId) ?? 0;
    nextOrder.set(parentId, order + 1);
    const {
      binding,
      shortcutCommand = binding?.kind === "shortcut" ? binding.id : undefined,
      value = "",
    } = options;
    const shortcut = shortcutCommand
      ? managedShortcutHint(shortcutCommand, config.shortcuts) || t(m.manageShortcutOff)
      : (options.shortcut ?? "");
    const path = options.path && knownSystemCodePath(options.path) ? options.path : undefined;
    if (options.path) {
      checkedSources++;
      if (!path) missingSources.push({ id, path: options.path });
    }
    const codePath = kind === "code" && !category ? path : undefined;
    const entry = { glyph, binding, path, shortcutCommand };
    entries.set(id, entry);
    const capabilityValues =
      kind === "interface" ? interfaceCapabilityValues(id, entry, canReadSource) : null;
    if (capabilityValues && !schema.has(capabilityProperty))
      schema.set(capabilityProperty, {
        id: capabilityProperty,
        name: t(m.systemCapabilities),
        type: "select",
        options: interfaceCapabilities.map(({ id }) => id),
        children: [],
        readOnly: true,
        dataTranslations: interfaceCapabilities.map(({ id, label }) => ({
          source: id,
          values: {
            ...catalog[systemCapabilityMessageKeys[id]],
            ...(displayLanguage ? { [displayLanguage]: t(label) } : {}),
          },
        })),
      });
    const capabilityProps = capabilityValues
      ? [
          {
            id: capabilityProperty,
            name: t(m.systemCapabilities),
            children: [],
            value: interfaceCapabilities
              .filter(({ id }) => capabilityValues[id])
              .map(({ id }) => id)
              .join(","),
          },
        ]
      : [];
    nodes.push({
      id,
      parentId,
      kind: category ? "category" : "item",
      name,
      description,
      order,
      color: category ? baseTypes[0].color : baseTypes[3].color,
      image: path && canReadSource ? systemSourceReference(path) : "",
      props: [
        ...props([
          ["sys-icon", m.icon, glyph],
          ["sys-shortcut", m.systemNodeShortcut, shortcut],
          ["sys-value", m.systemNodeValue, value],
          ["sys-path", m.systemNodePath, options.path || ""],
          [
            "sys-source-state",
            m.systemSourceCheckLabel,
            options.path && !path ? t(m.systemSourceUnavailable) : "",
          ],
          ["sys-extension", m.systemFileExtension, codePath ? codeExtension(codePath) : ""],
          ["sys-file-role", m.systemFileRole, codePath ? codeFileRole(codePath) : ""],
          [
            "sys-visibility",
            m.visibility,
            kind === "interface" && interfaceItemHidden(config, id, layoutSize)
              ? t(m.systemLayoutHiddenControl)
              : "",
          ],
        ]),
        ...capabilityProps,
      ],
    });
    return id;
  }
  const category = (
    id: string,
    parent: string | null,
    label: string,
    desc: string,
    glyph: string,
    path?: string,
  ) => put(id, parent, true, t(label), t(desc), glyph, { path });
  const item = (
    id: string,
    parent: string,
    label: string,
    desc: string,
    glyph: string,
    path: string,
    shortcut?: string,
  ) => put(id, parent, false, t(label), t(desc), glyph, { path, shortcut });
  function addCatalog(parent: string, node: CatalogNode) {
    put(node.id, parent, !!node.children?.length, t(node.label), t(node.description), node.glyph, {
      path: node.path,
    });
    node.children?.forEach((child) => addCatalog(node.id, child));
  }
  function operation(parent: string, id: CommandId, prefix = "op") {
    const [glyph, description] = commandDetails[id];
    const editable = id !== "copy" && id !== "cut" && id !== "paste";
    const hint = treeShortcuts[id].hint;
    const path =
      prefix === "toolbar"
        ? ui.command[id as keyof typeof ui.command]
        : !editable
          ? logic.clipboard
          : id === "undo" || id === "redo"
            ? logic.history
            : id === "search"
              ? logic.presentation
              : id === "save"
                ? logic.save
                : logic.commands;
    return put(prefix + "-" + id, parent, false, t(commandNames[id]), t(description), glyph, {
      path,
      shortcut: hint,
      binding: editable ? { kind: "shortcut", id } : undefined,
    });
  }
  function setting(parent: string, row: (typeof settings)[number], prefix = "setting") {
    const [id, title, desc, glyph] = row;
    const path =
      prefix === "setting"
        ? "src/features/preferences/preferences.tsx"
        : { theme: ui.theme, locale: ui.language, library: ui.grouping, motion: ui.motion }[id];
    put(prefix + "-" + id, parent, false, t(title), t(desc), glyph, {
      path,
      binding: { kind: "setting", id },
      value: currentValues[id],
    });
  }
  function utilities(parent: string, placement: "primary" | "secondary") {
    for (const id of placedUtilities(config, layoutSize, placement)) {
      const [glyph, desc] = utilityDetail[id];
      put("utility-" + id, parent, false, t(utilityNames[id]), t(desc), glyph, {
        path: ui.utilities[id],
        binding: { kind: "utility", id },
        shortcutCommand: id,
      });
    }
  }
  return {
    category,
    item,
    put,
    addCatalog,
    operation,
    setting,
    utilities,
    finish: () => ({
      nodes,
      entries,
      propertyDefinitions: [...schema.values()],
      sourceReview: { checked: checkedSources, missing: missingSources },
    }),
  };
}

export type SystemTreeBuilder = ReturnType<typeof createSystemTreeBuilder>;
