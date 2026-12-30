"use client";
import {
  Check,
  LogOut,
  MailPlus,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import ModerationControls from "./ModerationControls";
import { useWorkspace } from "../../../workspace/context";
import ActionButton from "../../../shared/ui/ActionButton";
import {foldSearchText} from "../../../domain/filtering/search-text";
import SearchField from "../../../shared/ui/SearchField";
import { useAppPrompts } from "../../../shared/ui/AppPrompts";
import { communityText } from "../../../shared/i18n/community-copy";
import {
  communityApi,
  communityName,
  communityPhotoUrl,
  type CommunityContact,
  type CommunityMessage,
  type CommunityPerson,
} from "../community-browser";

export default function CommunityDirectory() {
  const { language, user } = useWorkspace();
  const t = (key: Parameters<typeof communityText>[0]) => communityText(key, language);
  const { confirmAction } = useAppPrompts();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CommunityPerson[] | null>(null);
  const [contacts, setContacts] = useState<CommunityContact[]>([]);
  const [peer, setPeer] = useState<string | null>(null);
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [visible, setVisible] = useState<boolean | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const eligible = !!user && !user.must_change;

  useEffect(() => {
    if (!eligible) return;
    let current = true;
    void communityApi(language)
      .then((result) => {
        if (current) setVisible(result.visible === true);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [eligible, user?.id, language]);

  useEffect(() => {
    if (!eligible) return;
    let current = true;
    async function refresh() {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      try {
        const result = await communityApi(language, { inbox: "1" });
        if (!current) return;
        setContacts(result.contacts);
        if (
          !peer ||
          !result.contacts.some(
            (item: CommunityContact) => item.id === peer && item.state === "active",
          )
        ) {
          if (peer) {
            setPeer(null);
            setMessages([]);
          }
          return;
        }
        const conversation = await communityApi(language, { peer });
        if (current) setMessages(conversation.messages);
      } catch {
        if (current) setError(communityText("error", language));
      }
    }
    void refresh();
    const timer = setInterval(refresh, 15000);
    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [eligible, user?.id, language, peer]);

  function openConversation(id: string) {
    setPeer(id);
    setMessages([]);
    setDraft("");
  }
  async function search() {
    if (working || [...foldSearchText(query.trim())].length < 2) return;
    setWorking(true);
    setError("");
    try {
      const result = await communityApi(language, { q: query.trim() });
      setResults(result.people);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t("error"));
    } finally {
      setWorking(false);
    }
  }
  async function refresh() {
    const result = await communityApi(language, { inbox: "1" });
    setContacts(result.contacts);
    if (
      peer &&
      result.contacts.some((item: CommunityContact) => item.id === peer && item.state === "active")
    ) {
      const conversation = await communityApi(language, { peer });
      setMessages(conversation.messages);
    } else if (peer) {
      setPeer(null);
      setMessages([]);
      setDraft("");
    }
  }
  async function manage(
    action: "request" | "accept" | "decline" | "close" | "message",
    person: string,
  ) {
    if (working) return;
    if (
      action === "close" &&
      contacts.find((item) => item.id === person)?.state === "active" &&
      !(await confirmAction(t("confirmEnd"), true))
    )
      return;
    setWorking(true);
    setError("");
    try {
      await communityApi(
        language,
        {},
        { action, peer: person, text: action === "message" ? draft : undefined },
      );
      if (action === "message") setDraft("");
      await refresh();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t("error"));
    } finally {
      setWorking(false);
    }
  }
  function blocked(person:string){setResults(old=>old?.filter(x=>x.id!==person)??null);setContacts(old=>old.filter(x=>x.id!==person));if(peer===person){setPeer(null);setMessages([]);setDraft("");}}
  const portrait = (person: CommunityPerson) => (
    <span className="community-avatar" aria-hidden="true">
      {person.photo ? <img src={communityPhotoUrl(person.id)} alt="" /> : <UserRound size={17} />}
    </span>
  );
  if (!eligible) return null;
  const active = contacts.find((item) => item.id === peer && item.state === "active");
  return (
    <div className="community-directory">
      {visible === false && <small className="muted" role="status">{t("profileHidden")}</small>}
      <form
        className="community-search"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <SearchField value={query} onValueChange={setQuery} label={t("search")} placeholder={t("searchHint")}
          clearLabel={t("clearSearch")} maxLength={100} type="search" />
        <ActionButton
          type="submit"
          className="button"
          disabled={working || [...foldSearchText(query.trim())].length < 2}
        >
          <Search size={16} aria-hidden="true" />
          {t("search")}
        </ActionButton>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {results?.length === 0 && <p role="status">{t("noPeople")}</p>}
      {!!results?.length && (
        <ul className="community-person-list">
          {results.map((person) => (
            <li key={person.id}>
              {portrait(person)}
              <bdi>{communityName(person, language)}</bdi>
              <ModerationControls kind="user" target={person.id} onBlocked={()=>blocked(person.id)}/>
              {!contacts.some((item) => item.id === person.id) && (
                <ActionButton
                  className="button"
                  disabled={working || !visible}
                  onClick={() => void manage("request", person.id)}
                >
                  <MailPlus size={16} aria-hidden="true" />
                  {t("request")}
                </ActionButton>
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="community-subheading">
        <h3>{t("connections")}</h3>
        <ActionButton
          type="button"
          className="button"
          disabled={working}
          onClick={() => {
            setError("");
            void refresh().catch(() => setError(t("error")));
          }}
        >
          <RefreshCw size={16} aria-hidden="true" />
          {t("refresh")}
        </ActionButton>
      </div>
      {!contacts.length && <p>{t("noConnections")}</p>}
      {!!contacts.length && (
        <ul className="community-person-list">
          {contacts.map((person) => (
            <li key={person.id}>
              {portrait(person)}
              <bdi>{communityName(person, language)}</bdi>
              <ModerationControls kind="user" target={person.id} onBlocked={()=>blocked(person.id)}/>
              {person.state === "active" ? (
                <>
                  <ActionButton
                    className="button"
                    disabled={working}
                    aria-expanded={peer === person.id}
                    onClick={() =>
                      peer === person.id ? setPeer(null) : openConversation(person.id)
                    }
                  >
                    <MessageCircle size={16} aria-hidden="true" />
                    {t("open")}
                  </ActionButton>
                  <ActionButton
                    className="button"
                    disabled={working}
                    onClick={() => void manage("close", person.id)}
                  >
                    <LogOut size={15} aria-hidden="true" />
                    {t("end")}
                  </ActionButton>
                </>
              ) : (
                <>
                  <small>{t(person.outgoing ? "pendingSent" : "pendingReceived")}</small>
                  {!person.outgoing && (
                    <ActionButton
                      className="button"
                      disabled={working}
                      onClick={() => void manage("accept", person.id)}
                    >
                      <Check size={16} aria-hidden="true" />
                      {t("accept")}
                    </ActionButton>
                  )}
                  <ActionButton
                    className="button"
                    disabled={working}
                    onClick={() => void manage(person.outgoing ? "close" : "decline", person.id)}
                  >
                    <X size={15} aria-hidden="true" />
                    {t(person.outgoing ? "cancel" : "decline")}
                  </ActionButton>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {active && (
        <section className="community-conversation" aria-label={communityName(active, language)}>
          <h3>
            <bdi>{communityName(active, language)}</bdi>
          </h3>
          {messages.length ? (
            <ol className="community-messages" role="log">
              {messages.map((item) => (
                <li key={item.id} data-mine={item.mine || undefined}>
                  <div>
                    <bdi>{item.text}</bdi>
                  </div>
                  <time dateTime={new Date(item.at).toISOString()}>
                    {new Intl.DateTimeFormat(language, {
                      dateStyle: "short",
                      timeStyle: "short",
                    }).format(item.at)}
                  </time>
                </li>
              ))}
            </ol>
          ) : (
            <p>{t("noMessages")}</p>
          )}
          <form
            className="community-search"
            onSubmit={(event) => {
              event.preventDefault();
              void manage("message", active.id);
            }}
          >
            <textarea
              value={draft}
              aria-label={t("message")}
              placeholder={t("message")}
              rows={2}
              maxLength={1200}
              onChange={(event) => setDraft(event.target.value)}
            />
            <ActionButton
              type="submit"
              className="button primary"
              disabled={working || !draft.trim()}
            >
              <Send size={16} aria-hidden="true" />
              {t("send")}
            </ActionButton>
          </form>
        </section>
      )}
    </div>
  );
}
