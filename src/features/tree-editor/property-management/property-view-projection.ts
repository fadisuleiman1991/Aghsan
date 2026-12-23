import {
  propertyRowKey,
  propertyPresentationPreference,
  propertyViewNames,
  propertyViewMeta as m,
  propertyViewIds,
} from "../../../domain/properties/property-tree";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import { messages } from "../../../shared/i18n/translations";
import { type Tree, type Node } from "../../../domain/trees/model";
import {
  cardFacesForView,
  cardFacesPreferenceKey,
  defaultCardFacesForTree,
  linkedCardView,
  studioFace,
  updateCardFacesForView,
  type CardFacesSettings,
  type CardSide,
  type CardView,
} from "../../../domain/trees/card-faces";
import { nodeAuditColumns } from "../../../domain/trees/node-audit-columns";
import { nodeCountColumns } from "../../../domain/trees/node-count-columns";
import { isQuizColumn } from "../../../domain/trees/quiz-columns";
import {
  normalizeColumns,
  columnRegions,
  bulkColumnVisibility,
  bulkColumnPinning,
  moveColumn,
} from "../table-columns";
const flags = (value: boolean) => (value ? "yes" : "no");
const variants = [
  {
    view: "grid",
    side: "front",
    visible: m.gridFront,
    name: m.gridFrontName,
    order: m.gridFrontOrder,
  },
  { view: "grid", side: "back", visible: m.gridBack, name: m.gridBackName, order: m.gridBackOrder },
  {
    view: "slides",
    side: "front",
    visible: m.slidesFront,
    name: m.slidesFrontName,
    order: m.slidesFrontOrder,
  },
  {
    view: "slides",
    side: "back",
    visible: m.slidesBack,
    name: m.slidesBackName,
    order: m.slidesBackOrder,
  },
] as const;
export const propertyFaceVariants = variants;
export const tablePreferenceKey = (id: string) => "tree:" + id + ":columns";
function cardSettings(
  original: Tree,
  values: Record<string, unknown>,
  quiz: boolean,
): CardFacesSettings {
  return (
    (propertyPresentationPreference(values, cardFacesPreferenceKey(original.id)) as CardFacesSettings | undefined) ??
    defaultCardFacesForTree(quiz)
  );
}
function tableSettings(original: Tree, keys: string[], values: Record<string, unknown>) {
  const state = normalizeColumns(propertyPresentationPreference(values, tablePreferenceKey(original.id)), keys, nodeAuditColumns, [
    "temporaryLevel",
    ...nodeCountColumns,
  ]);
  if (!state.quizVisibilityVersion && keys.some(isQuizColumn)) {
    state.hidden = state.hidden.filter((key) => !isQuizColumn(key));
    state.quizVisibilityVersion = 1;
  }
  state.hidden = state.hidden.filter((k) => k !== "name");
  return state;
}
export function addPropertyViewValues(
  projected: Tree,
  original: Tree,
  values: Record<string, unknown>,
  quiz: boolean,
  mobile: boolean,
): Tree {
  const keys = projected.nodes.flatMap((n) => propertyRowKey(n) ?? [])
    .filter((key) => !isMetaTree(original) || !["description","image"].includes(key));
  const state = tableSettings(original, keys, values);
  const regions = columnRegions({ ...state, hidden: [] }, keys, mobile);
  const order = [...regions.pinned, ...regions.free];
  const cards = cardSettings(original, values, quiz);
  const baseline: NonNullable<Tree["propertyViewBaseline"]> = {};
  const nodes = projected.nodes.map((n) => {
    const key = propertyRowKey(n);
    if (!key) return n;
    const fields: Record<string, string> = {
      [m.tableVisible]: flags(keys.includes(key) && !state.hidden.includes(key)),
      [m.tablePinned]: flags(regions.pinned.includes(key)),
      [m.tableOrder]: keys.includes(key) ? String(order.indexOf(key) + 1) : "",
    };
    for (const v of variants) {
      const face = cardFacesForView(cards, v.view);
      const f = face[v.side].find((p) => p.key === key);
      fields[v.visible] = flags(
        key === "name"
          ? face[v.side === "front" ? "showFrontTitle" : "showBackTitle"] !== false
          : !!f && !f.hidden,
      );
      fields[v.name] = flags(!!f?.showName);
      fields[v.order] = f ? String(face[v.side].indexOf(f) + 1) : "";
    }
    baseline[key] = fields;
    return {
      ...n,
      props: [
        ...n.props.filter((p) => !propertyViewIds.has(p.id)),
        ...Object.entries(fields).map(([id, value]) => ({
          id,
          name: propertyViewNames[id],
          value,
          children: [],
        })),
      ],
    };
  });
  return { ...projected, nodes, propertyViewBaseline: baseline };
}
export function propertyViewLocked(
  original: Tree,
  values: Record<string, unknown>,
  quiz: boolean,
  view: CardView,
  side: CardSide,
) {
  const settings = cardSettings(original, values, quiz);
  const source = linkedCardView(settings);
  return (
    !!(source && source !== view) ||
    studioFace(cardFacesForView(settings, view).studio?.[side]).enabled
  );
}
/** Apply only explicitly edited values, preserving absent/hidden fields,
 * linked card layouts, face templates, widths, and responsive pin defaults. */
