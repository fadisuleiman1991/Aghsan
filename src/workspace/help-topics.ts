import { foldSearchText } from "../domain/filtering/search-text";
import { messages as m } from "../shared/i18n/translations";

// Keep help usable independently of the current data or the user's permissions.
// Article copy lives in the same translatable catalog as the rest of the UI.
export const helpTopics = {
  start: { title: m.helpStartTitle, lines: [m.helpStartSteps, m.helpStartExample] },
  tree: { title: m.helpTreeTitle, lines: [m.helpTreeSteps, m.helpTreeExample] },
  table: { title: m.helpTableTitle, lines: [m.helpTableSteps, m.helpTableExample] },
  cards: { title: m.helpCardsTitle, lines: [m.helpCardsSteps, m.helpCardsExample] },
  slides: { title: m.helpSlidesTitle, lines: [m.helpSlidesSteps, m.helpSlidesExample] },
  properties: { title: m.helpPropertiesTitle, lines: [m.helpPropertiesSteps, m.helpPropertiesExample] },
  search: { title: m.helpSearchTitle, lines: [m.helpSearchSteps, m.helpSearchExample,m.dialogHelpSmartSearch] },
  expressions: { title: m.helpExpressionsTitle, lines: [m.helpExpressionsSteps, m.helpExpressionsExample] },
  transfer: { title: m.helpTransferTitle, lines: [m.helpTransferSteps, m.helpTransferExample] },
  permissions: { title: m.helpPermissionsTitle, lines: [m.helpPermissionsSteps, m.helpPermissionsExample] },
  settings: { title: m.helpSettingsTitle, lines: [m.helpSettingsSteps, m.helpSettingsExample] },
} as const;
export type HelpTopic = keyof typeof helpTopics;

export function findHelpTopics(query: string, translate: (message: string) => string): HelpTopic[] {
  const terms = foldSearchText(query).trim().split(/\s+/).filter(Boolean);
  const ordered = Object.keys(helpTopics) as HelpTopic[];
  return ordered.filter(id => {
    const topic = helpTopics[id];
    const searchable = foldSearchText([topic.title, ...topic.lines].map(translate).join(" "));
    return terms.every(term => searchable.includes(term));
  });
}
