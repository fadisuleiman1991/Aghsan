import type { Node, Property } from "./model";
import type { PropertyDefinition } from "./tree-properties";
import { definitionColumns } from "./tree-properties";
export type CardField = { key: string; showName: boolean; expression: string };
export type CardFaces = {
  front: CardField[];
  back: CardField[];
  showBackTitle?: boolean;
};
export const defaultCardFaces: CardFaces = {
  showBackTitle: true,
  front: [{ key: "image", showName: false, expression: "" }],
  back: [{ key: "description", showName: false, expression: "" }],
};
export function cardFields(definitions: PropertyDefinition[]) {
  return [
    { key: "name", name: "الاسم" },
    { key: "description", name: "الوصف" },
    { key: "image", name: "الصورة" },
    { key: "color", name: "اللون" },
    { key: "kind", name: "النوع" },
    ...definitionColumns(definitions).map((c) => ({
      key: c.key,
      name: c.label,
    })),
  ];
}
export function cardValue(node: Node, key: string, language: string) {
  if (!key.startsWith("p:")) return String((node as any)[key] ?? "");
  const find = (props: Property[]): Property | undefined => {
    for (const p of props) {
      if (p.id === key.slice(2)) return p;
      const child = find(p.children);
      if (child) return child;
    }
  };
  const p = find(node.props);
  return p?.translations?.[language] || p?.value || "";
}
export function cardExpression(source: string, node: Node, language: string) {
  return source.replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, key: string) =>
    cardValue(node, key, language),
  );
}
