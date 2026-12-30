import { messages as m } from "../../shared/i18n/translations";
import { preferenceResetGroups, treePreferenceResetItems, type PreferenceResetItem } from "../../shared/preferences/reset-preferences";
import type { SelectionGroup } from "../../shared/ui/GroupedSelection";
const groups = {
  interface: m.resetGroupInterface, library: m.resetGroupLibrary,
  presentation: m.resetGroupPresentation, saved: m.resetGroupSaved, quiz: m.resetGroupQuiz,
};
const labels: Record<PreferenceResetItem,string> = {
  locale:m.resetItemLocale,interface:m.resetItemInterface,device:m.resetItemDevice,
  library:m.resetItemLibrary,import:m.resetItemImport,export:m.resetItemExport,
  navigation:m.resetItemNavigation,columns:m.resetItemColumns,cardLayout:m.resetItemCards,
  filters:m.resetItemFilters,format:m.resetItemFormat,views:m.resetItemViews,
  expressions:m.resetItemExpressions,favorites:m.manageFavorites,answers:m.resetItemAnswers,exams:m.resetItemExams,
};
export function resetSelectionGroups(t:(message:string)=>string, treeOnly = false): SelectionGroup[] {
  return preferenceResetGroups.flatMap(group => {
    const fields = group.items.filter(item=>!treeOnly || treePreferenceResetItems.includes(item)).map(item=>({key:item,label:t(labels[item])}));
    return fields.length ? [{id:group.id,label:t(groups[group.id]),fields}] : [];
  });
}
