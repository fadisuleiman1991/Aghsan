"use client";
import { useEffect, useState } from "react";
import { api } from "../../infrastructure/browser/workspace-api";
import { messages } from "../../shared/i18n/translations";
import type { User } from "../../infrastructure/cloudflare/server";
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
    api("/api/account")
      .then(setCapabilities)
      .catch(() => {});
    const params = new URLSearchParams(location.hash.slice(1));
    const token = params.get("reset") || params.get("verify");
    if (token) {
      history.replaceState(null, "", location.pathname + (location.search || ""));
      if (params.has("reset")) {
        setRecoveryToken(token);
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
  async function accountAction(action: string) {
    await run(async () => {
      const result = await api("/api/account", {
        action,
        email: auth.email,
        language,
      });
      setNotice(result.message ? result.message : messages.verificationEmailSentCheckYourInbox);
      if (action === "forgotPassword") setModal("auth");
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
  };
}
