import { catalog, messages } from "../../shared/i18n/translations";
import { languagePackLimits, validateLanguagePack } from "../../shared/i18n/language-packs";
import type { LanguagePack } from "../../shared/i18n/language-packs";

export function languagePackTemplate(): LanguagePack {
  return {
    code: "fr",
    name: "Français",
    direction: "ltr",
    messages: Object.fromEntries(Object.entries(catalog).map(([id, value]) => [id, value.en])),
    data: {},
  };
}

export async function readLanguagePackFile(file: Blob): Promise<LanguagePack> {
  if (file.size > languagePackLimits.bytes) throw Error(messages.languagePackFileLarge);
  let candidate: unknown;
  try {
    candidate = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
  } catch {
    throw Error(messages.languagePackFileInvalid);
  }
  const pack = validateLanguagePack(candidate);
  if (!pack) throw Error(messages.languagePackInvalid);
  return pack;
}
