"use client";
import { useRef } from "react";
import { Search, X } from "lucide-react";
import { useWorkspace } from "../../../workspace/context";
import { messages } from "../../../shared/i18n/translations";

export default function LibrarySearch() {
  const { $tr, librarySearch, setLibrarySearch } = useWorkspace();
  const field = useRef<HTMLInputElement>(null);
  const clearLabel = $tr(messages.clearLibrarySearch);
  return (
    <div className="library-search" data-has-value={!!librarySearch}>
      <Search className="library-search-icon" size={15} aria-hidden="true" />
      <input
        ref={field}
        aria-label={$tr(messages.searchLibrary)}
        placeholder={$tr(messages.searchTheLibrary)}
        value={librarySearch}
        onChange={(event) => setLibrarySearch(event.target.value)}
      />
      {librarySearch && (
        <button
          type="button"
          className="library-search-clear"
          aria-label={clearLabel}
          title={clearLabel}
          onClick={() => {
            setLibrarySearch("");
            field.current?.focus();
          }}
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
