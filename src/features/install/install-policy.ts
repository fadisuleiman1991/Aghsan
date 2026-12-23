export const installOptOut = "aghsan.install.opt-out";
export const installDismissed = "aghsan.install.dismissed";

export function installLanguage(language = "") {
  return language.trim().split(/[-_,;]/)[0]?.toLowerCase() === "ar" ? "ar" : "latin";
}

export function isAppleMobile(userAgent: string, platform = "", touchPoints = 0) {
  return /iPhone|iPad|iPod/i.test(userAgent) || (platform === "MacIntel" && touchPoints > 1);
}

export function mobileInstallAvailable(userAgent: string, apple: boolean, native: boolean, standalone: boolean) {
  return !native && !standalone && (apple || /Android/i.test(userAgent));
}
