import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import postcss from "postcss";
import { workspaceCss } from "./helpers/styles.mjs";
import { useDesktopWorkspace, desktopWorkspaceMediaQuery } from "../src/workspace/hooks/useDesktopWorkspace.ts";
import { useDesktopViewport, desktopViewportMediaQuery } from "../src/shared/ui/hooks/useDesktopViewport.ts";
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
  assert.equal(get(".help")["font-size"],"1rem");
  const advantages=get(".modal .help-advantages .help-intro");
  assert.equal(advantages["font-size"],"inherit","intro uses the same body font as the feature list");
  assert.equal(advantages["font-weight"],"normal");
  assert.equal(advantages["line-height"],"inherit");

});

test("dense dialogs can opt into desktop-only comfort widths without changing the mobile shell", () => {
  const css = postcss.parse(workspaceCss());
  for(const [size,width] of [["comfortable","36rem"],["spacious","40rem"]]){
    const selector=`.app-dialog[data-dialog-desktop-width=${size}]`;
    const rules=[];css.walkRules(rule=>{if(rule.selector.replaceAll('"','')===selector)rules.push(rule);});
    assert.equal(rules.length,1);
    assert.equal(rules[0].parent.type,"atrule");
    assert.equal(rules[0].parent.params,"(min-width: 761px)");
    assert.equal(rules[0].nodes.find(n=>n.prop==="--ui-dialog-width").value,width);
  }
  const source=readFileSync("src/features/tree-editor/components/table/ColumnSortControl.tsx","utf8");
  assert.match(source,/className="bulk-dialog column-sort-dialog"\s+desktopWidth="comfortable"/);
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
  assert.equal(get(".slides .slide-frame,\n.slides .slide-card-scroll,\n.slides .studio-card-surface:not(.studio-video-surface)")["touch-action"],"pan-y","nested slide scrollport and Studio image leave horizontal movement to the slide gesture");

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
  assert.equal(desktopWorkspaceMediaQuery, desktopViewportMediaQuery);
  assert.equal(useDesktopWorkspace, useDesktopViewport);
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
  const widePortal = declarations("body:has([data-workspace-fullscreen-wide]) > [data-radix-popper-content-wrapper]:not(:has(> .branch-movement-menu))");
  assert(widePortal.some(rule=>parseInt(rule["z-index"],10)>100), "ordinary portaled controls stay above the fullscreen viewport layer");
  const narrowHide = declarations(".tree-workspace[data-workspace-fullscreen] > :is(.tree-heading, .breadcrumb, .workspace-footer),\n.tree-workspace[data-workspace-fullscreen]:not([data-workspace-fullscreen-wide]) > .workspace-toolbar,\n.tree-workspace[data-workspace-fullscreen] .canvas-header");
  assert(narrowHide.some(rule=>rule.display==="none"), "only narrow fullscreen hides the ordinary command bar");
  const actionMenu = declarations(".fullscreen-more-actions");
  assert(actionMenu.some(rule => rule.display === "flex" && rule["flex-direction"] === "column" && rule["align-items"] === "stretch"), "each fullscreen menu action occupies its own row");
  assert(actionMenu.some(rule => rule["max-block-size"]?.includes("--radix-popover-content-available-height") && rule.overflow === "auto"), "the list remains vertically scrollable when the available viewport is short");
  assert(declarations(".fullscreen-more-actions > *").some(rule => rule["flex-shrink"] === "0"));
  const controls = declarations(
    ".workspace-fullscreen-toolbar :is(.view-tabs > button, .icon-button):where(:not(dialog *))",
  );
  assert(controls.some((rule) => rule["min-block-size"] === "44px"));
  assert(toolbar.some((rule) => rule["padding-inline"] === "var(--ui-space-28) var(--ui-space-4)" && rule["padding-block"] === "var(--ui-space-4)"));
  assert(declarations(".app-shell[data-desktop-workspace] .tree-workspace .workspace-command-bar").some(rule=>rule["margin-block"]==="var(--ui-space-4)"), "desktop controls retain a small vertical gap");
  const compact = toolbar.find((rule) => rule["--ui-fullscreen-action-gap"] === "0px");
  assert.equal(compact["padding-inline"], "var(--ui-space-24) var(--ui-space-4)");
  assert.match(compact["--ui-fullscreen-action-width"], /30px/);
  assert(9 * 30 + 17 + 24 + 4 <= 320, "reclaimed gaps leave a 24 px leading inset at 320 px");
  css.walkRules((rule) => {
    if (!rule.selector.includes("data-desktop-workspace") || !rule.selector.includes(".workspace-fullscreen-toolbar")) return;
    assert(!rule.nodes.some((node) => node.type === "decl" && /^padding(?:$|-inline|-left|-right)/.test(node.prop)),
      "desktop centering must not override the toolbar's own edge spacing");
  });
  const desktopFull = ".app-shell[data-desktop-workspace] .tree-workspace[data-workspace-fullscreen]";
  const fullWidth = declarations(desktopFull + " > :is(.workspace-fullscreen-toolbar, .canvas-layout)");
  assert(fullWidth.some(rule=>rule["inline-size"]==="100%"&&rule["max-inline-size"]==="none"&&rule["margin-inline"]==="0"),
    "desktop fullscreen spans the whole viewport, never the former 72rem cap");
  const fullCanvas = declarations(desktopFull + " > .canvas-layout");
  assert(fullCanvas.some(rule=>rule.padding==="0"&&rule["grid-template"]==="minmax(0, 1fr)/minmax(0, 1fr)"||rule.padding==="0"&&rule["grid-template"]==="minmax(0, 1fr) / minmax(0, 1fr)"));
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
  const desktopPin=get(".data-table[data-desktop-header-pins] .column-header:not(.column-header-simple) > .column-pin");
  assert.equal(desktopPin["grid-column"],get(".column-header > .column-filter-join")["grid-column"],"desktop pin occupies the original AND/OR track");
  assert.equal(desktopPin["justify-self"],"end");
  assert.equal(desktopPin["justify-content"],"flex-end");
  assert.equal(get(".column-header-aligned")["grid-template-columns"],"minmax(0, max-content) 24px 30px minmax(0, 1fr) max-content");
  assert.equal(get(".column-header-aligned > .column-header").display,"contents");
  const alignedFilter=get(".column-header-aligned > .column-filter-row > .column-filter-options");
  assert.equal(alignedFilter["grid-column"],desktopPin["grid-column"],"both controls occupy the same natural-width track");
  assert.equal(alignedFilter["grid-row"],"2");
  assert.equal(get(".column-header-aligned > .column-filter-row > .column-filter")["grid-column"].replace(/\s/g,""),"1/-2");
  assert.equal(get(".data-table[data-desktop-header-pins] .column-pin").flex,"0 0 21px");
  assert.equal(get(".column-header")["column-gap"], "var(--ui-space-3)");
  assert.equal(get(".column-header > .column-filter-join")["grid-column"], "-2");
  assert.equal(get(".column-filter > .column-filter-join")["inline-size"],undefined,"no fixed toggle width");
  assert.equal(get(".column-filter-join-label::before").content,'"AND"');
  assert.equal(get(".column-filter-join-label::before").visibility,"hidden");
  assert.equal(get(".column-filter-join-label::before")["grid-area"],get(".column-filter-join-label > span")["grid-area"]);
  assert.equal(get(".data-table[data-fixed-widths] th .column-filter > :is(input, select, .field-menu-trigger, .multi-filter-button)")["flex-basis"],"0","only fixed table headers shrink before wrapping");
  assert.equal(get(".column-header .column-sort-trigger")["justify-items"], "center");
  assert.equal(get(".column-header > .column-title")["text-overflow"], "ellipsis");
  assert.equal(get(".column-header > .column-title").overflow, "hidden");
  assert.equal(get(".column-header .column-sort-trigger")["inline-size"], "100%");
  assert.equal(get(".column-sort-rank-space").visibility, "hidden");
  assert.equal(get(".data-table th[data-compact-column]")["min-inline-size"], "48px");
  assert.equal(get(".data-table th[data-column-key]")["vertical-align"],"top","narrow headers do not vertically center in the tall filter row");
  assert.equal(get(".column-header")["min-block-size"],"28px","full and compact titles share the same first-row height");
  assert.equal(get(".column-header-simple > .column-title-simple")["min-block-size"],"28px");
  assert.equal(get(".column-header.column-header-simple").display,"flex");
  const table=readFileSync("src/features/tree-editor/components/table/TableView.tsx","utf8");
  assert.match(table,/const compact = .*columns.simpleHeader.*handleWidth\(k\) < fullColumnHeaderMinWidth/);
  assert.match(table,/<ColumnSortControl[\s\S]*?\{!desktop && <ColumnFilterJoin column=\{k\} firstVisible=\{columns\.ordered\[0\] === k\} \/>\}[\s\S]*?<div className="column-filter">\s*\{desktop && <ColumnFilterJoin column=\{k\} firstVisible=\{columns\.ordered\[0\] === k\} \/>\}\s*<FilterValueInput/,"only desktop moves the header join before the filter field");
  assert.equal(get(".data-table[data-desktop-header-pins] th .column-header-layout .column-filter")["flex-wrap"],"nowrap");
  const desktopJoin=get(".data-table[data-desktop-header-pins] th .column-header-layout .column-filter > .column-filter-join");
  assert.equal(desktopJoin["inline-size"],"33px");
  assert.equal(desktopJoin["block-size"],"32px");
  assert.match(table,/column-title-simple[\s\S]*?onClick=\{columnSort.simpleCycle\}/);
  assert.match(table,/column-title-simple-sort[\s\S]*?columnSort\.criterion\.dir > 0[\s\S]*?<ArrowUp[\s\S]*?<ArrowDown/);
  assert.equal(get(".column-title-simple-label")["text-overflow"],"ellipsis");
  assert.equal(get(".column-title-simple-sort").flex,"0 0 14px");
});


