"use client";
import { useState } from "react";
import ActionButton from "../../../shared/ui/ActionButton";
import PasswordInput from "../../../shared/ui/PasswordInput";
import { messages as m } from "../../../shared/i18n/translations";
import { useWorkspace } from "../../../workspace/context";

export function nativeIdentityBrowser(){
  return typeof window!=="undefined"&&(
    !!(window as Window & {NativeFiles?:object;__aghsanAndroidHooks?:boolean}).NativeFiles||
    !!(window as Window & {__aghsanAndroidHooks?:boolean}).__aghsanAndroidHooks||
    /;\s*wv\b|\bWebView\b|AghsanNative/i.test(navigator.userAgent));
}
export default function ExternalIdentityActions({mode}:{mode:"login"|"register"|"link"}){
  const {$tr,busy,user,capabilities,startExternalAuth}=useWorkspace();
  const [password,setPassword]=useState("");
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  if(!capabilities?.identityProviders?.includes("google")||(mode==="link"&&(!user||user.role!=="user"||user.must_change)))return null;
  if(mode==="register"&&capabilities.emailEnabled===false)return <p className="action-hint">{$tr(m.externalAuthRecoveryRequired)}</p>;
  if(mode==="link"&&capabilities.linkedIdentityProviders?.includes("google")){
    return <section aria-label={$tr(m.externalAuthGoogleLinked)}>
      <p role="status">{$tr(m.externalAuthGoogleLinked)}</p>
      <p className="action-hint">{$tr(m.externalAuthLinkedHint)}</p>
    </section>;
  }
  async function begin(){
    if(pending||busy)return;
    if(nativeIdentityBrowser()){setError(m.externalAuthBrowser);return;}
    setPending(true);setError("");
    const suppliedPassword=password;setPassword("");
    try{await startExternalAuth("google",mode,suppliedPassword);}
    finally{setPending(false);}
  }
  return <section aria-label={$tr(m.externalAuthGoogleLogin)}>
    {mode==="register"&&<p className="action-hint">{$tr(m.externalAuthRegisterHint)} <a href="/privacy" target="_blank" rel="noopener noreferrer">{$tr(m.privacyPolicy)}</a> · <a href="/terms" target="_blank" rel="noopener noreferrer">{$tr(m.termsOfUse)}</a></p>}
    {mode==="link"&&<>
      <p className="action-hint">{$tr(m.externalAuthLinkHint)}</p>
      <label><span>{$tr(m.currentPassword)}</span>
        <PasswordInput autoComplete="current-password" minLength={12} maxLength={128}
          value={password} onChange={event=>setPassword(event.target.value)} />
      </label>
    </>}
    {nativeIdentityBrowser()
      ?<p className="action-hint">{$tr(m.externalAuthBrowser)}</p>
      :<ActionButton className="button full external-auth-google" type="button" disabled={busy||pending||(mode==="link"&&password.length<12)}
        onClick={()=>void begin()}>
        <img src="/identity/google-g.png" width={18} height={18.36} alt="" aria-hidden="true"/>
        {$tr(mode==="login"?m.externalAuthGoogleLogin:mode==="register"?m.externalAuthGoogleRegister:m.externalAuthGoogleLink)}
      </ActionButton>}
    {error&&<p className="service-note" role="alert">{$tr(error)}</p>}
  </section>;
}
