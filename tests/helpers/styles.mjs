import { compile } from "sass";

export function workspaceCss() {
  return compile("app/globals.scss", { charset: false }).css;
}
