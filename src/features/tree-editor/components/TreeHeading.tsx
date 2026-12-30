"use client";
import KeyboardPopover from "../../../shared/ui/KeyboardPopover";
import { ChevronDown, Globe, Lock, Users } from "lucide-react";
import { Popover } from "radix-ui";
import { getLocale } from "../../../shared/i18n/locales";
import { useTreeHeadingFit } from "../hooks/useTreeHeadingFit";
import { displayTreeTypeName } from "../../../domain/trees/model";
import { libraryName } from "../../../domain/library/localized-library-name";
import { collaboratorRole, treeAccessMessage } from "../../collaboration/collaboration-ui-model";
import { treeAudience } from "../../library/library-view";
import { usePreferences } from "../../preferences/preferences";
import { canonicalPropertySourceId } from "../../../domain/properties/property-tree";
import { messages } from "../../../shared/i18n/translations";
import { isMetaTree } from "../../../domain/meta/meta-tree";
import ShareTreeButton from "./tree-settings/ShareTreeButton";
import CountLabel from "../../../shared/ui/CountLabel";
import TreeNodeCounts from "./TreeNodeCounts";
import { useWorkspace } from "../../../workspace/context";

export default function TreeHeading({
  desktop = false,
  system = false,
}: { desktop?: boolean; system?: boolean } = {}) {
  const { tree } = useWorkspace();
  const { activeLanguage, language } = usePreferences();
  if (!tree) return null;
  return (
    <ActiveTreeHeading
      key={tree.id + ":" + desktop}
      desktop={desktop}
      language={language}
      activeLanguage={activeLanguage}
      system={system}
    />
  );
}

function ActiveTreeHeading({
  desktop,
  language,
  activeLanguage,
  system,
}: {
  desktop: boolean;
  language: string;
  activeLanguage: string;
  system: boolean;
}) {
  const { activeType, $tr, tree, trees, user, propertySource, busy, refreshCurrentTree } = useWorkspace();
  const layout = useTreeHeadingFit();
  if (!tree) return null;
  const meta = isMetaTree(tree);
  const systemHeading = meta || system || !!propertySource;
  const audience = treeAudience(tree, user?.id ?? tree.owner);
  const role = collaboratorRole(tree);
  const scopeLabel = $tr(audience === "others" ? messages.shared : messages[audience]);
  const audienceLabel = role ? scopeLabel + " · " + $tr(treeAccessMessage[role]) : scopeLabel;
  const AudienceIcon = audience === "public" ? Globe : audience === "private" ? Lock : Users;
  const title = propertySource
    ? propertySource.id === canonicalPropertySourceId ? $tr(messages.systemPropertiesOfProperties) : $tr(messages.treeProperties) + " · " + libraryName(propertySource, activeLanguage)
    : meta
      ? $tr(messages.systemLibraryTree)
      : libraryName(
          {
            name: tree.name,
            localizedName:
              tree.localizedName ?? trees.find((item) => item.id === tree.id)?.localizedName,
          },
          activeLanguage,
        );
  const type = meta
    ? $tr(messages.systemLibraryTree)
    : displayTreeTypeName(activeType, activeLanguage, $tr);

  const canRefresh = !system && !propertySource;
  const refreshLabel = $tr(messages.refresh) + ": " + title;
  const countsLabel = $tr(messages.treeCountDetails);
  const total = <CountLabel count={tree.nodes.length} label={$tr(messages.nodes)} />;
  return (
    <div
      className="tree-heading workspace-tree-summary"
      data-focus-group="summary"
      ref={layout.heading}
      data-heading-fit={layout.fit}
    >
      <h1
        className="tree-title"
        title={title}
        data-focus-entry={canRefresh ? undefined : ""}
        tabIndex={!canRefresh && layout.fit === "scroll" ? 0 : -1}
      >
        {canRefresh ? (
          <button type="button" className="tree-refresh-title" aria-label={refreshLabel}
            title={refreshLabel} disabled={busy} data-focus-entry="" onClick={() => void refreshCurrentTree()}>
            <bdi ref={layout.title}>{title}</bdi>
          </button>
        ) : <bdi ref={layout.title}>{title}</bdi>}
      </h1>
      <div className="workspace-tree-identity" ref={layout.identity} hidden={systemHeading}>
        {!systemHeading && (
          <span className="workspace-tree-type" title={type}>
            <span style={{ color: tree.color || activeType.color }} aria-hidden="true">
              {activeType.icon}
            </span>
            <bdi>{type}</bdi>
          </span>
        )}
        {!systemHeading && (
          <span
            className="workspace-tree-audience"
            data-audience={audience}
            title={audienceLabel}
            aria-label={audienceLabel}
            role="img"
          >
            <AudienceIcon size={15} aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="workspace-tree-meta">
        <span className="workspace-full-counts" ref={layout.full}>
          {total}
          <span className="separator" aria-hidden="true">
            ·
          </span>
          <TreeNodeCounts compact={!desktop} />
        </span>
        <Popover.Root>
          <Popover.Trigger
            ref={layout.compact}
            className="workspace-count-trigger"
            type="button"
            aria-label={countsLabel + ": " + tree.nodes.length}
            title={countsLabel}
          >
            {total}
            <ChevronDown size={14} aria-hidden="true" />
          </Popover.Trigger>
          <Popover.Portal>
            <KeyboardPopover
              className="preference-menu workspace-count-details"
              dir={getLocale(language).direction}
              align="end"
              sideOffset={5}
              collisionPadding={8}
              aria-label={countsLabel}
            >
              <div className="preference-menu-title">{countsLabel}</div>
              {total}
              <TreeNodeCounts />
            </KeyboardPopover>
          </Popover.Portal>
        </Popover.Root>
        {desktop && !systemHeading && <ShareTreeButton key={tree.id} tree={tree} />}
      </div>
    </div>
  );
}
