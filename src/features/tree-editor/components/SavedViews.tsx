"use client";
import { messages } from "../../../shared/i18n/translations";
import RequiredMark from "../../../shared/ui/RequiredMark";
import React, { useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { useSettings, useSavedState } from "../../preferences/settings-store";
import { useWorkspace } from "../../../workspace/context";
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
};
export default function SavedViews() {
  const w = useWorkspace(),
    settings = useSettings();
  const key = "tree:" + (w.tree?.id || "none");
  const [views, setViews] = useSavedState<SavedView[]>(key + ":views", []);
  const [open, setOpen] = useState(false),
    [name, setName] = useState("");
  return (
    <>
      <button
        className="icon-button"
        title={w.$tr(messages.savedViews)}
        aria-label={w.$tr(messages.savedViews)}
        onClick={() => setOpen(true)}
      >
        <Bookmark size={17} />
      </button>
      {open && (
        <Dialog
          open
          title={w.$tr(messages.savedViews)}
          onCloseRequest={() => setOpen(false)}
        >
          <div className="multi-filter-options saved-view-list">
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
                    if (v.columns) settings.set(key + ":columns", v.columns);
                    setOpen(false);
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
          <form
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
