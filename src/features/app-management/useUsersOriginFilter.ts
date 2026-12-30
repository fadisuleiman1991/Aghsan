"use client";
import {useEffect,useRef} from "react";
import {filterActive} from "../../domain/filtering/filtering";
import type {Translate} from "../../workspace/contracts";
import type {useAdminUsers} from "../accounts/components/useAdminUsers";
import type {useTreePresentation} from "../tree-editor/hooks/useTreePresentation";
import {projectAdminUsersTree} from "./system-users-tree";

export function useUsersOriginFilter(enabled:boolean,adminUsers:ReturnType<typeof useAdminUsers>,presentation:ReturnType<typeof useTreePresentation>,activeLanguage:string,t:Translate,dataDictionary?:Readonly<Record<string,string>>) {
  // Account pages are bounded server reads. Project each candidate through the
  // same node representation and ordinary tree predicate, including logical,
  // column AND/OR and favorite filters. The scan cursor tracks source pages.
  const activeUserFilters=presentation.tableColumns.filterOrder.filter(key=>presentation.keys.includes(key)&&presentation.filters[key]&&filterActive(presentation.filters[key]));
  const dictionaryRevision=useRef({dictionary:dataDictionary,version:0});
  if(dictionaryRevision.current.dictionary!==dataDictionary)
    dictionaryRevision.current={dictionary:dataDictionary,version:dictionaryRevision.current.version+1};
  const userFilterKey=enabled&&!presentation.filterErrors.length&&(presentation.searchActive||activeUserFilters.length>0||presentation.favoritesOnly)
    ?JSON.stringify([activeLanguage,dictionaryRevision.current.version,presentation.search,presentation.searchOptions,activeUserFilters.map(key=>[key,presentation.filters[key]]),presentation.keys,
        presentation.favoritesOnly?[...presentation.favoriteIds].sort():null]):null;
  useEffect(()=>{
    adminUsers.configureTreeFilter(userFilterKey,(account,emailEnabled)=>{
      const candidate=projectAdminUsersTree([account],t,activeLanguage,emailEnabled).tree.nodes[0];
      return presentation.matching(candidate);
    });
  },[userFilterKey]);
  // The key describes the effective predicates, not the current page; avoid
  // restarting a scan simply because a fresh authorized page was received.
}