test("direct entry hides other row controls, not the active disclosure", () => {
  const component = (path) => readFileSync("src/features/tree-editor/components/" + path, "utf8");
  const table = component("table/TableView.tsx");
  const outline = component("outline/TreeOutline.tsx");
  const entry = component("DirectEntry.tsx");
  for (const view of [table, outline]) {
    assert.match(view, view===outline
      ? /<EntryInactiveControls>\s*\{\(!print && \(canEdit[\s\S]*?<NodeSelection[\s\S]*?<\/EntryInactiveControls>/
      : /<EntryInactiveControls>\s*\{\(canEdit[\s\S]*?<NodeSelection[\s\S]*?<\/EntryInactiveControls>/);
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
  const desktopPreviewRules = new Map();
  css.walkAtRules("media", rule=>{
    if(rule.params!=="(min-width: 761px)") return;
    rule.walkRules(r=>desktopPreviewRules.set(r.selector,Object.fromEntries(r.nodes.filter(n=>n.type==="decl").map(n=>[n.prop,n.value]))));
  });
  const imageTrigger=desktopPreviewRules.get(".full-node-dialog .full-node-property-groups .media-image-preview-trigger");
  const detailImage=desktopPreviewRules.get(".full-node-dialog .full-node-property-groups .media-image-preview-trigger > .node-image");
  assert.equal(imageTrigger?.["max-inline-size"],"min(100%, 14rem)");
  assert.equal(imageTrigger?.cursor,"zoom-in");
  assert.equal(detailImage?.["max-block-size"],"min(11rem, 24dvh)");
  assert.equal(detailImage?.["inline-size"],"auto");
  assert.equal(detailImage?.["block-size"],"auto");
  assert.equal(detailImage?.["object-fit"],"contain");

  assert.equal(declarations(".node-card details summary:not(.property-outline-row)::before").content,'"+"');
  assert.equal(declarations(".node-card details summary:not(.property-outline-row) > span")["margin-inline-start"],"auto");
  assert.deepEqual(declarations(".node-card details summary::before"),{},"ordinary card decorations must not contaminate the detail grid");
});

test("table and card view settings share compact row spacing without shrinking controls", () => {
  const css = postcss.parse(workspaceCss());
  const found = new Map();
  css.walkRules(rule => {
    const viewScope = ".view-format-dialog:is([data-view-format=table], [data-view-format=grid], [data-view-format=slides])";
    const sharedScope = ":is(" + viewScope + ", .app-prompt[data-selection-reset], .export-settings) ";
    const scope = rule.selector.startsWith(sharedScope) ? sharedScope : viewScope + " ";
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
  assert.equal(get(".expression-reference-leaves").display,"flex");
  assert.equal(get(".expression-reference-leaves")["flex-wrap"],"wrap");
  assert.equal(branches.gap, "var(--ui-space-3)");
  assert.equal(get(".property-field-descendants[hidden]").display, "none");
  assert.equal(get('.dialog-body .tree-operations-menu [data-focus-group=tree-data] > .compact-field-row')["padding-inline-start"],"calc(var(--ui-space-8) + var(--ui-action-icon) + var(--ui-space-8))");
  const fieldIcon = get(".compact-field-label-icon");
  assert.equal(fieldIcon.position,"absolute");
  assert.equal(fieldIcon["inline-size"],"var(--ui-action-icon)");
  assert.equal(fieldIcon["inset-inline-start"],"calc(0px - var(--ui-action-icon) - var(--ui-space-8))");

  assert.equal(get(".property-field-descendants > .expression-reference-leaves")["padding-inline-start"],"calc(var(--property-field-disclosure-width) + var(--property-field-line-gap))");
  assert.equal(get(".property-field-line > .property-field-disclosure,\n.property-field-line > .property-field-leaf")["inline-size"],"var(--property-field-disclosure-width)");
  assert.equal(get(".dialog-body .button")["min-height"], "var(--ui-control-height)", "other dialog controls stay unchanged");
});

test("grid format count cannot enlarge the shared toolbar icon slot", () => {
  const css = postcss.parse(workspaceCss());
  const gridRules = [];
  css.walkRules(rule => {
    if (rule.selector.includes(".grid-columns-control")) gridRules.push(rule);
  });
  assert.ok(gridRules.some(r=>r.selector===".grid-columns-control > svg"));
  assert.ok(!gridRules.some(r=>r.selector.includes("> span")),"no grid count badge CSS remains");
  for (const rule of gridRules.filter(r => !r.selector.includes(">"))) {
    assert.ok(!rule.nodes.some(n => /^(?:(?:min-|max-)?(?:width|inline-size)|padding(?:-inline)?|gap|flex(?:-basis)?)$/.test(n.prop)), rule.selector);
  }
  const format = readFileSync("src/features/tree-editor/components/toolbar/ViewFormatControl.tsx", "utf8");
  const stages = readFileSync("src/features/tree-editor/components/tasks/TaskStageFormatControl.tsx", "utf8");
  assert.match(format, /<Icon size=\{17\}/);
  assert.match(stages, /<SlidersHorizontal size=\{17\}/);
});

test("card formatting toolbar overrides the shared two-column grid without affecting table visibility",()=>{
 const css=postcss.parse(workspaceCss()),found=new Map();
 css.walkRules(rule=>found.set(rule.selector,Object.fromEntries(rule.nodes.filter(n=>n.type==="decl").map(n=>[n.prop,n.value]))));
 const row=found.get(".table-settings-panel .column-order-row.card-field-visibility-row[data-column-category-key]");
 assert.equal(row?.display,"flex");assert.equal(row?.["flex-wrap"],"nowrap");
 assert.equal(row?.container,"card-format-row/inline-size");
 assert.equal(found.get(".card-field-tools")?.flex,"0 0 auto");
 assert.equal(found.get(".card-field-tools")?.["max-inline-size"],"100%");
 assert.equal([...found].find(([selector])=>selector.replace(/\s/g,"")===".card-field-tools,.card-text-tools")?.[1]["flex-wrap"],"nowrap");
 let responsive;
 css.walkAtRules("container",rule=>{if(rule.params.includes("card-format-row"))responsive=rule;});
 assert.ok(responsive,"the breakpoint follows each property row, not viewport width");
 assert.match(responsive.toString(),/card-inline-format-tool[^}]*display:\s*none/);
 assert.match(responsive.toString(),/card-compact-format-tools[^}]*display:\s*inline-flex/);
 let desktop;css.walkRules(".card-compact-format-tools",rule=>{if(rule.parent.type!=="atrule")desktop=rule;});
 assert.ok(desktop?.nodes.some(n=>n.prop==="display"&&n.value==="none"),"wide rows retain individual buttons");
 assert.equal(found.get(".card-field-zone-menu.field-menu-trigger")?.["border-color"],"transparent");
 assert.equal(found.get(".card-field-zone-menu.field-menu-trigger")?.background,"transparent");
 assert.equal(found.get(".card-field-zone-menu.field-menu-trigger > svg")?.display,"none");
 assert.ok(found.get(".card-field-zone-menu.field-menu-trigger:focus-visible")?.outline,"icon-only position control retains focus indication");
 assert.equal(found.get(".card-order-format-tools")?.display,"flex");
 const orderRule=selector=>[...found].find(([key])=>key.replace(/\s/g,"")===selector.replace(/\s/g,""))?.[1];
 const orderButtons=orderRule(".card-order-format-tools .card-format-button,.card-order-format-tools .card-line-spacing");
 assert.equal(orderButtons?.display,"inline-flex");assert.equal(orderButtons?.flex,"none");
 assert.equal(orderButtons?.["align-items"],"center");assert.equal(orderButtons?.["justify-content"],"center");
 assert.equal(orderButtons?.["inline-size"],"26px");assert.equal(orderButtons?.["block-size"],"28px");
 assert.equal(orderButtons?.["line-height"],"1");
 const caption=orderRule(".card-order-format-tools .card-zone-spacing-icon > span, .card-order-format-tools .card-zone-spacing-icon .card-style-menu-caption");
 assert.equal(caption?.display,"flex");assert.equal(caption?.["align-items"],"center");assert.equal(caption?.["justify-content"],"center");
 assert.equal(caption?.["inline-size"],"15px");assert.equal(caption?.["block-size"],"15px");
 const glyphs=orderRule(".card-order-format-tools .card-format-button > svg, .card-order-format-tools .card-zone-spacing-icon .card-style-menu-caption > svg");
 assert.equal(glyphs?.display,"block");assert.equal(glyphs?.["inline-size"],"15px");assert.equal(glyphs?.["block-size"],"15px");

});

test("card position zones grow natural spacers and maintain minimum gaps without extra scroll containers",()=>{
 const css=postcss.parse(workspaceCss()),found=new Map();
 css.walkRules(rule=>found.set(rule.selector,Object.fromEntries(rule.nodes.filter(n=>n.type==="decl").map(n=>[n.prop,n.value]))));
 const zones=found.get(".card-face-zones");assert.equal(zones?.display,"flex");assert.equal(zones?.["flex-direction"],"column");
 assert.equal(zones?.["grid-template-rows"],undefined,"equal fractional grid tracks must not inflate natural height");
 const spaces=[...found].find(([selector])=>selector.includes(".card-face-zones::before")&&selector.includes(".card-face-zones::after"))?.[1];
 assert.equal(spaces?.flex,"1 0 0");assert.equal(spaces?.["min-block-size"],"0");
 const gap=[...found].find(([selector])=>selector.includes(".card-zone-top:not(:empty)")&&selector.includes(".card-zone-bottom:not(:empty)"))?.[1];
 assert.equal(gap?.["min-block-size"],"var(--ui-space-8)");
 assert.equal(found.get(".card-zone-top")?.order,"1");
 assert.equal(found.get(".card-zone-middle")?.order,"3");
 assert.equal(found.get(".card-zone-bottom")?.order,"5");
 for(const [selector,decls] of found)if(selector.includes("card-content-zone")||selector.includes("card-face-zones"))assert.equal(decls.overflow,undefined,"zones never add a second scrollport");
});

test("hierarchical tree picker places the disclosure close to the caption while checks stay aligned", () => {
  const css = postcss.parse(workspaceCss());
  const get = selector => {
    let found;
    css.walkRules(rule => {
      if (rule.selector === selector) found = Object.fromEntries(rule.nodes
        .filter(d => d.type === "decl").map(d => [d.prop,d.value]));
    });
    return found;
  };
  const branch = get(".property-field-menu .property-field-line");
  const option = get(".property-field-menu .property-field-row > .preference-menu-option");
  const label = get(".property-field-menu .property-field-row > .preference-menu-option > span:last-child");
  const mark = get(".property-field-menu .property-field-row > .preference-menu-option > .preference-menu-check");
  assert.equal(branch.gap,"var(--ui-space-2)");
  assert.equal(option["grid-template-columns"].replace(/\s/g,""),"minmax(0,1fr)1rem");
  assert.equal(option["padding-inline"],"var(--ui-space-2)");
  assert.equal(label["grid-column"],"1");
  assert.equal(mark["grid-column"],"2");
  assert.equal(label["grid-row"],mark["grid-row"]);
  assert.equal(get(".property-field-menu .property-field-descendants")["padding-inline-start"],"calc(var(--property-field-disclosure-width) + var(--ui-space-2))");
  assert.equal(get(".property-field-line > .property-field-disclosure,\n.property-field-line > .property-field-leaf")["block-size"],"28px");
});

test("type conversion choices stay stacked and export expression scopes avoid repeated spacing",()=>{
 const css=postcss.parse(workspaceCss()),decls=new Map();
 css.walkRules(rule=>decls.set(rule.selector,Object.fromEntries(rule.nodes.filter(n=>n.type==="decl").map(n=>[n.prop,n.value]))));
 const conversion=decls.get('[data-tree-type-change-preview] > .operation-menu.embedded');
 assert.equal(conversion?.display,"grid");
 assert.equal(conversion?.["grid-template-columns"],"minmax(0, 1fr)");
 const secondary=decls.get(".action-hint,\n.dialog-body .action-hint");
 assert.equal(secondary?.["font-size"],"0.8125rem");
 assert.equal(secondary?.["font-weight"],"normal");
 assert.equal(secondary?.["line-height"],"1.45");

 const compact=[...decls].find(([selector])=>selector.includes('[data-focus-group=export-expression]')&&selector.includes(".export-expression-choices > .export-group"))?.[1];
 assert.equal(compact?.gap,"0");
 assert.equal(compact?.["padding-block"],"0");
 assert.equal(decls.get(".dialog-body .export-settings .export-expression-choices .settings-check-row")?.["margin-block"],"0");
 assert.equal(decls.get(".dialog-body .settings-check-row, .settings-check-row")?.["min-block-size"],"2.5rem");
 assert.equal(decls.get(".export-settings")?.gap,"var(--ui-space-5)","other export sections keep their normal spacing");
});
