// Changes to the published conduct rules require a new explicit acceptance.
export const termsVersion = "2026-12-27";
export const moderationReasons = ["abuse", "harassment", "illegal", "spam", "privacy", "other"] as const;
export type ModerationReason = (typeof moderationReasons)[number];
export const validModerationId = (value:unknown):value is string => typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
