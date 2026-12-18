import { catalog } from "../../shared/i18n/translations";

const text = {
  restricted: catalog.collabErrorRestricted,
  targetUnavailable: catalog.collabErrorTargetUnavailable,
  stale: catalog.collabErrorStale,
  revoked: catalog.collabErrorRevoked,
  invalid: catalog.collabErrorInvalid,
  invalidAttachment: catalog.collabErrorInvalidAttachment,
  missing: catalog.collabErrorMissing,
  large: catalog.collabErrorLarge,
} as const;
export type CollaborationMessage = keyof typeof text;
export function collaborationText(req: Request, key: CollaborationMessage): string {
  const language =
    new URL(req.url).searchParams.get("lang") || req.headers.get("Accept-Language") || "ar";
  const code = language.toLowerCase().split(/[-,;]/, 1)[0];
  return text[key][code === "ar" || code === "de" ? code : "en"];
}
