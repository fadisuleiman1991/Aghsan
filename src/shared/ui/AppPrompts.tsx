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
import GroupedSelection, { type SelectionGroup } from "./GroupedSelection";
import ConfirmationContent, { type ConfirmationTone } from "./ConfirmationContent";
import { usePreferences } from "../../features/preferences/preferences";
import { messages } from "../i18n/translations";

type ConfirmDetails = {
  title?: string;
  recipient?: string;
  submitLabel?: string;
  tone?: ConfirmationTone;
  alternativeLabel?: string;
  selectionGroups?: SelectionGroup[];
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
  chooseGroups: (text: string, groups: SelectionGroup[], details?: ConfirmDetails) => Promise<string[] | null>;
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
  const [selected, setSelected] = useState<string[]>([]);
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
        setSelected([]);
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
  const chooseGroups = useCallback(async (text: string, groups: SelectionGroup[], details?: ConfirmDetails) => {
    const result = await requestResult(text, undefined, true, undefined, { ...details, selectionGroups: groups });
    return result === null ? null : JSON.parse(result) as string[];
  }, [requestResult]);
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
    <AppPromptContext.Provider value={{ confirmAction, chooseConfirmation, chooseGroups, requestText }}>
      {children}
      {request && (
        <Dialog
          ref={dialog}
          open
          className="modal app-prompt"
          data-selection-reset={request.details?.selectionGroups ? "" : undefined}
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
                <>{request.details?.recipient && (
                  <p className="confirmation-detail">
                    <bdi>{request.details.recipient}</bdi>
                  </p>
                )}
                {request.details?.selectionGroups && <GroupedSelection groups={request.details.selectionGroups} selected={selected}
                  onChange={setSelected} disclosureLabel={name=>t(messages.expandOrCollapse)+name}
                  emptyLabel={t(messages.tableColumnsEmptyCategory)}/>}</>
              }
              confirmLabel={request.details?.submitLabel ?? t(messages.appConfirmTitle)}
              cancelLabel={t(messages.cancel)}
              tone={request.details?.tone ?? (request.destructive ? "danger" : "primary")}
              alternatives={request.details?.alternativeLabel && (
                <button type="button" className="button" onClick={() => finish("alternative")}>
                  {request.details.alternativeLabel}
                </button>
              )}
              confirmDisabled={!!request.details?.selectionGroups && !selected.length}
              onConfirm={() => finish(request.details?.selectionGroups ? JSON.stringify(selected) : "")}
              onCancel={() => finish(null)}
            />
          )}
        </Dialog>
      )}
    </AppPromptContext.Provider>
  );
}
