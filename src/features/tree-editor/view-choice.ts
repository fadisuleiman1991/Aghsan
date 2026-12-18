import type { ViewTab } from "../../shared/preferences/management-config";

/** One view command for the desktop menu, workspace tabs and fullscreen tabs. */
export function runViewChoice(
  current: ViewTab,
  choice: ViewTab,
  setView: (choice: ViewTab) => void,
  flipCard: () => void,
) {
  if (choice !== current) setView(choice);
  else if (choice === "grid" || choice === "slides") flipCard();
}
