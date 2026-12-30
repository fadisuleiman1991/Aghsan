import type { Language } from "../shared/i18n/locales";

export type PromoFormat = "mobile" | "desktop";
export type PromoVariant = "growth" | "overview";

/** Choose the portrait clip on handheld devices, even when rotated. */
export function promoFormatForDevice(): PromoFormat {
  if (typeof window === "undefined") return "mobile";
  const navigator = window.navigator;
  if (/Android|iPhone|iPad|iPod/i.test(navigator?.userAgent ?? "") ||
      (navigator?.platform === "MacIntel" && navigator.maxTouchPoints > 1)) return "mobile";
  return window.matchMedia?.("(min-width: 900px)")?.matches ? "desktop" : "mobile";
}

export function growthVideoFilename(language: Language, format: PromoFormat): string {
  return `Aghsan-Tree-Growth-${language.toUpperCase()}-${format === "desktop" ? "Desktop" : "Mobile"}.mp4`;
}

/** The overview clips retain their original file names. */
export function promoVideoFilename(language: Language, format: PromoFormat): string {
  return `Aghsan-Promo-${language.toUpperCase()}${format === "desktop" ? "-Desktop" : ""}.mp4`;
}

/** A deterministic, evenly mixed split keeps a signed-in visitor in one cohort
 * on every device. No account IDs or viewing events are sent anywhere. */
export function promoVariantForAccount(accountId: string): PromoVariant {
  let hash = 2166136261;
  for (const char of "promo-ab-v1:" + accountId) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  return (hash >>> 0) < 0x80000000 ? "overview" : "growth";
}

export function randomPromoVariant(random: () => number = Math.random): PromoVariant {
  return random() < 0.5 ? "overview" : "growth";
}

export function otherPromoVariant(variant: PromoVariant): PromoVariant {
  return variant === "overview" ? "growth" : "overview";
}

/** Only an explicit campaign/intent signal overrides the neutral A/B split. */
export function promoVariantForAudience(search: string): PromoVariant | undefined {
  const audience = new URLSearchParams(search).get("audience")?.trim().toLowerCase();
  if (audience === "business" || audience === "company" || audience === "corporate") return "overview";
  if (audience === "personal" || audience === "individual") return "growth";
  return undefined;
}
