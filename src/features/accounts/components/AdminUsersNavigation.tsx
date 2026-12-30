"use client";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { messages } from "../../../shared/i18n/translations";
import ActionButton from "../../../shared/ui/ActionButton";
import SearchField from "../../../shared/ui/SearchField";
import type { Translate } from "../../../workspace/contracts";
import type { useAdminUsers } from "./useAdminUsers";

type Props={ management:ReturnType<typeof useAdminUsers>; translate:Translate };
export function AdminUsersSearch({management,translate:$tr}:Props) {
  const {input,setInput,submitSearch,working}=management;
  return <>
      <form
        className="admin-accounts-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
      >
        <SearchField value={input} onValueChange={setInput} label={$tr(messages.adminUserSearch)}
          clearLabel={$tr(messages.clearSearchField)} maxLength={254} type="search" />
        <ActionButton type="submit" className="button" disabled={working}>
          <Search size={16} aria-hidden="true" />
          {$tr(messages.search)}
        </ActionButton>
      </form>
      <AdminUsersStatus management={management} translate={$tr}/>
  </>;
}
export function AdminUsersStatus({management,translate:$tr}:Props) {
  const {error,notice,loading,result}=management;
  return <>
      {error && (
        <p className="form-error" role="alert">
          {$tr(error)}
        </p>
      )}
      {notice && <p role="status">{$tr(notice)}</p>}
      {loading && <p role="status">{$tr(messages.adminUserLoading)}</p>}
      {result && !result.users.length && !loading && !result.filteredNavigation?.next && !result.filteredNavigation?.previous && (
        <p role="status">{$tr(messages.adminUserNoResults)}</p>
      )}
  </>;
}
export function AdminUsersPages({management,translate:$tr,treeMode=false}:Props&{treeMode?:boolean}) {
  const {result,page,rtl,loading,working}=management;
  const canPrevious=!!result&&(result.filteredNavigation?result.filteredNavigation.previous:result.page>1);
  const canNext=!!result&&(result.filteredNavigation?!!result.filteredNavigation.next:result.page*result.pageSize<result.total);
  const continuing=!!result?.filteredNavigation&&result.users.length===0&&canNext;
  return <>
      {result && (canPrevious || canNext) && (
        <nav className="admin-accounts-pages" aria-label={$tr(result.filteredNavigation?messages.adminUserFilteredPages:treeMode?messages.adminUserAccountPages:messages.adminManageUsers)}
             title={treeMode?$tr(messages.adminUserPageSortHint):undefined}>
          <ActionButton
            className="button"
            disabled={loading || working || !canPrevious}
            onClick={() => page(result.page - 1)}
            aria-label={$tr(messages.dataTranslationPreviousPage)}
          >
            {rtl ? (
              <ChevronRight size={16} aria-hidden="true" />
            ) : (
              <ChevronLeft size={16} aria-hidden="true" />
            )}
          </ActionButton>
          <bdi>
            {result.page}{!result.filteredNavigation&&" / "+Math.max(1,Math.ceil(result.total/result.pageSize))}
          </bdi>
          <ActionButton
            className="button"
            disabled={loading || working || !canNext}
            onClick={() => page(result.page + 1)}
            aria-label={$tr(continuing?messages.adminUserScanContinue:messages.dataTranslationNextPage)}
          >
            {rtl ? (
              <ChevronLeft size={16} aria-hidden="true" />
            ) : (
              <ChevronRight size={16} aria-hidden="true" />
            )}
            {continuing&&$tr(messages.adminUserScanContinue)}
          </ActionButton>
        </nav>
      )}
  </>;
}
