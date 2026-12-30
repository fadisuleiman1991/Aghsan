import { propertyTypeGroups, propertyTypeLabels } from "../../domain/properties/property-types";
/** Use the same ordered, localized groups in all schema menus. */
export function propertyTypeOptions(t:(message:string)=>string) {
 return propertyTypeGroups.map(group=><optgroup key={group.label} label={t(group.label)}>
   {group.types.map(type=><option key={type} value={type}>{t(propertyTypeLabels[type])}</option>)}
 </optgroup>);
}
