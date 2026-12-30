"use client";
import { useEffect, useState } from "react";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { User } from "../../shared/accounts/user";
import type { Language } from "../../shared/i18n/locales";
import type { Run, Refresh } from "../../workspace/contracts";
import type { useDialogNavigation } from "../../workspace/hooks/useDialogNavigation";

type Dialogs = ReturnType<typeof useDialogNavigation>;

export function useWorkspaceAccount({
  modal,
  setModal,
  language,
  run,
  refreshWorkspace: workspace,
  setNotice,
}: Pick<Dialogs, "modal" | "setModal"> & {
  language: Language;
  run: Run;
  refreshWorkspace: Refresh;
  setNotice: (message: string) => void;
}) {
  const [capabilities, setCapabilities] = useState({
    emailEnabled: false,
    aiEnabled: false,
    semanticClassificationEnabled: false,
    identityProviders: [] as string[],
    linkedIdentityProviders: [] as string[],
  });
  const [recoveryToken, setRecoveryToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [auth, setAuth] = useState({
      displayName: "",
      email: "",
      password: "",
      currentPassword: "",
      newPassword: "",
    }),
    [authMode, setAuthMode] = useState("login");
  function protect() {
    if (!user) {
      setModal("auth");
      return false;
    }
    if (user.must_change) {
      setModal("password");
      return false;
    }
    return true;
  }
  useEffect(() => {
    const params = new URLSearchParams(location.hash.slice(1));
    const external = params.get("external-auth");
    if (external !== null && params.getAll("external-auth").length === 1) {
      history.replaceState(null,"",location.pathname+(location.search||""));
      if (external === "connected" || external === "created" || external === "signed-in") {
        run(async () => {
          await workspace();
          if (external === "created" || external === "connected") {
            setModal("account");
            setNotice(external === "created" ? messages.externalAuthCreated : messages.externalAuthGoogleLinked);
          }
          else setModal(null);
          setCapabilities(await api("/api/account"));
        });
      } else {
        const resultMessages: Record<string,string> = {
          existing: messages.externalAuthExisting, email: messages.externalAuthEmail,
          cancelled: messages.externalAuthCancelled, unavailable: messages.externalAuthUnavailable,
          recovery: messages.externalAuthRecoveryRequired, "not-registered": messages.externalAuthNotRegistered,
          error: messages.signInFailed,
        };
        setAuthMode("login");
        setModal(params.get("external-mode") === "link" ? "account" : "auth");
        setNotice(Object.prototype.hasOwnProperty.call(resultMessages,external) ? resultMessages[external] : messages.signInFailed);
      }
    }
    const googleResult=params.get("google-source");
    if(googleResult==="connected"||googleResult==="cancelled"||googleResult==="error"){
      history.replaceState(null,"",location.pathname+(location.search||""));
      setModal("googleSources");
      setNotice(googleResult==="connected"?messages.googleSourceConnected:messages.googleSourceResultError);
    }
    const token = params.get("reset") ?? params.get("verify");
    if (token !== null) {
      history.replaceState(null, "", location.pathname + (location.search || ""));
      if (params.has("reset")) {
        setAuthMode("login");
        setAuth({ displayName: "", email: "", password: "", currentPassword: "", newPassword: "" });
        setRecoveryToken(params.getAll("reset").length === 1 ? token : "");
        setModal("reset");
      } else
        run(async () => {
          await api("/api/account", { action: "verify", token });
          await workspace();
          setNotice(messages.yourEmailHasBeenVerified);
          setCapabilities((c) => ({ ...c, emailEnabled: true }));
        });
    }
  }, []);
  useEffect(() => {
    let active = true;
    api("/api/account").then(values => { if (active) setCapabilities(values); }).catch(() => {});
    return () => { active = false; };
  }, [user?.id, user?.role, user?.must_change]);
  async function accountAction(action: string) {
    await run(async () => {
      const result = await api("/api/account", {
        action,
        email: auth.email,
        language,
      });
      setNotice(result.message ? result.message : messages.verificationEmailSentCheckYourInbox);
      if (action === "forgotPassword") {
        setAuthMode("login");
        setAuth((previous) => ({...previous, password: "", currentPassword: "", newPassword: ""}));
        setModal("auth");
      }
    });
  }
  async function startExternalAuth(provider: string, mode: "login"|"register"|"link", password="") {
    await run(async () => {
      const result = await api("/api/auth/external", {
        provider, mode, ...(mode === "link" ? { password } : {}),
      });
      // Only a known OAuth issuer may receive this navigation.
      if (provider !== "google" || typeof result.authorizationUrl !== "string" ||
          !result.authorizationUrl.startsWith("https://accounts.google.com/o/oauth2/v2/auth?"))
        throw Error(messages.externalAuthUnavailable);
      window.location.assign(result.authorizationUrl);
    });
  }
  async function authenticate(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      if (modal === "password") {
        await api("/api/auth", {
          action: "password",
          currentPassword: auth.currentPassword,
          password: auth.newPassword,
        });
        setNotice(messages.passwordChanged);
      } else
        await api("/api/auth", {
          action: authMode,
          ...(authMode === "register" ? { displayName: auth.displayName } : {}),
          email: auth.email,
          password: auth.password,
          language,
        });
      setAuth({
        displayName: "",
        email: "",
        password: "",
        currentPassword: "",
        newPassword: "",
      });
      setModal(null);
      await workspace();
    });
  }

  return {
    user,
    setUser,
    capabilities,
    setCapabilities,
    recoveryToken,
    setRecoveryToken,
    auth,
    setAuth,
    authMode,
    setAuthMode,
    protect,
    accountAction,
    authenticate,
    startExternalAuth,
  };
}
