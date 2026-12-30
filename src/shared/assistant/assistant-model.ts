import { messages } from "../i18n/translations";
import { translateText } from "../i18n/i18n";
import { isLanguage } from "../i18n/locales";
import { dataColors } from "../theme/colors";
import type { Node } from "../../domain/trees/model";
import { descendants, validateNodes, children } from "../../domain/trees/model";
export type Operation = {
  action: "add" | "update" | "delete" | "move";
  id?: string;
  parentId?: string | null;
  kind?: "category" | "item";
  name?: string;
  description?: string;
  color?: string;
};
export type Plan = { summary: string; operations: Operation[]; management?: import("./management-plan").ManagementAction; structureActions?:import("../../domain/trees/assistant-structure").StructureAction[] } & import("./property-plan").PropertyPlan;
export function applyPlan(nodes: Node[], operations: Operation[]): Node[] {
  if (!Array.isArray(operations) || operations.length > 100) throw Error(messages.invalidPlan);
  let result = structuredClone(nodes);
  for (const op of operations) {
    if (!["add", "update", "delete", "move"].includes(op.action))
      throw Error(messages.operationNotAllowed);
    if (op.action === "add") {
      // AI proposals carry server-allocated stable IDs so subsequent operations
      // can reference a previously added parent. Local commands omit the ID.
      const id=op.id ?? crypto.randomUUID();
      if (typeof id !== "string" || !id || id.length>100 || result.some(n=>n.id===id))
        throw Error(messages.invalidPlan);
      result.push({
        id,
        parentId: op.parentId || null,
        kind: op.kind || "item",
        name: op.name || "",
        description: op.description || "",
        color: op.color || dataColors.node,
        image: "",
        props: [],
        order: children(result, op.parentId || null).length,
      });
    } else {
      const node = result.find((n) => n.id === op.id);
      if (!node) throw Error(messages.requestedNodeNotFound);
      if (op.action === "delete") {
        const ids = descendants(result, node.id);
        if(result.some(n=>!ids.has(n.id)&&n.shortcutTo&&ids.has(n.shortcutTo)))throw Error(messages.assistantManagementDependency);
        result = result.filter((n) => !ids.has(n.id));
      } else if (op.action === "move") {
        if (op.parentId && descendants(result, node.id).has(op.parentId))
          throw Error(messages.cannotMoveIntoOwnBranch);
        result = result.map((n) =>
          n.id === node.id
            ? {
                ...n,
                parentId: op.parentId || null,
                order: children(result, op.parentId || null).length,
              }
            : n,
        );
      } else
        result = result.map((n) =>
          n.id === node.id
            ? {
                ...n,
                ...(op.name !== undefined ? { name: op.name } : {}),
                ...(op.description !== undefined ? { description: op.description } : {}),
                ...(op.color !== undefined ? { color: op.color } : {}),
              }
            : n,
        );
    }
    result = validateNodes(result);
  }
  return result;
}
function named(nodes: Node[], text: string) {
  const value = text
    .trim()
    .replace(/^[«"“„‘']|[»"”’“']$/g, "")
    .trim();
  const candidates = nodes.filter((n) => n.id === value || n.name === value);
  if (candidates.length !== 1)
    throw Error(
      candidates.length
        ? messages.moreThanOneObjectHasThisName
        : messages.theRequestedNodeWasNotFound,
    );
  return candidates[0];
}
export function localPlan(
  message: string,
  nodes: Node[],
  scope: string | null,
  language = "ar",
): Plan {
  const lang = isLanguage(language) ? language : "ar";
  const labels = Object.fromEntries(
    Object.entries({
      add: messages.assistantAdd,
      remove: messages.deleteBranch,
      move: messages.moveBranch,
      edit: messages.assistantEdit,
    }).map(([key, text]) => [key, translateText(text, lang)]),
  );

  const m = message.trim();
  const quoted = [...m.matchAll(/[«"“„‘']([^»"”’“']+)[»"”’“']/g)].map((x) => x[1]);
  if (/^(أضف|اضف|أنشئ|انشئ|add|create|erstelle|füge)/i.test(m)) {
    const kind: Node["kind"] = /(صنف|مجلد|category|folder|kategorie|ordner)/i.test(m)
      ? "category"
      : "item";
    const after = m
      .replace(/^(أضف|اضف|أنشئ|انشئ|add|create|erstelle|füge)\s*/i, "")
      .replace(
        /^(صنف|مجلد|عنصر|عقدة|category|folder|item|node|kategorie|ordner|element|knoten)\s*/i,
        "",
      );
    const split = after.split(/\s+(?:تحت|ضمن|under|inside|unter|in)\s+/i);
    const name = quoted[0] || split[0].replace(/[«»"“”„‘’']/g, "").trim();
    const parent = quoted[1]
      ? named(nodes, quoted[1]).id
      : split[1]
        ? named(nodes, split[1]).id
        : scope;
    return {
      summary: labels.add + " " + name,
      operations: [{ action: "add", name, kind, parentId: parent }],
    };
  }
  if (/^(احذف|حذف|delete|remove|lösche|entferne)/i.test(m)) {
    const text = quoted[0] || m.replace(/^\S+\s*/, "");
    const n = named(nodes, text);
    return { summary: labels.remove + " " + n.name, operations: [{ action: "delete", id: n.id }] };
  }
  if (/^(انقل|نقل|move|verschiebe)/i.test(m)) {
    if (quoted.length === 1 && /(الجذر|root|wurzel)/i.test(m))
      return {
        summary: labels.move,
        operations: [{ action: "move", id: named(nodes, quoted[0]).id, parentId: null }],
      };
    if (quoted.length < 2) throw Error(messages.quoteNodeAndParent);
    return {
      summary: labels.move,
      operations: [
        { action: "move", id: named(nodes, quoted[0]).id, parentId: named(nodes, quoted[1]).id },
      ],
    };
  }
  if (/^(عدّل|عدل|غيّر|غير|rename|update|change|benenne|ändere)/i.test(m)) {
    if (quoted.length < 2) throw Error(messages.quoteOldAndNewNames);
    const n = named(nodes, quoted[0]);
    const field = /(وصف|description|beschreibung)/i.test(m)
      ? "description"
      : /(لون|color|farbe)/i.test(m)
        ? "color"
        : "name";
    return {
      summary: labels.edit + " " + n.name,
      operations: [{ action: "update", id: n.id, [field]: quoted[1] }],
    };
  }
  throw Error(messages.commandExamples);
}
