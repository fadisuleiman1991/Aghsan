import type { AuditActor } from "../../domain/trees/node-audit";
export type DisplayProfile = {
  primaryName: string;
  arabicName: string;
  followLanguage: boolean;
};

export const displayProfileKey = "account:displayProfile";
export const maxDisplayNameLength = 100;
export const emptyDisplayProfile: DisplayProfile = {
  primaryName: "",
  arabicName: "",
  followLanguage: false,
};

export function normalizeDisplayProfile(value: unknown): DisplayProfile | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const { primaryName, arabicName, followLanguage } = value as Partial<DisplayProfile>;
  if (
    typeof primaryName !== "string" ||
    typeof arabicName !== "string" ||
    typeof followLanguage !== "boolean"
  )
    return null;
  const primary = primaryName.trim();
  const arabic = arabicName.trim();
  if (
    !primary ||
    primary.length > maxDisplayNameLength ||
    arabic.length > maxDisplayNameLength ||
    (followLanguage && !arabic)
  )
    return null;
  return { primaryName: primary, arabicName: arabic, followLanguage };
}

export function displayAccountName(
  profile: DisplayProfile | undefined,
  language: string,
  email: string,
) {
  return (
    (profile?.followLanguage && language.split("-")[0].toLowerCase() === "ar"
      ? profile.arabicName || profile.primaryName
      : profile?.primaryName) || email.split("@")[0]
  );
}

export function auditDisplayName(value: unknown, email?: string): AuditActor | undefined {
  const profile = normalizeDisplayProfile(value);
  const primaryName = profile?.primaryName || email?.split("@")[0];
  return primaryName
    ? {
        primaryName,
        ...(profile?.followLanguage && profile.arabicName
          ? { arabicName: profile.arabicName }
          : {}),
      }
    : undefined;
}
