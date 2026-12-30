"use client";
import { ChevronDown, ListTree } from "lucide-react";
import {CompactField} from "../../../shared/ui/CompactField";
import ColorField from "../../../shared/ui/ColorField";
import FieldMenu from "../../../shared/ui/FieldMenu";
import { Popover } from "radix-ui";
import KeyboardPopover from "../../../shared/ui/KeyboardPopover";
import { useMemo, useState } from "react";
import { makeTypePropertySource, makePropertyTree, propertyMeta, propertyRowKey, isPropertyGroup } from "../../../domain/properties/property-tree";
import { propertyTypeLabels, type PropertyType } from "../../../domain/properties/property-types";
import { flatten, type Node } from "../../../domain/trees/model";
import { usePreferences } from "../../preferences/preferences";
import { findTranslation } from "../../../domain/trees/manual-data-translations";
import { managedConfigKey, normalizeManagementConfig } from "../../../shared/preferences/management-config";
import { canAccessCodeTree } from "../../../shared/accounts/user";
import { systemTreeSections } from "../../app-management/system-tree-options";
import { originPropertyDetails } from "../../app-management/origin-property-details";
import { dictionary } from "../../../shared/i18n/translations";
import LabelTranslations from "../../../shared/ui/LabelTranslations";
import NameField from "../../../shared/ui/NameField";
import type { LocalizedLibraryName } from "../../../domain/library/localized-library-name";
import { messages } from "../../../shared/i18n/translations";
import { baseTypes, selectableTreeTypes } from "../../../domain/trees/model";
import { api } from "../../../infrastructure/browser/workspace-api";
import { useWorkspace } from "../../../workspace/context";

/** The floating list never participates in the table's row or column sizing. */
function AllowedValuesList({values, label}: {values:string[];label:string}) {
  if (!values.length) return <>—</>;
  return <Popover.Root>
    <Popover.Trigger type="button" className="type-values-trigger" aria-label={label+" ("+values.length+")"}>
      <span>{values.length}</span><ChevronDown size={14} aria-hidden="true"/>
    </Popover.Trigger>
    <KeyboardPopover className="preference-menu type-values-popover" align="end" sideOffset={4} collisionPadding={8}>
      <ul>{values.map((value,i)=><li key={i}><bdi>{value}</bdi></li>)}</ul>
    </KeyboardPopover>
  </Popover.Root>;
}
/** Shared read-only table for one type or one of the origin tree schemas. */
function TypePropertyDetailsTable({rows, depthOffset=0}: {rows: {node:Node;depth:number}[];depthOffset?:number}) {
  const { types, typeName, $tr } = useWorkspace();
  const { activeLanguage } = usePreferences();
  const localized = (node:Node,value:string) => findTranslation(node.dataTranslations,value,activeLanguage)
    || (Object.hasOwn(dictionary,value) ? $tr(value) : value);
  if (!rows.length) return <p className="muted">{$tr(messages.typePropertiesEmpty)}</p>;
  return <table><thead><tr><th>{$tr(messages.name)}</th><th>{$tr(messages.propertyType)}</th><th>{$tr(messages.propertyAllowedValuesShort)}</th></tr></thead>
    <tbody>{rows.map(({node,depth})=>{
      const paddingInlineStart = Math.max(0,depth-depthOffset)*12+6;
      if (isPropertyGroup(node)) return <tr key={node.id}><th colSpan={3} style={{paddingInlineStart}}><bdi>{localized(node,node.name)}</bdi></th></tr>;
      const typeValue=node.props.find(p=>p.id===propertyMeta.type)?.value;
      const options=node.props.find(p=>p.id===propertyMeta.options);
      const label=propertyTypeLabels[typeValue as PropertyType];
      const values=options?.translations?.[activeLanguage as "ar"|"de"|"en"] || options?.value || "";
      const displayValues=propertyRowKey(node)==="metaType" ? types.map(typeName) :
        values ? values.split("\n").filter(Boolean).map(v=>localized(node,v)) : [];
      return <tr key={node.id} data-type-property-key={propertyRowKey(node) ?? node.id}><td style={{paddingInlineStart}}><bdi>{localized(node,node.name)}</bdi></td><td>{label?$tr(label):"—"}</td><td><AllowedValuesList values={displayValues} label={$tr(messages.propertyAllowedValuesShort)+" · "+localized(node,node.name)}/></td></tr>;
    })}</tbody></table>;
}
function OriginTypeProperties() {
  const {$tr,preferences,user}=useWorkspace();
  const {activeLanguage}=usePreferences();
  const config = preferences.values[managedConfigKey];
  const canReadSource = canAccessCodeTree(user);
  const layout = typeof matchMedia==="function" && matchMedia("(max-width: 760px)").matches ? "compact" : "desktop";
  const sections=useMemo(()=>originPropertyDetails($tr,normalizeManagementConfig(config),canReadSource,layout,activeLanguage),
    [$tr,config,canReadSource,layout,activeLanguage]);
  return <div className="origin-type-properties">{systemTreeSections.map(section=><section key={section.id} aria-label={$tr(section.label)}>
    <h4>{$tr(section.label)}</h4>
    {sections.filter(item=>item.section===section.id).map(({id,label,icon:Icon,rows})=><details open key={id} data-origin-type-schema={id}>
      <summary><Icon size={17} aria-hidden="true"/><bdi>{$tr(label)}</bdi></summary>
      <TypePropertyDetailsTable rows={rows}/>
    </details>)}
  </section>)}</div>;
}

