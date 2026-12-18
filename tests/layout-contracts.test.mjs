import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postcss from "postcss";
import { workspaceCss } from "./helpers/styles.mjs";
import { desktopWorkspaceMediaQuery } from "../src/workspace/hooks/useDesktopWorkspace.ts";
import { toolbarLabelsFit } from "../src/workspace/toolbar-label-fit.ts";

test("whole toolbar groups include actual label widths, spacing and padding", () => {
  const widths = [120, 0, 76.5, 95.5];
  assert.equal(toolbarLabelsFit(319, widths, 8, 12), false);
  assert.equal(toolbarLabelsFit(320, widths, 8, 12), true);
  assert.equal(toolbarLabelsFit(320, [190, ...widths.slice(1)], 8, 12), false);
  assert.equal(toolbarLabelsFit(0, [0], 0, 0), false);
});

test("toolbar shell has one rule owner and keeps menus out of a clipping container", () => {
  const owner = "src/workspace/styles/workspace-command-bar.scss";
  for (const filename of [
    "src/shared/styles/compact.scss",
    "src/shared/styles/responsive.css",
    "src/workspace/styles/workspace-header-rows.css",
    "src/workspace/styles/workspace.css",
    "src/workspace/styles/desktop-workspace.scss",
  ]) assert.doesNotMatch(readFileSync(filename, "utf8"), /\.workspace-(?:toolbar|command-bar)\b/, filename);
  const css = postcss.parse(workspaceCss());
  let checked = 0;
  css.walkRules(rule => {
    if (!rule.selector.endsWith(".tree-workspace .workspace-command-bar")) return;
    checked++;
    assert(!rule.nodes.some(d => /^overflow/.test(d.prop)), rule.selector);
  });
  assert.equal(checked, 2);
  assert.match(readFileSync(owner, "utf8"), /data-measuring-labels/);
});

test("dialog has separate title, action group and scroll body", () => {
  const source = readFileSync("src/shared/ui/Dialog.tsx", "utf8");
  assert.match(source, /className\s*=\s*"dialog-header-actions"[\s\S]*className\s*=\s*"dialog-heading-slot"[\s\S]*className\s*=\s*"icon-button dialog-close"[\s\S]*<\/header>\s*<div\s+className\s*=\s*"dialog-body"/);
  const css = postcss.parse(workspaceCss());
  const get = selector => {
    let found;
    css.walkRules(rule => {
      if (!found && rule.selector === selector) found = Object.fromEntries(rule.nodes
        .filter(d => d.type === "decl").map(d => [d.prop, d.value]));
    });
    return found;
  };
  assert.equal(get(".dialog-header").flex, "none");
  assert.equal(get(".dialog-header-actions").flex, "none");
  assert.equal(get(".dialog-header h2")["overflow-wrap"], "anywhere");
  assert.equal(get(".dialog-body").overflow, "auto");
  assert.equal(get(".dialog-body")["min-block-size"], "0");
});

test("the shared dialog does not expose a disclosure when it contains no advanced controls", () => {
  const css = postcss.parse(workspaceCss());
  let found = false;
  css.walkRules(rule => {
    if (!rule.selector.includes(".dialog-body:not(:has(.dialog-advanced-section ")) return;
    if (!rule.selector.endsWith(".dialog-advanced-toggle")) return;
    found = rule.nodes.some(d => d.prop === "display" && d.value === "none");
  });
  assert(found, "empty advanced switch stays out of layout and keyboard navigation");
});

test("the table wrapper leaves both axes to the canvas and pinned cells share its scrollport", () => {
  const css = postcss.parse(workspaceCss());
  const bySelector = selector => {
    const declarations = {};
    css.walkRules(rule => {
      if (rule.selector !== selector) return;
      rule.walkDecls(declaration => { declarations[declaration.prop] = declaration.value; });
    });
    return declarations;
  };
  assert.equal(bySelector(".canvas-scroll").overflow,"auto");
  assert.equal(bySelector(".data-table-wrap").overflow,"visible");
  assert.equal(bySelector(".data-table th").position,"sticky");
  assert.equal(bySelector(".data-table th")["inset-block-start"],"0");
  assert.equal(bySelector(".data-table .table-actions")["inset-inline-start"],"0");
  assert.equal(bySelector("tr[data-touch-drag-row] > td")["touch-action"], undefined);
});

