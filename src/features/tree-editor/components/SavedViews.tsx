"use client";
import { useManagementConfig } from "../../app-management/useManagementConfig";
import { shortcutControlProps } from "../editor-shortcuts";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import React, { useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { useSettings, useSavedState } from "../../preferences/settings-store";
import { useWorkspace } from "../../../workspace/context";
import type { TaskBoardLayout } from "../hooks/useViewFormatting";
import Dialog from "../../../shared/ui/Dialog";
import ActionButton from "../../../shared/ui/ActionButton";
type SavedView = {
  id: string;
  name: string;
  view: any;
  search: string;
  searchOptions: any;
  filters: any;
  sort: any;
  columns: any;
  taskBoardLayout?: TaskBoardLayout;
};
export default function SavedViews({ labeled = false, onClose }: { labeled?: boolean; onClose?: () => void } = {}) {
  const { config: { shortcuts } } = useManagementConfig();
  const w = useWorkspace(),
    settings = useSettings();
  const key = "tree:" + (w.tree?.id || "none");
  const [views, setViews] = useSavedState<SavedView[]>(key + ":views", []);
  const [open, setOpen] = useState(false),
    [name, setName] = useState("");
  const close = onClose ?? (() => setOpen(false));
  return (
    <>
      {!onClose && <button
        type="button"
        className="icon-button"
        {...shortcutControlProps(w.$tr(messages.savedViews), "savedViews", shortcuts)}
        aria-label={w.$tr(messages.savedViews)}
        onClick={() => setOpen(true)}
      >
        <Bookmark size={17} />
          {labeled && <span className="workspace-action-label">{w.$tr(messages.savedViews)}</span>}
      </button>}
      {(open || onClose) && (
        <Dialog
          open
          className="saved-views-dialog list-only-scroll-dialog"
          title={w.$tr(messages.savedViews)}
          onCloseRequest={close}
        >
          <div className="dialog-item-list saved-view-list" role="region" aria-label={w.$tr(messages.savedViews)} tabIndex={views.length ? 0 : undefined}>
            {views.map((v) => (
              <div className="inline" key={v.id}>
                <ActionButton
                  className="button"
                  onClick={() => {
                    w.setView(v.view);
                    w.setSearch(v.search);
                    w.setSearchOptions(v.searchOptions);
                    w.setFilters(v.filters);
                    w.setSort(v.sort);
                    if (v.taskBoardLayout) w.setTaskBoardLayout(v.taskBoardLayout);
                    if (v.columns) settings.set(key + ":columns", v.columns);
                    close();
                  }}
                >
                  {v.name}
                </ActionButton>
                <button
                  className="icon-button"
                  aria-label={w.$tr(messages.deleteSavedView)}
                  onClick={() =>
                    setViews((old) => old.filter((x) => x.id !== v.id))
                  }
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <form className="saved-view-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim()) return;
              setViews((old) => [
                ...old,
                {
                  id: crypto.randomUUID(),
                  name: name.trim(),
                  view: w.view,
                  search: w.search,
                  searchOptions: w.searchOptions,
                  filters: w.filters,
                  sort: w.sort,
                  ...(w.taskBoard ? { taskBoardLayout: w.taskBoardLayout ?? "auto" } : {}),
                  columns: settings.values[key + ":columns"] ?? null,
                },
              ]);
              setName("");
            }}
          >
            <label>
              <span>{w.$tr(messages.viewName)}<RequiredMark /></span>
              <input
                aria-required="true"
                value={name}
                maxLength={100}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <button
              className="button"
              type="submit"
              disabled={!name.trim() || !settings.ready}
            >
              {w.$tr(messages.saveCurrentView)}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
