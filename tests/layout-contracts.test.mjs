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
    if (!rule.selector.endsWith("[data-dialog-advanced-toggle]")) return;
    found = rule.nodes.some(d => d.prop === "display" && d.value === "none");
  });
  assert(found, "only the empty dialog-wide advanced switch is hidden; named disclosures stay visible");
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

test("the fullscreen toolbar preserves touch height on one line and scrolls only when necessary", () => {
  const css = postcss.parse(workspaceCss());
  const declarations = (selector) => {
    const found = [];
    css.walkRules(selector, (rule) => {
      if (rule.selector !== selector) return;
      found.push(Object.fromEntries(rule.nodes
        .filter((node) => node.type === "decl")
        .map(({ prop, value }) => [prop, value])));
    });
    return found;
  };
  const toolbar = declarations(".workspace-fullscreen-toolbar");
  assert(toolbar.some((rule) => rule["flex-wrap"] === "nowrap" && rule["overflow-x"] === "auto"));
  assert(!toolbar.some((rule) => rule["flex-wrap"] === "wrap"));
  assert(toolbar.some((rule) => rule["--ui-fullscreen-action-width"]?.includes("env(safe-area-inset-left)")));
  const moreActions = readFileSync("src/features/tree-editor/components/toolbar/FullscreenMoreActions.tsx", "utf8");
  assert.match(moreActions, /<Popover\.Portal[\s\S]*?closest<HTMLElement>\("\[data-workspace-fullscreen\]"\)/,
    "the popover mounts outside the horizontally scrolling toolbar");
  const actionMenu = declarations(".fullscreen-more-actions");
  assert(actionMenu.some(rule => rule.display === "flex" && rule["flex-direction"] === "column" && rule["align-items"] === "stretch"), "each fullscreen menu action occupies its own row");
  assert(actionMenu.some(rule => rule["max-block-size"]?.includes("--radix-popover-content-available-height") && rule.overflow === "auto"), "the list remains vertically scrollable when the available viewport is short");
  assert(declarations(".fullscreen-more-actions > *").some(rule => rule["flex-shrink"] === "0"));
  const controls = declarations(
    ".workspace-fullscreen-toolbar :is(.view-tabs > button, .icon-button):where(:not(dialog *))",
  );
  assert(controls.some((rule) => rule["min-block-size"] === "44px"));
  assert(toolbar.some((rule) => rule["padding-inline"] === "var(--ui-space-28) var(--ui-space-4)"));
  const compact = toolbar.find((rule) => rule["--ui-fullscreen-action-gap"] === "0px");
  assert.equal(compact["padding-inline"], "var(--ui-space-24) var(--ui-space-4)");
  assert.match(compact["--ui-fullscreen-action-width"], /30px/);
  assert(9 * 30 + 17 + 24 + 4 <= 320, "reclaimed gaps leave a 24 px leading inset at 320 px");
  css.walkRules((rule) => {
    if (!rule.selector.includes("data-desktop-workspace") || !rule.selector.includes(".workspace-fullscreen-toolbar")) return;
    assert(!rule.nodes.some((node) => node.type === "decl" && /^padding(?:$|-inline|-left|-right)/.test(node.prop)),
      "desktop centering must not override the toolbar's own edge spacing");
  });
  const fullscreenTree = readFileSync("src/features/tree-editor/components/TreeFullscreen.tsx", "utf8");
  assert(fullscreenTree.indexOf('className="icon-button property-tree-back"') < fullscreenTree.indexOf('className="workspace-fullscreen-context"'), "property return stays at the leading edge even on a narrow phone");
  const back = declarations(".workspace-fullscreen-toolbar > .property-tree-back");
  assert(back.some(rule => rule.position === "sticky" && rule["inset-inline-start"] === "0"));
  const canvasActions = readFileSync("src/features/tree-editor/components/toolbar/CanvasActions.tsx", "utf8");
  assert.doesNotMatch(canvasActions, /fullscreen-(?:selection|level)-spacer/);
});