/** Read-only type schema uses the same projection as the editable workspace. */
export function TypeDetailsDialog() {
  const { types, typeDetailsId, typeName, $tr } = useWorkspace();
  const type = types.find(t=>t.id===typeDetailsId);
  if (!type) return null;
  const fields = type.id==="stem" ? [] : flatten(makePropertyTree(makeTypePropertySource(type,typeName(type)),type.semantics,false,$tr).nodes)
    .filter(row=>!isPropertyGroup(row.node));
  return <section className="type-details">
    <h3><span style={{color:type.color}}>{type.icon}</span> <bdi>{typeName(type)}</bdi></h3>
    {type.id==="stem" ? <OriginTypeProperties/> : <TypePropertyDetailsTable rows={fields} depthOffset={1}/>}
  </section>;
}
// Symbols are short, already supported by the stored type icon field, and
// render consistently wherever the type appears. No arbitrary text entry.
const typeIconChoices = ["▤","✓","?","✦","◇","⌘","📁","📚","🗂️","📋","🗓️","📝","🧾","🏠","💼","🎓","💡","📦","🛒","🛠️","🧪","💻","🏷️","📍","⚙️","🌿","⭐","🔖","🗺️"] as const;
export default function TypesDialog() {
  const { modal, types, typeName, $tr, run, typeForm, workspace, setTypeForm, setNotice, busy, openTypePropertyTree } =
    useWorkspace();
  const [translations, setTranslations] = useState<LocalizedLibraryName>();
  const variants = translations?.source === typeForm.name.trim() ? translations.variants : undefined;
  if (modal !== "types") return null;
  const content = (
    <>
      <div className="type-list">
        {types.map((t) => (
          <button key={t.id} type="button" className="type-property-row" disabled={busy} onClick={() => openTypePropertyTree(t)} aria-label={typeName(t) + " · " + $tr(messages.treeProperties)}>
            <span style={{ color: t.color }}>{t.icon}</span>
            <strong><bdi>{typeName(t)}</bdi></strong>
            <small>{$tr(baseTypes.find((b) => b.semantics === t.semantics)?.name || "")}</small>
            <ListTree size={17} aria-hidden="true"/>
          </button>
        ))}
      </div>
      <p className="hint">{$tr(messages.typePropertyTemplateHint)}</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(async () => {
            await api("/api/workspace", {
              action: "type",
              ...typeForm,
              nameVariants: variants,
            });
            await workspace();
            setTypeForm({ ...typeForm, name: "" });
            setTranslations(undefined);
            setNotice(messages.typeAdded);
          });
        }}
      >
        <h3>{$tr(messages.newType)}</h3>
        <div className="type-form-fields">
        <NameField label={$tr(messages.name)} maxLength={100}
          value={typeForm.name}
          onChange={(e) => setTypeForm({...typeForm,name:e.target.value})}/>
          <CompactField label={$tr(messages.icon)}>
              <FieldMenu value={typeForm.icon} disabled={busy}
                onValueChange={(icon)=>setTypeForm({...typeForm,icon})}>
                {[...new Set([typeForm.icon,...typeIconChoices])].filter(Boolean).map(icon=><option key={icon} value={icon}>{icon}</option>)}
              </FieldMenu>
          </CompactField>
          <CompactField label={$tr(messages.color)}>
              <ColorField
              value={typeForm.color}
              onValueChange={(fieldValue) => setTypeForm({ ...typeForm, color: fieldValue })}
            />
          </CompactField>
        <CompactField label={$tr(messages.baseBehavior)}>
              <FieldMenu
            value={typeForm.semantics}
            onValueChange={(fieldValue) => setTypeForm({ ...typeForm, semantics: fieldValue })}
          >
            {selectableTreeTypes(baseTypes).map((t) => (
              <option value={t.semantics} key={t.id}>
                <bdi>{$tr(t.name)}</bdi>
              </option>
            ))}
          </FieldMenu>
        </CompactField>
        </div>
        <button className="button primary full" disabled={busy}>
          {$tr(messages.addType)}
        </button>
      </form>
    </>
  );
  return (
    <LabelTranslations
      rows={[{id:"type-name",name:typeForm.name,localizedName:translations}]}
      label={messages.name}
      limit={200}
      disabled={busy}
      onChange={apply=>setTranslations(prior=>apply("type-name",typeForm.name,prior))}
    >
      {content}
    </LabelTranslations>
  );
}
