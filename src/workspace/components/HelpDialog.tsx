"use client";
import { messages } from "../../shared/i18n/translations";
import { useWorkspaceShellState } from "../context";

export default function HelpDialog() {
  const { modal, $tr } = useWorkspaceShellState();
  return modal === "help" && (
    <div className="help">
      <p>{$tr(messages.aghsanIsASpaceForOrganizingIdeas)}</p>
      <h3>{$tr(messages.startWithTheLibrary)}</h3>
      <p>{$tr(messages.createATaskContentPropertiesOrKnowledge)}</p>
      <h3>{$tr(messages.nodesAndLevels)}</h3>
      <p>{$tr(messages.categoriesContainCategoriesAndItemsItemsCan)}</p>
      <h3>{$tr(messages.fourWaysToViewATree)}</h3>
      <p>{$tr(messages.theOutlineShowsHierarchyAndExpandableBranches)}</p>
      <h3>{$tr(messages.searchFilteringAndSelection)}</h3>
      <p>{$tr(messages.searchAllContentOrASpecificField)}</p>
      <h3>{$tr(messages.editingAndMoving)}</h3>
      <p>{$tr(messages.addAndEditNodesOrCopyCut)}</p>
      <h3>{$tr(messages.savingAndDrafts)}</h3>
      <p>{$tr(messages.editorChangesRemainUnsavedUntilYouChoose)}</p>
      <h3>{$tr(messages.advancedLibraryManagement)}</h3>
      <p>{$tr(messages.advancedManagementOpensATreePrivateTo)}</p>
      <h3>{$tr(messages.privacyAndSharing)}</h3>
      <p>{$tr(messages.newTreesArePrivateToYourAccount)}</p>
      <h3>{$tr(messages.filesAssistantAndPreferences)}</h3>
      <p>{$tr(messages.importTextDocumentsSpreadsheetsPdfsAndImages)}</p>
    </div>
  );
}
