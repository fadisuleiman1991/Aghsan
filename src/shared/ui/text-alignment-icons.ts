import { AlignLeft, AlignCenter, AlignRight, AlignJustify } from "lucide-react";

/** Logical inline alignment. Start/end icons mirror in RTL via card-align-button. */
export const horizontalTextAlignmentIcons = {
  start: AlignLeft, center: AlignCenter, end: AlignRight, justify: AlignJustify,
} as const;
