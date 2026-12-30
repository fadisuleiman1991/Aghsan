"use client";
import {
  Children,
  isValidElement,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
  type MouseEventHandler,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { usePreferences } from "../../features/preferences/preferences";
import { getLocale } from "../i18n/locales";
import { messages } from "../i18n/translations";
import { PropertyFieldBranch, PropertyFieldBranches } from "./PropertyFieldBranches";
import { selectablePropertyFields, type PropertyFieldChoice, type PropertyFieldNode } from "../../features/tree-editor/property-field-tree";

export type FieldMenuProps = Pick<
  ComponentPropsWithoutRef<"select">,
  | "children"
  | "value"
  | "defaultValue"
  | "disabled"
  | "className"
  | "id"
  | "title"
  | "name"
  | "required"
  | "aria-label"
  | "aria-controls"
  | "aria-describedby"
> & { onValueChange?: (value: string) => void; onClick?: MouseEventHandler<HTMLButtonElement>;
  propertyGroups?: readonly {id:string;label:string;fields:PropertyFieldNode<PropertyFieldChoice>[]}[];
  optionTree?: readonly PropertyFieldNode<PropertyFieldChoice>[] };
type Option = {
  value: string;
  caption: ReactNode;
  disabled?: boolean;
  lang?: string;
  dir?: string;
  group?:string;
};
function readOptions(children: ReactNode, group?:string): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
        lang?: string;
        dir?: string;
        label?:string;
      }>(child)
    )
      return [];
    if (child.type !== "option") return readOptions(child.props.children,child.type==="optgroup"?child.props.label:group);
    const caption = child.props.children;
    return [
      {
        value: String(child.props.value ?? caption ?? ""),
        caption,
        disabled: child.props.disabled,
        lang: child.props.lang,
        dir: child.props.dir,
        group,
      },
    ];
  });
}

export default function FieldMenu({
  children,
  value,
  defaultValue,
  onValueChange,
  disabled,
  onClick,
  className = "",
  id,
  title,
  name,
  required,
  propertyGroups,
  optionTree,
  "aria-label": label,
  "aria-controls": controls,
  "aria-describedby": describedBy,
}: FieldMenuProps) {
  const { activeLanguage, languagePacks, t } = usePreferences();
  const direction =
    languagePacks.find((pack) => pack.code === activeLanguage)?.direction ??
    getLocale(activeLanguage).direction;
  const options = readOptions(children);
  const optionMap = new Map(options.map(option => [option.value, option]));
  const hierarchicalKeys = new Set([
    ...(propertyGroups?.flatMap(group => selectablePropertyFields(group.fields).map(field=>field.key)) ?? []),
    ...selectablePropertyFields(optionTree ?? []).map(field=>field.key),
  ]);
  const sections: {label?:string;options:Option[]}[]=[];
  for(const item of options.filter(item=>!hierarchicalKeys.has(item.value))){
    const previous=sections.at(-1);
    if(previous&&previous.label===item.group)previous.options.push(item);
    else sections.push({label:item.group,options:[item]});
  }
  const [uncontrolled, setUncontrolled] = useState(String(defaultValue ?? options[0]?.value ?? ""));
  const selected = String(value ?? uncontrolled);
  const selectedOption=options.find(item=>item.value===selected);
  const disclosureLabel = (label:string) => t(messages.expandOrCollapse) + ": " + label;
  // Categories and selectable options share the same label alignment at every
  // depth. The non-selectable category reserves the trailing radio mark's slot without
  // becoming a radio item, so root documents do not look like folder children.
  const renderCategory = (name: string) => (
    <strong className="preference-menu-option property-field-menu-category">
      <span className="preference-menu-check" aria-hidden="true" />
      <span dir="auto">{name}</span>
    </strong>
  );
  const renderItem = (item: Option, caption: ReactNode = item.caption) => (
    <DropdownMenu.RadioItem key={item.value} value={item.value} disabled={item.disabled}
      className="preference-menu-option" title={propertyGroups || optionTree ? String(item.caption ?? "") : undefined}>
      <span className="preference-menu-check"><DropdownMenu.ItemIndicator><Check size={14} /></DropdownMenu.ItemIndicator></span>
      <span lang={item.lang} dir={item.dir ?? "auto"}>{caption}</span>
    </DropdownMenu.RadioItem>
  );
  return (
    <DropdownMenu.Root modal={false} dir={direction}>
      {name && <input type="hidden" name={name} value={selected} disabled={disabled} />}
      <DropdownMenu.Trigger
        id={id}
        type="button"
        className={"field-menu-trigger " + className}
        data-field-menu=""
        title={title}
        aria-label={label}
        aria-describedby={describedBy}
        aria-required={required}
        data-field-controls={controls}
        disabled={disabled}
        onClick={onClick}
      >
        <span lang={selectedOption?.lang} dir={selectedOption?.dir ?? "auto"}>{selectedOption?.caption ?? selected}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        className={"preference-menu field-menu-options"+(propertyGroups||optionTree?" property-field-menu":"")}
        align="start"
        sideOffset={4}
        collisionPadding={8}
        loop
      >
        <DropdownMenu.RadioGroup
          value={selected}
          aria-label={label}
          onValueChange={(next) => {
            setUncontrolled(next);
            onValueChange?.(next);
          }}
        >
          {sections.map((section,index)=>{
            const items=section.options.map(item => renderItem(item));
            return section.label?<DropdownMenu.Group key={index}>
              <DropdownMenu.Label className="property-menu-group-label">{section.label}</DropdownMenu.Label>
              {items}
            </DropdownMenu.Group>:items;
          })}
          {optionTree?.length ? <PropertyFieldBranches fields={optionTree} disclosureLabel={disclosureLabel} menuDisclosure
            renderCategory={node => renderCategory(node.name)} render={(field,name)=>{const item=optionMap.get(field.key);return item?renderItem(item,name):null;}}/> : null}
          {propertyGroups?.filter(group=>group.fields.length).map(group=>(
            <DropdownMenu.Group key={group.id} aria-label={group.label} data-property-menu-group={group.id}>
              <PropertyFieldBranch name={group.label} label={disclosureLabel(group.label)} menuDisclosure row={renderCategory(group.label)}>
                <PropertyFieldBranches fields={group.fields} depth={1} disclosureLabel={disclosureLabel} menuDisclosure
                  renderCategory={node => renderCategory(node.name)} render={(field,name)=>{const item=optionMap.get(field.key);return item?renderItem(item,name):null;}}/>
              </PropertyFieldBranch>
            </DropdownMenu.Group>
          ))}
        </DropdownMenu.RadioGroup>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
