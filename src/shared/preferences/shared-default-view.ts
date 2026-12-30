import { parsePortableSettings, type PortableFilterSession } from "./portable-settings";
import { validatePreferenceValue } from "./preference-keys";
import { normalizeLocalizedName } from "../../domain/library/localized-library-name";
import type { LocalizedLibraryName } from "../../domain/library/localized-library-name";
import type { CardFacesSettings } from "../../domain/trees/card-faces";
import { privateRichExpressionsKey, readPrivateRichExpressions, readGeneralRichExpressions, mergeRichExpressionFallback, type RichExpressionDefinition } from "../../domain/trees/rich-expressions";
import type { TableColumns } from "../../features/tree-editor/table-columns";
import type { OutlineFormat, SlideFormat, TaskBoardLayout } from "../../features/tree-editor/hooks/useViewFormatting";
import { messages } from "../i18n/translations";

export type SavedViewFormats = {
  outline: OutlineFormat; slides: SlideFormat; gridColumns: number;
  taskBoardLayout: TaskBoardLayout; cardFaces: CardFacesSettings;
  gridFlipOnClick: boolean; slideFlipOnClick: boolean;
};
export type SavedView = PortableFilterSession & {
  id: string; name: string; localizedName?: LocalizedLibraryName;
  view: "tree" | "grid" | "table" | "slides";
  columns?: TableColumns | null; operationsColumns?: TableColumns | null;
  taskBoardLayout?: TaskBoardLayout; formats?: SavedViewFormats;
};
/** Reserved identity for one protected personal snapshot per tree. A legacy
 * shared default may have a named-view UUID; keep that named view independent. */
export const defaultSavedViewId = "aghsan-default-view";
export function replaceDefaultSavedView(views:readonly SavedView[],view:SavedView):SavedView[] {
  return [{...view,id:defaultSavedViewId,name:messages.sharedDefaultView,localizedName:undefined},
    ...views.filter(item=>item.id!==defaultSavedViewId)];
}
export const sharedDefaultViewKey = (id:string) => "internal:shared-default-view:" + id;

/** Explicitly selected presentation only, never the owner's entire preference store. */
export function parseSharedDefaultView(raw: unknown): SavedView {
  const clean = parsePortableSettings({format:"aghsan-settings-v1",scope:"tree",values:{views:[raw]}}, "tree");
  const view = (clean.values.views as SavedView[])[0];
  if (!view.name.trim() || !view.formats || !Number.isInteger(view.formats.gridColumns))
    throw Error(messages.unableToSavePreferences);
  const f = view.formats;
  const outline = JSON.parse(validatePreferenceValue(f.outline,"tree:shared:outlineFormat"));
  const slides = JSON.parse(validatePreferenceValue(f.slides,"tree:shared:slideFormat"));
  return {
    id:view.id,name:view.name,localizedName:normalizeLocalizedName(view.localizedName,view.name,100),
    view:view.view,search:view.search,searchOptions:view.searchOptions,filters:view.filters,sort:view.sort,
    columns:view.columns??null, operationsColumns:view.operationsColumns??null,
    formats:{outline,slides,gridColumns:f.gridColumns,taskBoardLayout:f.taskBoardLayout,
      cardFaces:f.cardFaces,gridFlipOnClick:f.gridFlipOnClick,slideFlipOnClick:f.slideFlipOnClick},
  };
}

/** Existing personal values take precedence; initializing a new reader is not a reset. */
export function sharedDefaultPreferences(id:string, view:SavedView, current:Record<string,unknown>,treeTypeId?:string) {
  const f = view.formats;
  if (!f) return {};
  const values:Record<string,unknown> = {view:{view:view.view},columns:view.columns??null,
    operationsColumns:view.operationsColumns??null,outlineFormat:f.outline,slideFormat:f.slides,
    gridColumns:f.gridColumns,taskBoardLayout:f.taskBoardLayout,cardFaces:f.cardFaces,
    gridFlipOnClick:f.gridFlipOnClick,slideFlipOnClick:f.slideFlipOnClick};
  const result=Object.fromEntries(Object.entries(values)
    .map(([key,value])=>["tree:"+id+":"+key,value] as const)
    .filter(([key])=>!Object.hasOwn(current,key)));
  const privateKey=privateRichExpressionsKey(id);
  // A share is an explicit portable snapshot, not an instruction to change
  // a reader's general expression library. If they already have a private
  // library but no card layout yet, import only missing compatible fallbacks.
  // Readers with a legacy library keep the card snapshot as their fallback.
  if(Object.hasOwn(result,"tree:"+id+":cardFaces")&&Object.hasOwn(current,privateKey)&&f.cardFaces.expressionLibrary?.length){
    const previous=readPrivateRichExpressions(current,id);
    const merged=mergeRichExpressionFallback(previous,readGeneralRichExpressions(current),f.cardFaces.expressionLibrary as RichExpressionDefinition[],treeTypeId);
    if(merged.length!==previous.length)result[privateKey]=merged;
  }
  return result;
}
