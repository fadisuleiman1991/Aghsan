"use client";
import { EyeOff, ListTree } from "lucide-react";
import SettingsCheckRow from "../../../shared/ui/SettingsCheckRow";
import { messages } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";

/** Shared per-tree setting used from both outline and table formatting. */
export function FilteredHierarchySetting() {
  const { $tr, outlineFormat, setOutlineFormat } = useWorkspace();
  return <SettingsCheckRow data-filtered-hierarchy-setting="" checked={outlineFormat?.filteredHierarchy === true}
    onChange={event => {const filteredHierarchy = event.target.checked; setOutlineFormat(previous => ({...previous, filteredHierarchy}));}}>
    <span className="filtered-parent-setting-label"><EyeOff size={17} aria-hidden="true"/><span>{$tr(messages.filteredHierarchy)}</span></span>
  </SettingsCheckRow>;
}


/** One shared option and one per-tree preference, available from both dialogs. */
export function SortWithinTreeSetting(){
  const { $tr,outlineFormat,setOutlineFormat }=useWorkspace();
  return <SettingsCheckRow data-sort-within-tree-setting="" checked={outlineFormat?.sortWithinTree === true}
    onChange={event=>{const sortWithinTree=event.target.checked;setOutlineFormat(previous=>({...previous,sortWithinTree}));}}>
    <span className="compact-setting-icon"><ListTree size={17} aria-hidden="true"/><span>{$tr(messages.sortWithinTree)}</span></span>
  </SettingsCheckRow>;
}
