"use client";
import { useContext } from "react";
import { WorkspaceContext } from "../../../../workspace/context";
import ExpressionInput from "../../../../shared/ui/ExpressionInput";
import { messages } from "../../../../shared/i18n/translations";
import { definitionColumns, type PropertyDefinition } from "../../../../domain/properties/tree-properties";
import { usePreferences } from "../../../preferences/preferences";
import { groupedPropertyFields } from "../../property-field-tree";

const standardReferences = {
  name: messages.name,
  description: messages.description,
  color: messages.color,
  image: messages.image,
  kind: messages.representation,
};

/** Edit a computed property default using exactly the schema expression grammar.
 * Excluding the property itself still preserves structural ancestors of any
 * other referencable children; the validator remains the cycle authority. */
export default function PropertyDefaultExpressionInput({ definitionId, definitionType, definitions, value, onChange }: {
  definitionId: string;
  definitionType: PropertyDefinition["type"];
  definitions: PropertyDefinition[];
  value: string;
  onChange: (expression: string) => void;
}) {
  const { t, activeLanguage } = usePreferences();
  const treeId=useContext(WorkspaceContext)?.tree?.id;
  const references = [
    ...(definitionType === "number" ? [] : Object.entries(standardReferences).map(([key, token]) => ({ key, label: t(token) }))),
    ...definitionColumns(definitions, "", activeLanguage).filter((c) => c.definition.id !== definitionId && (definitionType !== "number" || c.definition.type === "number")),
  ];
  return <ExpressionInput savedUse={{treeId,mode:"property",keys:definitionColumns(definitions).filter(c=>c.definition.id!==definitionId&&c.definition.type==="number").map(c=>c.key)}} label={t(definitionType==="number"?messages.defaultValueFormula:messages.defaultValueExpression)} required
    value={value} onChange={onChange} maxLength={2000} references={references}
    referenceGroups={groupedPropertyFields(references, definitions, t, false, activeLanguage)} />;
}
