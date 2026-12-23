"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Download, X } from "lucide-react";
import { usePreferences } from "../preferences/preferences";
import { installCopy } from "../../shared/i18n/install-copy";
import ActionButton from "../../shared/ui/ActionButton";
import { isAppleMobile, mobileInstallAvailable, installOptOut, installDismissed } from "./install-policy";

type InstallPrompt = Event & { prompt: () => Promise<unknown>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };
const InstallContext = createContext({ available: false, manual: "", label: "", start: async () => false });

export function InstallAppProvider({ children }: { children: ReactNode }) {
  const { language } = usePreferences();
  const labels = installCopy[language] ?? installCopy.en;
  const [available, setAvailable] = useState(false);
  const [banner, setBanner] = useState(false);
  const [manualBanner, setManualBanner] = useState(false);
  const [never, setNever] = useState(false);
  const [apple, setApple] = useState(false);
  const prompt = useRef<InstallPrompt | null>(null);
  useEffect(() => {
    const display = window.matchMedia("(display-mode: standalone)");
    const nav = navigator as Navigator & { standalone?: boolean };
    const ios = isAppleMobile(nav.userAgent, nav.platform, nav.maxTouchPoints);
    const native = !!(window as Window & { NativeFiles?: object }).NativeFiles;
    setApple(ios);
    function refresh() {
      const supported = mobileInstallAvailable(nav.userAgent, ios, native, display.matches || !!nav.standalone);
      setAvailable(supported);
      let dismissed = false;
      try { dismissed = !!localStorage.getItem(installOptOut) || !!sessionStorage.getItem(installDismissed); } catch {}
      setBanner(supported && !dismissed);
    }
    function offer(e: Event) { e.preventDefault(); prompt.current = e as InstallPrompt; }
    function installed() {
      try { sessionStorage.setItem(installDismissed, "1"); } catch {}
      prompt.current = null;
      setBanner(false);
      setAvailable(false);
    }
    if (mobileInstallAvailable(nav.userAgent, ios, native, false)) {
      window.addEventListener("beforeinstallprompt", offer);
      window.addEventListener("appinstalled", installed);
    }
    display.addEventListener?.("change", refresh);
    refresh();
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
      display.removeEventListener?.("change", refresh);
    };
  }, []);
  const dismiss = () => {
    try {
      sessionStorage.setItem(installDismissed, "1");
      if (never) localStorage.setItem(installOptOut, "1");
    } catch {}
    setBanner(false);
  };
  const manual = apple ? labels.apple : labels.other;
  async function start() {
    const browserPrompt = prompt.current;
    if (!available || !browserPrompt) return false;
    prompt.current = null;
    try {
      await browserPrompt.prompt();
      if ((await browserPrompt.userChoice).outcome === "accepted") {
        dismiss();
        setAvailable(false);
      }
      return true;
    } catch { return false; }
  }
  return <InstallContext.Provider value={{ available, manual, label: labels.install, start }}>
    {children}
    {banner && <aside className="install-app-reminder" aria-labelledby="install-app-title">
      <div className="install-app-heading">
        <strong id="install-app-title">{labels.title}</strong>
        <button type="button" className="icon-button" aria-label={labels.close} onClick={dismiss}><X size={18} /></button>
      </div>
      <p>{labels.description}</p>
      <ActionButton onClick={async () => { if (!await start()) setManualBanner(true); }}>
        <Download size={17} aria-hidden="true" />{labels.install}
      </ActionButton>
      {manualBanner && <p role="status">{manual}</p>}
      <label className="inline-preference-check">
        <input type="checkbox" checked={never} onChange={(event) => {
          const checked = event.currentTarget.checked;
          setNever(checked);
          try { if (checked) localStorage.setItem(installOptOut, "1"); else localStorage.removeItem(installOptOut); } catch {}
        }} /><span>{labels.never}</span>
      </label>
    </aside>}
  </InstallContext.Provider>;
}

export function InstallSettingsAction() {
  const { available, manual, label, start } = useContext(InstallContext);
  const [show, setShow] = useState(false);
  if (!available) return null;
  return <>
    <ActionButton onClick={async () => setShow(!await start())}>
      <Download size={17} aria-hidden="true" />{label}
    </ActionButton>
    {show && <p className="install-app-settings-help" role="status">{manual}</p>}
  </>;
}
