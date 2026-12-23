"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Dialog, { suspendCallerDialog } from "./Dialog";
import NameField from "./NameField";
import ConfirmationContent, { type ConfirmationTone } from "./ConfirmationContent";
import { usePreferences } from "../../features/preferences/preferences";
import { messages } from "../i18n/translations";

type ConfirmDetails = {
  title?: string;
  recipient?: string;
  submitLabel?: string;
  tone?: ConfirmationTone;
  alternativeLabel?: string;
};
type Request = {
  details?: ConfirmDetails;
  text: string;
  initial?: string;
  fieldLabel?: string;
  destructive?: boolean;
  resume?: () => void;
  resolve: (value: string | null) => void;
};
type Prompts = {
  confirmAction: (
    text: string,
    destructive?: boolean,
    details?: ConfirmDetails,
  ) => Promise<boolean>;
  chooseConfirmation: (
    text: string, details: ConfirmDetails,
  ) => Promise<"confirm" | "alternative" | null>;
  requestText: (title: string, initial: string, fieldLabel: string) => Promise<string | null>;
};
export const AppPromptContext = createContext<Prompts | null>(null);
export function useAppPrompts() {
  const value = useContext(AppPromptContext);
  if (!value) throw Error("App prompts provider missing");
  return value;
}

export function AppPrompts({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const [request, setRequest] = useState<Request | null>(null);
  const [value, setValue] = useState("");
  const pending = useRef<Request | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const requestResult = useCallback(
    (
      text: string,
      initial?: string,
      destructive?: boolean,
      fieldLabel?: string,
      details?: ConfirmDetails,
    ) => {
      if (pending.current) return Promise.resolve(null);
      return new Promise<string | null>((resolve) => {
        const next = {
          text,
          initial,
          fieldLabel,
          destructive,
          details,
          resolve,
          resume: typeof document === "undefined" ? undefined : suspendCallerDialog(document),
        };
        pending.current = next;
        setValue(initial ?? "");
        setRequest(next);
      });
    },
    [],
  );
  const confirmAction = useCallback(
    async (text: string, destructive?: boolean, details?: ConfirmDetails) =>
      (await requestResult(text, undefined, destructive, undefined, details)) !== null,
    [requestResult],
  );
  const chooseConfirmation = useCallback(
    async (text: string, details: ConfirmDetails) => {
      const result = await requestResult(text, undefined, true, undefined, details);
      return result === null ? null : result === "alternative" ? "alternative" : "confirm";
    },
    [requestResult],
  );
  const requestText = useCallback(
    (title: string, initial: string, fieldLabel: string) =>
      requestResult(title, initial, false, fieldLabel),
    [requestResult],
  );
  useEffect(
    () => () => {
      pending.current?.resolve(null);
      pending.current = null;
    },
    [],
  );
  function finish(result: string | null) {
    const current = pending.current;
    pending.current = null;
    dialog.current?.close();
    current?.resume?.();
    setRequest(null);
    current?.resolve(result);
  }
  const editing = request?.initial !== undefined;
  return (
    <AppPromptContext.Provider value={{ confirmAction, chooseConfirmation, requestText }}>
      {children}
      {request && (
        <Dialog
          ref={dialog}
          open
          className="modal app-prompt"
          title={editing ? request.text : (request.details?.title ?? t(messages.appConfirmTitle))}
          onCloseRequest={() => finish(null)}
        >
          {editing ? (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (value.trim()) finish(value.trim());
              }}
            >
              <NameField
                label={request.fieldLabel || request.text}
                autoFocus
                value={value}
                onChange={(event) => setValue(event.target.value)}
              />
              <button type="submit" className="button primary full" disabled={!value.trim()}>
                {t(messages.save)}
              </button>
            </form>
          ) : (
            <ConfirmationContent
              question={request.text}
              details={
                request.details?.recipient && (
                  <p className="confirmation-detail">
                    <bdi>{request.details.recipient}</bdi>
                  </p>
                )
              }
              confirmLabel={request.details?.submitLabel ?? t(messages.appConfirmTitle)}
              cancelLabel={t(messages.cancel)}
              tone={request.details?.tone ?? (request.destructive ? "danger" : "primary")}
              alternatives={request.details?.alternativeLabel && (
                <button type="button" className="button" onClick={() => finish("alternative")}>
                  {request.details.alternativeLabel}
                </button>
              )}
              onConfirm={() => finish("")}
              onCancel={() => finish(null)}
            />
          )}
        </Dialog>
      )}
    </AppPromptContext.Provider>
  );
}