test("long column names truncate without moving or hiding the sort controls", () => {
  const css = postcss.parse(workspaceCss());
  const get = (selector) => {
    const declarations = {};
    css.walkRules((rule) => {
      if (rule.selector !== selector) return;
      rule.walkDecls(({prop, value}) => { declarations[prop] = value; });
    });
    return declarations;
  };
  assert.equal(get(".column-header")["grid-template-columns"], "minmax(0, max-content) 24px 30px minmax(0, 1fr) 33px");
  assert.equal(get(".column-header")["column-gap"], "var(--ui-space-3)");
  assert.equal(get(".column-header > .column-filter-join")["grid-column"], "-2");
  assert.equal(get(".column-header .column-sort-trigger")["justify-items"], "center");
  assert.equal(get(".column-header > .column-title")["text-overflow"], "ellipsis");
  assert.equal(get(".column-header > .column-title").overflow, "hidden");
  assert.equal(get(".column-header .column-sort-trigger")["inline-size"], "100%");
  assert.equal(get(".column-sort-rank-space").visibility, "hidden");
  assert.equal(get(".data-table th[data-compact-column]")["min-inline-size"], "48px");
  assert.equal(get(".column-header.column-header-simple").display,"flex");
  const table=readFileSync("src/features/tree-editor/components/table/TableView.tsx","utf8");
  assert.match(table,/const compact = .*columns.simpleHeader.*handleWidth\(k\) < fullColumnHeaderMinWidth/);
  assert.match(table,/column-title-simple[\s\S]*?onClick=\{columnSort.simpleCycle\}/);
});


