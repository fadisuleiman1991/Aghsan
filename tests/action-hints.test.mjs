import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { themePalettes } from "../src/shared/theme/colors.ts";

const read = file => readFileSync(new URL("../" + file, import.meta.url), "utf8");
const styles = read("src/shared/styles/primitives.css");

test("action hints use an opt-in shared style with compact margins and no effect on alerts", () => {
  const block = styles.match(/\.action-hint,\s*\.dialog-body \.action-hint\s*\{([^}]+)\}/)?.[1];
  assert.ok(block);
  assert.match(block, /font-size: 0\.8125rem/);
  assert.match(block, /margin-block: 0\.125rem/);
  assert.match(block, /overflow-wrap: anywhere/);
  assert.match(styles, /:has\(\+ \.action-hint\)\s*\{\s*margin-block-end: 0/);
  for (const [file, message] of [
    ["preferences/components/InterfaceProfileSettings.tsx","interfaceModeHint"],
    ["tree-editor/components/node-actions/NodeDialog.tsx","definePropertiesInTreeSettingsEnterOnly"],
    ["collaboration/components/TreePermissionsDialog.tsx","collaborationPublic"],
    ["accounts/components/AccountProfile.tsx","visibilityHelp"],
  ]) {
    const source = read("src/features/" + file);
    assert.ok(new RegExp('className="action-hint"[^<]*' + message).test(source), file);
    assert.doesNotMatch(source, /<[^>]*action-hint[^>]*role="alert"/);
  }
  assert.match(read("src/features/import/components/ImportPreviewDialog.tsx"), /className="import-warning"/);
});

const rgb = hex => hex.match(/[\da-f]{2}/gi).map(value => parseInt(value,16)/255);
const luminance = ([r,g,b]) => {
  const linear = v => v <= 0.04045 ? v/12.92 : ((v+0.055)/1.055)**2.4;
  return 0.2126*linear(r)+0.7152*linear(g)+0.0722*linear(b);
};
const contrast = (a,b) => (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);

test("action hints meet normal-text contrast on the standard modal and raised surfaces", () => {
  const mutedWeight = Number(styles.match(/color-mix\(in srgb, var\(--muted\) (\d+)%, var\(--text\)\)/)?.[1])/100;
  assert.ok(mutedWeight >= 0.7 && mutedWeight < 1);
  for (const [theme, palette] of Object.entries(themePalettes)) {
    const text = rgb(palette.text);
    const hint = luminance(rgb(palette.muted).map((value,i) => mutedWeight*value+(1-mutedWeight)*text[i]));
    for (const surface of ["panel","raised"]) {
      assert.ok(contrast(hint,luminance(rgb(palette[surface]))) >= 4.5, theme + " / " + surface);
    }
  }
});
