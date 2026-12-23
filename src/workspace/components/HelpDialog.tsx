"use client";
import { Download } from "lucide-react";
import { useState, type MouseEvent } from "react";
import { download } from "../../infrastructure/browser/download";
import { defaultLanguage, isLanguage } from "../../shared/i18n/locales";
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
  const { modal, language, $tr } = useWorkspace();
  const [guideBusy, setGuideBusy] = useState(false);
  const [guideError, setGuideError] = useState(false);
  if (modal !== "help") return null;
  const guideLanguage = isLanguage(language) ? language : defaultLanguage;
  const guide = `Aghsan-User-Guide-${guideLanguage.toUpperCase()}.pdf`;
  const guideHref = `/guides/${guide}`;

  async function downloadInAndroid(event: MouseEvent<HTMLAnchorElement>) {
    const android = window as Window & {
      NativeFiles?: object;
      aghsanDownloadGuide?: (language: string) => boolean;
    };
    if (!android.NativeFiles && !android.aghsanDownloadGuide) return;
    event.preventDefault();
    if (guideBusy) return;

    setGuideError(false);
    if (android.aghsanDownloadGuide) {
      setGuideError(!android.aghsanDownloadGuide(guideLanguage.toUpperCase()));
      return;
    }

    setGuideBusy(true);
    try {
      const response = await fetch(guideHref);
      if (!response.ok) throw new Error("Guide unavailable");
      const pdf = await response.blob();
      if ((await pdf.slice(0, 5).text()) !== "%PDF-") throw new Error("Invalid PDF");
      // Older Android builds handle blob downloads via their file picker.
      download(pdf.slice(0, pdf.size, "application/pdf"), guide);
    } catch {
      setGuideError(true);
    } finally {
      setGuideBusy(false);
    }
  }

  return (
    <div className="help">
      <p className="help-intro">{$tr(messages.aboutAghsanIntro)}</p>
      <a
        className="button primary help-guide-link"
        href={guideHref}
        download={guide}
        onClick={downloadInAndroid}
        aria-busy={guideBusy}
        aria-disabled={guideBusy || undefined}
      >
        <Download size={16} aria-hidden="true" />
        {$tr(messages.downloadUserGuide)}
      </a>
      {guideError && <p className="form-error" role="alert">{$tr(messages.userGuideDownloadFailed)}</p>}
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
