"use client";
import React, { useState } from "react";
import { Bookmark, Trash2 } from "lucide-react";
import { useSettings, useSavedState } from "../../settings-store";
import { useWorkspace } from "../context";
import Dialog from "./ui/Dialog";
import ActionButton from "./ui/ActionButton";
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
        title={w.$tr("طرق العرض المحفوظة")}
        aria-label={w.$tr("طرق العرض المحفوظة")}
        onClick={() => setOpen(true)}
      >
        <Bookmark size={17} />
      </button>
      {open && (
        <Dialog
          open
          title={w.$tr("طرق العرض المحفوظة")}
          onCloseRequest={() => setOpen(false)}
        >
          <div className="multi-filter-options">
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
                  aria-label={w.$tr("حذف طريقة العرض")}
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
              {w.$tr("اسم طريقة العرض")}
              <input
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
              {w.$tr("حفظ طريقة العرض الحالية")}
            </button>
          </form>
        </Dialog>
      )}
    </>
  );
}
