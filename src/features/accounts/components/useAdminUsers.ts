"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../../infrastructure/browser/workspace-api";
import { getLocale, type Language } from "../../../shared/i18n/locales";
import { messages } from "../../../shared/i18n/translations";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import type { Translate } from "../../../workspace/contracts";
import type { ManualRecoveryDisclosure } from "./ManualRecoveryLinkDialog";
import type { Account, AccountPage, Action } from "./admin-user-types";
import {scanAdminAccountPage,firstAdminAccountCursor,type AdminAccountMatch,type AdminAccountCursor} from "./admin-user-scan";
type TreeFilter={key:string;matches:AdminAccountMatch};
type ScanNavigation={cursors:AdminAccountCursor[];position:number};
const firstScan=():ScanNavigation=>({cursors:[firstAdminAccountCursor],position:0});

const confirmation = {
  suspend: messages.adminUserSuspendConfirm,
  reactivate: messages.adminUserReactivateConfirm,
  revoke: messages.adminUserRevokeConfirm,
  sendRecovery: messages.adminRecoverySendConfirm,
  manualRecovery: messages.adminRecoveryManualConfirm,
};

export function useAdminUsers({actorId, $tr, language, onRecoveryChange}: { actorId: string | null; $tr: Translate; language: Language; onRecoveryChange?:()=>void }) {
  const { confirmAction } = useAppPrompts();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState({ query: "", page: 1 });
  const [revision, setRevision] = useState(0);
  const [treeFilter,setTreeFilter]=useState<TreeFilter|null>(null);
  const filterRef=useRef<TreeFilter|null>(null);
  const [scanNavigation,setScanNavigation]=useState<ScanNavigation>(firstScan);
  const [result, setResult] = useState<AccountPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const activeActor = useRef(actorId); activeActor.current=actorId;
  const mounted=useRef(false);
  const actionLock=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;}},[]);
  const [resultOwner,setResultOwner]=useState<string|null>(null);
  const [disclosure, setDisclosure] = useState<ManualRecoveryDisclosure | null>(null);
  useEffect(()=>{setDisclosure(null);setResultOwner(null);setNotice("");setError("");},[actorId]);
  const dates = useMemo(
    () => new Intl.DateTimeFormat(language, { dateStyle: "medium" }),
    [language],
  );
  const rtl = getLocale(language).direction === "rtl";
  useEffect(() => {
    if (!actorId) { setResult(null); setLoading(false); return; }
    let current = true;
    const controller=new AbortController();
    setLoading(true);
    setError("");
    async function readPage(page:number,query:string):Promise<AccountPage> {
      const params=new URLSearchParams({q:query,page:String(page)});
      return api("/api/admin-users?"+params,undefined,"GET",controller.signal);
    }
    const work=treeFilter
      ? scanAdminAccountPage(scanNavigation.cursors[scanNavigation.position],page=>readPage(page,""),
          treeFilter.matches).then<AccountPage>(result=>({
            users:result.users,emailEnabled:result.emailEnabled,total:result.total,pageSize:result.pageSize,
            page:scanNavigation.position+1,filteredNavigation:{previous:scanNavigation.position>0,next:result.next},
          }))
      : readPage(search.page,search.query);
    void work.then(
      accounts=>{if(current){setResult(accounts);setResultOwner(actorId);}},
      (failure:unknown)=>{if(current){setResult(null);setError(failure instanceof Error?failure.message:messages.couldNotCompleteTheOperation);}},
    ).finally(()=>{if(current)setLoading(false);});
    return()=>{current=false;controller.abort();};
  }, [search, revision, actorId,treeFilter,scanNavigation]);

  /** The users origin tree supplies its own ordinary tree filter predicate.
   * AdminUsersDialog continues to use the ordinary server name/email search. */
  function configureTreeFilter(key:string|null,matches:AdminAccountMatch) {
    if((filterRef.current?.key??null)===key)return;
    const next=key===null?null:{key,matches};
    filterRef.current=next;
    setTreeFilter(next);
    setScanNavigation(firstScan());
    setSearch(previous=>({...previous,query:"",page:1}));
    setResult(null);setLoading(true);setNotice("");
  }

  async function manage(account: Account, action: Action) {
    if (!actorId || resultOwner !== actorId || actionLock.current || working || loading || account.protected || !result?.users.some(user=>user.id===account.id)) return;
    // Only the existing role-dependent actions may be requested.
    if (account.suspended ? action !== "reactivate" : action === "reactivate") return;
    if (action === "manualRecovery" && result.emailEnabled || action === "sendRecovery" && !result.emailEnabled) return;
    const recovery = action === "manualRecovery" || action === "sendRecovery";
    const text = $tr(confirmation[action]);
    const label = $tr(
      {
        suspend: messages.adminUserSuspend,
        reactivate: messages.adminUserReactivate,
        revoke: messages.adminUserRevoke,
        manualRecovery: messages.adminRecoveryCreateLink,
        sendRecovery: messages.sendRecoveryLink,
      }[action],
    );
    actionLock.current=true;
    const confirmed = await confirmAction(text, action === "suspend" || action === "revoke", {
      title: recovery
        ? $tr(
            action === "manualRecovery"
              ? messages.adminRecoveryManualCreate
              : messages.adminRecoverySend,
          )
        : label,
      recipient: account.email,
      submitLabel: label,
    });
    if (!confirmed || !mounted.current || activeActor.current!==actorId) {actionLock.current=false;return;}
    setWorking(true);
    setError("");
    setNotice("");
    try {
      if (action === "manualRecovery") {
        // Keep the child modal open while generating a link that cannot be retrieved again.
        setDisclosure({});
        const result: ManualRecoveryDisclosure = await api("/api/admin-users", {
          id: account.id,
          action,
          identityVerified: true,
        });
        if (!mounted.current || activeActor.current!==actorId) return;
        if (!result.recoveryLink || !result.expires)
          throw Error(messages.couldNotCompleteTheOperation);
        setDisclosure(result);
      } else {
        await api("/api/admin-users", { id: account.id, action, language });
        if (!mounted.current || activeActor.current!==actorId) return;
        setNotice(
          action === "sendRecovery" ? messages.adminRecoverySent : messages.adminUserUpdated,
        );
      }
      if (recovery) onRecoveryChange?.();
      if(action!=="manualRecovery")refresh();
    } catch (failure) {
      if (!mounted.current || activeActor.current!==actorId) return;
      setDisclosure(null);
      setError(failure instanceof Error ? failure.message : messages.couldNotCompleteTheOperation);
    } finally {
      actionLock.current=false;
      setWorking(false);
    }
  }
  function page(number: number) {
    if(loading||working||!result)return;
    setNotice("");
    if(treeFilter){
      const target=number-1;
      if(target===scanNavigation.position-1&&target>=0){
        setLoading(true);
        setScanNavigation(previous=>({...previous,position:target}));
      }else if(target===scanNavigation.position+1&&result.filteredNavigation?.next){
        const next=result.filteredNavigation.next;
        setLoading(true);
        setScanNavigation(previous=>({position:target,cursors:[...previous.cursors.slice(0,target),next]}));
      }
      return;
    }
    if(number!==result.page)setLoading(true);
    setSearch((previous) => ({ ...previous, page: number }));
  }

  function submitSearch() { setNotice("");setSearch({ query:input.trim(),page:1 }); }
  function refresh() {if(treeFilter)setScanNavigation(firstScan());setRevision(value=>value+1);}
  function closeDisclosure(){setDisclosure(null);refresh();}
  return {
    input,setInput,refresh,submitSearch,page,manage,configureTreeFilter,
    result:resultOwner===actorId&&actorId?result:null,loading,working,error,notice,
    disclosure:actorId&&resultOwner===actorId?disclosure:null,closeDisclosure,dates,rtl
  };
}
