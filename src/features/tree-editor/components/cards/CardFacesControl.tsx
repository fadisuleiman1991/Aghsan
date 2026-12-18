"use client";
import { PanelsTopLeft } from "lucide-react";
import { messages } from "../../../../shared/i18n/translations";
import { useWorkspace } from "../../../../workspace/context";

export default function CardFacesControl() {
  const { $tr, tree, busy, openCardFaces } = useWorkspace();
  if (!tree || !openCardFaces) return null;
  const label = $tr(messages.slideAndGridCardFaces);
  return (
    <button
      type="button"
      className="icon-button"
      data-card-faces-control=""
      disabled={busy}
      aria-haspopup="dialog"
      aria-label={label}
      title={label}
      onClick={openCardFaces}
    >
      <PanelsTopLeft size={17} aria-hidden="true" />
    </button>
  );
}