export function propertyViewChanges(
  projected: Tree,
  original: Tree,
  values: Record<string, unknown>,
  quiz: boolean,
  mobile: boolean,
): Record<string, unknown> {
  const keys = projected.nodes.flatMap((n) => propertyRowKey(n) ?? [])
    .filter((key) => !isMetaTree(original) || !["description","image"].includes(key));
  const baseline = projected.propertyViewBaseline ?? {};
  const changes = projected.nodes.flatMap((n) => {
    const key = propertyRowKey(n);
    if (!key) return [];
    const fields = Object.fromEntries(
      n.props.filter((p) => propertyViewIds.has(p.id)).map((p) => [p.id, p.value]),
    );
    const changed = Object.fromEntries(
      Object.entries(fields).filter(
        ([id, value]) => value !== baseline[key]?.[id] && (baseline[key] || value),
      ),
    );
    return Object.keys(changed).length ? [{ key, changed }] : [];
  });
  const changed = (id: string) => changes.filter((c) => keys.includes(c.key) && Object.hasOwn(c.changed, id));
  let table = tableSettings(original, keys, values),
    tableDirty = false;
  for (const row of changed(m.tableVisible)) {
    if (row.key !== "name") {
      table = bulkColumnVisibility(
        table,
        [row.key],
        ["name"],
        row.changed[m.tableVisible] === "yes",
      );
      tableDirty = true;
    }
  }
  for (const row of changed(m.tablePinned)) {
    table = bulkColumnPinning(table, [row.key], mobile, row.changed[m.tablePinned] === "yes");
    tableDirty = true;
  }
  for (const row of changed(m.tableOrder)) {
    const index = Number(row.changed[m.tableOrder]);
    if (!Number.isInteger(index) || index < 1) continue;
    const regions = columnRegions({ ...table, hidden: [] }, keys, mobile);
    const pinned = regions.pinned.includes(row.key);
    const region = pinned ? regions.pinned : regions.free;
    const offset = pinned ? 0 : regions.pinned.length;
    const target = region[Math.max(0, Math.min(region.length - 1, index - 1 - offset))];
    if (target && target !== row.key) {
      // The order editor includes hidden properties too. Move the column in
      // the complete region, then restore its visibility unchanged.
      const hidden = table.hidden;
      table = { ...moveColumn({ ...table, hidden: [] }, row.key, target, keys, mobile), hidden };
      tableDirty = true;
    }
  }
  let cards = cardSettings(original, values, quiz),
    cardDirty = false;
  for (const v of variants) {
    const list = changes.filter((c) =>
      [v.visible, v.name, v.order].some((id) => Object.hasOwn(c.changed, id)),
    );
    if (!list.length) continue;
    if (propertyViewLocked(original, values, quiz, v.view, v.side))
      throw Error(messages.propertyViewLocked);
    cards = updateCardFacesForView(cards, v.view, (face) => {
      let fields = face[v.side].map((f) => ({ ...f }));
      let updated = { ...face };
      for (const row of list) {
        if (row.key === "name" && Object.hasOwn(row.changed, v.visible)) {
          updated = {
            ...updated,
            [v.side === "front" ? "showFrontTitle" : "showBackTitle"]:
              row.changed[v.visible] === "yes",
          };
          continue;
        }
        let entry = fields.find((f) => f.key === row.key);
        if (Object.hasOwn(row.changed, v.visible)) {
          if (row.changed[v.visible] === "yes") {
            if (entry) entry.hidden = false;
            else {
              entry = { key: row.key, showName: false, expression: "" };
              fields.push(entry);
            }
          } else if (entry) entry.hidden = true;
        }
        if (entry && Object.hasOwn(row.changed, v.name))
          entry.showName = row.changed[v.name] === "yes";
        if (entry && Object.hasOwn(row.changed, v.order)) {
          const index = Number(row.changed[v.order]);
          if (Number.isInteger(index) && index > 0) {
            fields = fields.filter((f) => f !== entry);
            fields.splice(Math.min(index - 1, fields.length), 0, entry);
          }
        }
      }
      return { ...updated, [v.side]: fields };
    });
    cardDirty = true;
  }
  return {
    ...(tableDirty ? { [tablePreferenceKey(original.id)]: table } : {}),
    ...(cardDirty ? { [cardFacesPreferenceKey(original.id)]: cards } : {}),
  };
}

/** One eligibility rule for the dialog and direct table controls. */
export function propertyPresentationFieldDisabled(
  original: Tree, row: Node, values: Record<string, unknown>, quiz: boolean, id: string,
): boolean {
  const key = propertyRowKey(row);
  if (!key) return true;
  if (id === m.tableVisible || id === m.tablePinned || id === m.tableOrder) {
    return (id === m.tableVisible && key === "name") ||
      (isMetaTree(original) && (key === "description" || key === "image"));
  }
  const face = variants.find(v => id === v.visible || id === v.name || id === v.order);
  if (!face) return true;
  return propertyViewLocked(original, values, quiz, face.view, face.side) ||
    (id !== face.visible && (key === "name" || row.props.find(p => p.id === face.visible)?.value !== "yes"));
}

export function updatePropertyPresentationField(row: Node, id: string, value: string): Node {
  if (!propertyViewIds.has(id) || !propertyRowKey(row)) return row;
  return { ...row, props: [
    ...row.props.filter(p => p.id !== id),
    { id, name: propertyViewNames[id], value, children: [] },
  ] };
}