test("direct entry hides other row controls, not the active disclosure", () => {
  const component = (path) => readFileSync("src/features/tree-editor/components/" + path, "utf8");
  const table = component("table/TableView.tsx");
  const outline = component("outline/TreeOutline.tsx");
  const entry = component("DirectEntry.tsx");
  for (const view of [table, outline]) {
    assert.match(view, /<EntryInactiveControls>\s*\{\(canEdit[\s\S]*?<NodeSelection[\s\S]*?<\/EntryInactiveControls>/);
    for (const block of view.matchAll(/<EntryInactiveControls>([\s\S]*?)<\/EntryInactiveControls>/g))
      assert.doesNotMatch(block[1], /className="disclosure"/);
    assert.match(view, /className="disclosure"/);

  }
  assert.match(entry, /return editor\?\.active \? null : <>\{children\}<\/>/);
  assert.match(table, /showRowActions && <col style=/);
  assert.match(table, /showRowActions && \(\s*<td className="table-pinned table-actions"><NodeActions/);
  const toolbar = component("toolbar/CanvasActions.tsx");
  assert(toolbar.indexOf("<ViewFormatControl") < toolbar.indexOf("<DirectEntryToggle"));
});


test("small cards hide both complete strips and retain their data while studio gesture rows align", () => {
  const css=postcss.parse(workspaceCss());
  let strips, heading, settings;
  css.walkRules(rule=>{
    if(rule.selector.includes(".compact-node-card .card-preview-header") && rule.selector.includes(".compact-node-card .card-action-footer") && rule.parent.name==="container") strips=rule;
    if(rule.selector===".compact-node-card .card-preview-header:has(.card-title)" && rule.parent.name==="container") heading=rule;
    if(rule.selector===".card-studio-gestures label") settings=rule;
  });
  assert.ok(strips.selector.includes(".compact-node-card .card-action-footer"));
  assert.equal(strips.parent.params,"node-card (max-width: 9rem)");
  assert.ok(strips.nodes.some(n=>n.prop==="display"&&n.value==="none"));
  assert.ok(heading.nodes.some(n=>n.prop==="display"&&n.value==="contents"));
  assert.ok(settings.nodes.some(n=>n.prop==="grid-template-columns"&&n.value==="minmax(0, 1fr) minmax(0, 1fr)"));
});

test("small ordinary card faces keep miniature clickable photos and tight content spacing", () => {
  const css = postcss.parse(workspaceCss());
  const compact = new Map();
  css.walkRules(rule => {
    if (rule.parent.name === "container" && rule.parent.params === "node-card (max-width: 9rem)") {
      compact.set(rule.selector, Object.fromEntries(rule.nodes.filter(n => n.type === "decl").map(n => [n.prop,n.value])));
    }
  });
  const scoped = ".compact-node-card :is(.grid-card-scroll, .slide-card-scroll)";
  const title = compact.get(".compact-node-card .card-live-face .card-preview-header .card-title");
  assert.equal(title?.flex, "none", "title must not claim unused card height");
  assert.equal(title?.margin, "0");
  assert.equal(title?.padding, "var(--ui-space-2)", "equal small insets on all four sides");
  assert.equal(compact.get(".compact-node-card .card-title h3")?.["line-height"], "1.15");
  assert.equal(compact.get(scoped)?.padding, "var(--ui-space-2)");
  assert.equal(compact.get(scoped + " .card-body")?.padding, "0");
  const button = compact.get(scoped + " .media-image-preview-trigger:has(> img.node-image)");
  assert.equal(button?.display, "inline-flex");
  const thumbnail = compact.get(scoped + " .media-image-preview-trigger > img.node-image");
  assert.equal(thumbnail?.["inline-size"], "clamp(1.25rem, 18cqi, 1.5rem)");
  assert.equal(thumbnail?.["block-size"], thumbnail?.["inline-size"]);
  assert.equal(thumbnail?.["object-fit"], "contain");
  assert.equal(thumbnail?.margin, "0");
  assert.equal(thumbnail?.padding, "0");
  assert.ok([...compact.keys()].every(selector => !selector.includes("studio-card-surface") && !selector.includes("studio-media-image")));
});

test("full details have distinct outline grid areas, wrap values on narrow cards and remove extra card margins", () => {
  const css = postcss.parse(workspaceCss());
  const declarations = (selector, container) => {
    const result = {};
    css.walkRules(rule => {
      if (rule.selector !== selector || (container ? rule.parent.params !== container : rule.parent.type !== "root")) return;
      rule.walkDecls(declaration => { result[declaration.prop] = declaration.value; });
    });
    return result;
  };
  const scope = ".full-node-property-groups";
  assert.equal(declarations(scope)["container-type"], "inline-size");
  const row = declarations(scope + " .property-outline-row");
  assert.equal(row["grid-template-areas"], '"disclosure kind label"');
  assert.equal(row["grid-template-columns"], "20px 18px minmax(0, 1fr)");
  assert.equal(row.margin, "0");
  assert.equal(row["padding-inline-end"], "0");
  assert.equal(declarations(scope + " summary.property-outline-row::before").content, "none");
  assert.equal(declarations(scope + " .disclosure")["grid-area"], "disclosure");
  assert.equal(declarations(scope + " .kind-icon")["grid-area"], "kind");
  const content = declarations(scope + " .property-outline-content");
  assert.equal(content["grid-area"], "label");
  assert.equal(content.display, "flex");
  assert.equal(content["flex-wrap"], "wrap");
  assert.equal(content["align-items"], "baseline");
  assert.equal(declarations(scope + " .property-outline-content > :is(.node-name, .property-outline-value)").flex, "0 1 auto");
  assert.equal(declarations(scope + " [data-property-outline-value] .property-outline-content > .node-name").color, "var(--property-label-text)");
  assert.match(declarations(scope + " [data-property-outline-value] .property-outline-content > .node-name").flex, /52cqi.*--ui-property-indent/);
  assert.equal(declarations(scope + " .property-outline-content > .property-outline-value").color, "var(--text)");
  assert.equal(declarations(scope + " .property-outline-content > .property-outline-value").flex, "1 1 7rem");
  const stacked = declarations(scope + " [data-property-outline-multiline] .property-outline-content > :is(.node-name, .property-outline-value)");
  assert.equal(stacked.flex, "0 0 100%");
  const options = declarations(scope + " .property-outline-options");
  assert.equal(options.display, "grid");
  assert.equal(options.margin, "0");
  assert.equal(options.padding, "0");
  assert.equal(options["list-style"], "disc outside");
  assert.equal(options["padding-inline-start"], "1.2em", "bullet gutter follows the text direction and wraps with a hanging indent");
  assert.equal(options["text-align"], "start");
  assert.equal(declarations(scope + " .property-outline-value:has(:is(.media-image-preview-trigger, .media-attachment, img, video, audio, iframe))")["flex-basis"], "100%");
  assert.equal(declarations(".app-dialog.full-node-dialog")["--ui-dialog-padding"],"var(--ui-space-6)");
  assert.equal(declarations(".full-node-dialog .node-card > .card-body").padding,"0");
  assert.equal(declarations(".node-card details summary:not(.property-outline-row)::before").content,'"+"');
  assert.equal(declarations(".node-card details summary:not(.property-outline-row) > span")["margin-inline-start"],"auto");
  assert.deepEqual(declarations(".node-card details summary::before"),{},"ordinary card decorations must not contaminate the detail grid");
});

test("table and card view settings share compact row spacing without shrinking controls", () => {
  const css = postcss.parse(workspaceCss());
  const found = new Map();
  css.walkRules(rule => {
    const scope = ".view-format-dialog:is([data-view-format=table], [data-view-format=grid], [data-view-format=slides]) ";
    if (rule.selector.startsWith(scope)) found.set(rule.selector.slice(scope.length), Object.fromEntries(rule.nodes.filter(n => n.type === "decl").map(n => [n.prop,n.value])));
  });
  const group = ":is(.table-settings-panel, .card-faces-editor)";
  assert.equal(found.get(group + " .column-order-region")?.["margin-block"], "var(--ui-space-4)");
  assert.equal(found.get(group + " .column-order-row")?.["padding-block"], "0");
  assert.equal(found.get(group + " .column-visibility-option")?.["padding-block"], "var(--ui-space-2)");
  assert.ok([...found.values()].every(declarations => !("block-size" in declarations) && !("min-block-size" in declarations) && !("min-height" in declarations)));
});

test("home type titles sit below icons with compact short-screen layout", () => {
  const css = postcss.parse(workspaceCss());
  const get = selector => {
    const result = {};
    css.walkRules(rule => {
      if (rule.selector === selector && rule.parent.type === "root") {
        rule.walkDecls(declaration => result[declaration.prop] = declaration.value);
      }
    });
    return result;
  };
  assert.equal(get(".type-showcase > div").display, "grid");
  assert.equal(get(".type-showcase > div")["grid-template-columns"], "minmax(0, 1fr)");
  assert.equal(get(".type-showcase > div")["justify-items"], "start");
  assert.equal(get(".type-showcase")["text-align"], "start");
  assert.equal(get(".type-showcase > div > span")["grid-row"], "1");
  assert.equal(get(".type-showcase strong")["grid-row"], "2");
  assert.equal(get(".type-showcase strong")["grid-column"], "1");
  assert.equal(get(".type-showcase p")["grid-row"], "3");
  assert.equal(get(".type-showcase > div > span").margin, "0");
  assert.equal(get(".welcome-frame").overflow, "auto", "very short screens must not clip content");
  let mobileActions, mobileButton;
  css.walkRules(rule => {
    if (rule.parent.type !== "atrule" || rule.parent.name !== "media" || !rule.parent.params.includes("max-height: 650px")) return;
    if (rule.selector === ".welcome-actions") mobileActions = rule;
    if (rule.selector === ".welcome-actions > .button") mobileButton = rule;
  });
  assert.ok(mobileActions?.nodes.some(n => n.prop === "display" && n.value === "grid"));
  assert.ok(mobileButton?.nodes.some(n => n.prop === "white-space" && n.value === "normal"));
  assert.ok(mobileButton?.nodes.some(n => n.prop === "min-block-size" && n.value === "var(--ui-control-height-touch)"));
  const compact = readFileSync("src/shared/styles/compact.scss", "utf8");
  assert.doesNotMatch(compact, /\.type-showcase[^{}]*\{[^{}]*float:\s*inline-start/);
  assert.doesNotMatch(compact, /\.welcome \.type-showcase\s*\{[^{}]*repeat\(3,/,
    "mobile home keeps its original two-column shape, even on short screens");
});

test("expression reference branches have compact separated insertion buttons", () => {
  const css = postcss.parse(workspaceCss());
  const get = selector => {
    const found = {};
    css.walkRules(rule => {
      if (rule.selector === selector) rule.walkDecls(d => found[d.prop] = d.value);
    });
    return found;
  };
  const button = get(".expression-reference-tree .button.expression-reference");
  assert.equal(button["min-height"], "var(--ui-space-28)");
  assert.equal(button["padding-block"], "var(--ui-space-3)");
  assert.equal(button["white-space"], "normal");
  assert.equal(button["overflow-wrap"], "anywhere");
  assert.equal(button.height, undefined, "multiline labels may grow");
  const branches = get(".expression-reference-tree :is(.property-field-branch, .property-field-descendants:not([hidden]))");
  assert.equal(branches.display, "grid");
  assert.equal(branches.gap, "var(--ui-space-3)");
  assert.equal(get(".property-field-descendants[hidden]").display, "none");
  assert.equal(get(".dialog-body .button")["min-height"], "var(--ui-control-height)", "other dialog controls stay unchanged");
});
