import { messages as m } from "../../shared/i18n/translations";
import type { DesktopGroup, Utility, EditableCommand, HeaderControl, ViewTab } from "../../shared/preferences/management-config";

export const managementTabs = {
  interface: m.manageInterface,
  operations: m.manageOperations,
  settings: m.manageSettings,
  code: m.manageCode,
} as const;
export type ManagementTab = keyof typeof managementTabs;
export const groupNames: Record<DesktopGroup, string> = {
  views: m.manageViews,
  selection: m.manageSelection,
  utilities: m.manageViewTools,
  search: m.searchNodes,
  edit: m.manageEdit,
};
export const utilityNames: Record<Utility, string> = {
  favorites: m.manageFavorites,
  savedViews: m.savedViews,
  translation: m.dataTranslationReview,
  results: m.manageResults,
};
export const commandNames: Record<EditableCommand | "copy" | "cut" | "paste", string> = {
  add: m.addNode,
  save: m.saveChanges,
  undo: m.undo,
  redo: m.redo,
  search: m.searchNodes,
  duplicate: m.manageDuplicate,
  ...utilityNames,
  viewTree: m.tree,
  viewGrid: m.grid,
  viewTable: m.table,
  viewSlides: m.slides,
  selectAll: m.selectAll,
  nodeMenu: m.manageOperationMenu,
  copy: m.manageCopyNode,
  cut: m.manageCutNode,
  paste: m.managePasteNode,
};

export const headerControlNames: Record<HeaderControl, string> = {
  language: m.languageSettings,
  theme: m.interfaceTheme,
  help: m.generalInformation,
  promo: m.aboutVideos,
  home: m.home,
};
export const viewTabNames: Record<ViewTab, string> = {
  tree: m.tree,
  grid: m.grid,
  table: m.table,
  slides: m.slides,
};
