"use client";
import { useContext, type ReactNode } from "react";
import InfoDialogButton from "../../shared/ui/InfoDialogButton";
import { messages } from "../../shared/i18n/translations";
import { dialogHelpTopics, dialogHelpInformation, type DialogHelpTopic } from "../dialog-help-topics";
import { WorkspaceContext } from "../context";
import { usePreferences } from "../../features/preferences/preferences";

function useHelpTranslate() {
  const workspace = useContext(WorkspaceContext);
  const { t } = usePreferences();
  return workspace?.$tr ?? t;
}

/** Unlike general toolbar help this never mounts the full article list,
 * search, feature overview or PDF guide. One dialog gets only its own guide. */
export function DialogHelpContent({ topic }: { topic: DialogHelpTopic }) {
  const $tr = useHelpTranslate();
  return <section className="dialog-context-help" data-dialog-help-topic={topic}>
    {dialogHelpTopics[topic].lines.map(line => <p key={line}>{$tr(line)}</p>)}
    {dialogHelpInformation[topic]?.map(line => <p key={line}>{$tr(line)}</p>)}
    {topic === "languagePacks" && <p>{$tr(messages.languagePackTemplateHelp, "{0}")}</p>}
  </section>;
}

/** One information icon is also the contextual help action. Existing verified
 * information and dialog-specific warnings may be included in the same popup. */
export function ContextHelpButton({ topic, title, label, disabled = false, children }: {
  topic: DialogHelpTopic;
  // Already localized dialog title, e.g. the chosen face of a card.
  title?: string;
  // Existing named information actions preserve their accessible labels.
  label?: string;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const $tr = useHelpTranslate();
  const dialogTitle = label ?? $tr(messages.dialogContextHelpTitle, title ?? $tr(dialogHelpTopics[topic].title));
  return <InfoDialogButton title={dialogTitle} disabled={disabled}>
    <DialogHelpContent topic={topic} />
    {children}
  </InfoDialogButton>;
}
