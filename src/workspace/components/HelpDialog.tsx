"use client";
import { messages } from "../../shared/i18n/translations";
import { useWorkspace } from "../context";

const sections = [
  [
    messages.aboutOrganize,
    [messages.aboutTreeTypes, messages.aboutLibrary, messages.aboutTemplates],
  ],
  [
    messages.aboutViews,
    [
      messages.aboutFourViews,
      messages.aboutViewSync,
      messages.aboutSearchAndFavorites,
      messages.aboutColumnWidths,
    ],
  ],
  [
    messages.aboutProgress,
    [messages.aboutTaskTracking, messages.aboutQuestionTypes, messages.aboutQuizResults],
  ],
  [
    messages.aboutDetails,
    [messages.aboutCustomFields, messages.aboutMedia, messages.aboutCardFaces],
  ],
  [
    messages.aboutSharing,
    [
      messages.aboutImport,
      messages.aboutExport,
      messages.aboutLanguages,
      messages.aboutDataTranslation,
      messages.aboutTranslationReview,
    ],
  ],
] as const;

export default function HelpDialog() {
  const { modal, $tr } = useWorkspace();
  if (modal !== "help") return null;
  return (
    <div className="help">
      <p className="help-intro">{$tr(messages.aboutAghsanIntro)}</p>
      <section>
        <h3>{$tr(messages.aboutKeyboardNavigation)}</h3>
        <ul>
          <li>{$tr(messages.aboutKeyboardGroups)}</li>
          <li>{$tr(messages.aboutKeyboardBranches)}</li>
        </ul>
      </section>
      {sections.map(([heading, items]) => (
        <section key={heading}>
          <h3>{$tr(heading)}</h3>
          <ul>
            {items.map((item) => (
              <li key={item}>{$tr(item)}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
