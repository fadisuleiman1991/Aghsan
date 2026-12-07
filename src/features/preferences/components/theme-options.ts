import { Moon, Sun, TreePine } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";

export const themeOptions = {
  dark: { label: messages.dark, icon: Moon },
  light: { label: messages.light, icon: Sun },
  forest: { label: messages.forest, icon: TreePine },
} as const;