test("card content scrolls vertically without trapping scroll from the surrounding view", () => {
  const css = postcss.parse(workspaceCss());
  const get = selector => {
    const declarations = {};
    css.walkRules(rule => {
      if (rule.selector !== selector) return;
      rule.walkDecls(({prop, value}) => { declarations[prop] = value; });
    });
    return declarations;
  };
  const sharedScroll = get(".ui-scroll-region");
  assert.equal(sharedScroll.overflow, "auto");
  assert.equal(sharedScroll["overscroll-behavior"], "contain");
  const card = get(".card-live-face > :is(.grid-card-scroll, .slide-card-scroll)");
  assert.equal(card.flex, "1 1 0");
  assert.equal(card["min-block-size"], "0");
  assert.equal(card["overflow-x"], "hidden", "horizontal gestures belong to the view");
  assert.equal(card["overscroll-behavior"], "auto", "both axes can chain at the card edge");
  assert.equal(get(".grid-view > .node-card").overflow, "clip", "no second card scroller");
  assert.equal(get(".canvas-scroll").overflow, "auto");
  assert.equal(get(".task-board")["overflow-x"], "auto");
  assert.equal(get('.task-board[data-orientation=rows] .task-board-cards')["overflow-x"], "auto");
});

test("the sidebar and current-item panel keep fixed controls outside their scrollers", () => {
  const css = postcss.parse(workspaceCss());
  const get = selector => {
    const declarations = {};
    css.walkRules(rule => {
      if (rule.selector !== selector || rule.parent.type !== "root") return;
      rule.walkDecls(d => { declarations[d.prop] = d.value; });
    });
    return declarations;
  };
  assert.equal(get(".sidebar").overflow,"hidden");
  assert.equal(get(".library").overflow,"auto");
  assert.equal(get(".compact-library-groups").overflow,"auto");
  assert.equal(get(".sidebar-bottom")["flex-shrink"],"0");
  assert.equal(get(".inspector-title")["flex-shrink"],"0");
  assert.equal(get(".inspector-body").overflow,"auto");
  assert.equal(get(".inspector-body[hidden]").display,"none");
  assert.equal(get(".inspector-toggle > span")["text-overflow"],"ellipsis");
  for (const name of ["layout.css","compact.scss","responsive.css"]) {
    assert.doesNotMatch(readFileSync("src/shared/styles/"+name,"utf8"),/^\s*\.(inspector-(?:body|title)|sidebar(?:-bottom|-backdrop)?\s*\{)/m,name);
  }
});

test("desktop workspace and sidebar use the same width-only boundary", () => {
  assert.equal(desktopWorkspaceMediaQuery, "(min-width: 761px)");
  assert.match(readFileSync("src/workspace/hooks/useMobileSidebar.ts", "utf8"),
    /matchMedia\?\.\(desktopWorkspaceMediaQuery\)/);
  const css = postcss.parse(workspaceCss());
  let checked = false;
  css.walkAtRules("media", rule => {
    if (rule.params !== desktopWorkspaceMediaQuery) return;
    if (rule.nodes.some(item => item.selector === ".sidebar-collapse-toggle")) checked = true;
  });
  assert(checked, "desktop sidebar controls use the same width boundary");
});

test("desktop compact library rules are already expanded in the compiled CSS", () => {
  const css = postcss.parse(workspaceCss());
  const scope = ".app-shell[data-desktop-workspace] .sidebar[data-desktop-compact]";
  const rootDecl = (selector, property) =>
    css.nodes
      .find(node => node.type === "rule" && node.selector === selector)
      ?.nodes.find(node => node.type === "decl" && node.prop === property)?.value;
  assert.equal(rootDecl(scope, "overflow"), "visible");
  assert.equal(rootDecl(scope + " .sidebar-top", "padding-block-start"), "calc(var(--ui-space-40) + var(--ui-space-12))");
  assert.equal(rootDecl(scope + " .main-library-label", "display"), "flex");
});

test("the guided tour can scroll instead of collapsing the practice editor on short screens", () => {
  const css = postcss.parse(workspaceCss());
  let checked = false;
  css.walkAtRules("media", rule => {
    if (rule.params !== "(max-width: 760px), (max-height: 540px)") return;
    const find = (selector, property) => rule.nodes
      .find(node => node.type === "rule" && node.selector === selector)?.nodes
      .find(node => node.type === "decl" && node.prop === property)?.value;
    assert.equal(find(".training-workspace", "overflow-y"), "auto");
    assert.equal(find(".training-editor", "flex-shrink"), "0");
    assert.match(find(".training-editor", "min-block-size"), /^[1-9]\d*rem$/);
    assert(parseFloat(find(".training-editor:has(.slides-viewport)", "min-block-size")) >
      parseFloat(find(".training-editor", "min-block-size")), "slides reserve room above their fixed controls");
    assert.match(find(".training-inline-practice", "min-block-size"), /^[1-9]\d*rem$/);
    checked = true;
  });
  assert(checked);
});
