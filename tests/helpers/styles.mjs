import { compile } from "sass";

export function workspaceCss() {
  return compile("src/shared/styles/globals.scss", { charset: false }).css;
}
