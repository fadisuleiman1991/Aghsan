import { translateText } from "../../shared/i18n/i18n";
import { supportedLanguages } from "../../shared/i18n/locales";
import type { TreeTextTranslation } from "./translated-tree-text";

export type ExampleTranslate = (message: string, ...values: (string | number)[]) => string;

// Templates use authored strings, not auto-translation. Keep the localized
// starting text intact and store the built-in variants through normal tree data.
export function exampleTranslations(translate: ExampleTranslate) {
  const entries = new Map<string, TreeTextTranslation>();
  return {
    text(message: string, ...args: (string | number)[]) {
      const source = translate(message, ...args);
      const values = Object.fromEntries(
        supportedLanguages.map((lang) => [lang, translateText(message, lang, args)]),
      );
      if (Object.values(values).some((value) => value !== source)) {
        entries.set(source.trim(), { source: source.trim(), values });
      }
      return source;
    },
    rows() {
      return [...entries.values()];
    },
  };
}
