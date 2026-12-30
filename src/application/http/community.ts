import {sqlFoldSearchText,sqlSearchQuery} from "../../infrastructure/cloudflare/search-sql";
import { termsRequired,isUnblocked,unblockedSql } from "../../infrastructure/cloudflare/moderation-safety";
import {usernameCandidate} from "../../shared/accounts/username";
import { validCommunityPhoto } from "../../shared/accounts/community-photo";
import { throttle } from "../accounts/account";
import {
  displayProfileKey,
  normalizeDisplayProfile,
} from "../../shared/accounts/display-profile";
import { communityText, type CommunityMessageKey } from "../../shared/i18n/community-copy";
import { accountAvailableSql, suspensionKey } from "../../infrastructure/cloudflare/account-access";
import {
  communityContactPrefix,
  communityPhotoKey,
  communityVisibilityKey,
} from "../../infrastructure/cloudflare/community-settings";
import { canWrite, db, fail, reply, safe, user } from "../../infrastructure/cloudflare/server";
import { messages } from "../../shared/i18n/translations";

const validId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);
const queryLimit = 25;
const inboxLimit = 100;
const messageLimit = 100;
const bodyLimit = 1200;
const prefixGlob = communityContactPrefix + "*";
type ChatMessage = { id: string; sender: string; text: string; at: number };
type Contact = {
  initiator: string;
  state: "pending" | "active" | "closed";
  messages: ChatMessage[];
};
type ProfileRow = { id: string; display: string | null; visible: number; photo: number };
const localizedFail = (key: CommunityMessageKey, language: string, status = 400) =>
  fail(communityText(key, language), status);
const langOf = (request: Request) => new URL(request.url).searchParams.get("lang") || "ar";
const parse = <T>(value: string | null | undefined): T | null => {
  try {
    return value ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
};
function person(row: ProfileRow) {
  const profile = normalizeDisplayProfile(parse(row.display));
  return (
    profile && {
      id: row.id,
      displayName: profile.primaryName,
      arabicName: profile.followLanguage ? profile.arabicName : "",
      photo: !!row.photo,
    }
  );
}
const profileSelect = `u.id, d.value AS display, v.value='true' AS visible, p.owner IS NOT NULL AS photo`;
const profileJoins = `LEFT JOIN user_preferences d ON d.owner=u.id AND d.key=?
  LEFT JOIN user_preferences v ON v.owner=u.id AND v.key=?
  LEFT JOIN user_preferences p ON p.owner=u.id AND p.key=?`;
const profileKeys = [displayProfileKey, communityVisibilityKey, communityPhotoKey];
// Keep the established display sort order; search uses the shared accent folding.
const fold = (value: string) =>
  `lower(replace(replace(replace(replace(${value},'Ä','ä'),'Ö','ö'),'Ü','ü'),'ẞ','ß'))`;
const primaryName = "coalesce(json_extract(d.value,'$.primaryName'),'')";
const arabicName = "coalesce(json_extract(d.value,'$.arabicName'),'')";

const pair = (first: string, second: string) => {
  const [owner, peer] = [first, second].sort();
  return { owner, key: communityContactPrefix + peer };
};
async function readProfile(id: string) {
  return db()
    .prepare(
      `SELECT ${profileSelect} FROM users u ${profileJoins}
    WHERE u.id=? AND ${accountAvailableSql}`,
    )
    .bind(...profileKeys, id, suspensionKey)
    .first<ProfileRow>();
}
async function readContact(first: string, second: string) {
  const { owner, key } = pair(first, second);
  return db()
    .prepare("SELECT value FROM user_preferences WHERE owner=? AND key=?")
    .bind(owner, key)
    .first<{ value: string }>();
}

export async function GET(request: Request) {
  const language = langOf(request);
  const account = await user(request);
  if (!canWrite(account)) return localizedFail("signIn", language, 401);
  const id = account!.id;
  const params = new URL(request.url).searchParams;
  if (params.has("photo")) {
    const target = params.get("photo");
    if (!validId(target)||!await isUnblocked(id,target)) return localizedFail("unavailable", language, 404);
    const value = await db()
      .prepare(
        `SELECT ${profileSelect}, p.value FROM users u ${profileJoins}
      WHERE u.id=? AND ${accountAvailableSql}`,
      )
      .bind(...profileKeys, target, suspensionKey)
      .first<ProfileRow & { value: string | null }>();
    if (!value?.value || (id !== target && (!value.visible || !person(value))))
      return localizedFail("unavailable", language, 404);
    return new Response(
      Uint8Array.from(atob(value.value), (char) => char.charCodeAt(0)),
      {
        headers: {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, no-store",
        },
      },
    );
  }
  if (params.has("q")) {
    const {query:q,folds}=sqlSearchQuery((params.get("q") || "").trim().slice(0,100));
    if ([...q].length < 2) return reply({ people: [] });
    const data = await db()
      .prepare(
        `SELECT ${profileSelect} FROM users u ${profileJoins}
      WHERE u.id<>? AND v.value='true' AND ${accountAvailableSql} AND ${unblockedSql("u.id","?")} AND CASE WHEN json_valid(d.value)
      THEN instr(${sqlFoldSearchText(primaryName)},?)>0
        OR (json_extract(d.value,'$.followLanguage')=1 AND instr(${sqlFoldSearchText(arabicName)},?)>0)
      ELSE 0 END
      ORDER BY ${fold(primaryName)},u.id LIMIT ?`,
      )
      .bind(...profileKeys, id, suspensionKey, id,id,folds,q,folds,q,queryLimit)
      .all<ProfileRow>();
    return reply({
      people: data.results.flatMap((row) => {
        const match = person(row);
        return match ? [match] : [];
      }),
    });
  }
  if (params.has("peer")) {
    const peer = params.get("peer");
    if (!validId(peer) || peer === id||!await isUnblocked(id,peer)) return localizedFail("unavailable", language, 404);
    const data = await readContact(id, peer);
    const contact = parse<Contact>(data?.value);
    const profile = await readProfile(peer);
    if (!contact || contact.state !== "active" || !profile)
      return localizedFail("unavailable", language, 404);
    return reply({
      messages: contact.messages.map(({ sender, ...message }) => ({
        ...message,
        mine: id === sender,
      })),
    });
  }
  if (params.get("inbox") === "1") {
    const contacts = await db()
      .prepare(
        `SELECT c.value,${profileSelect} FROM user_preferences c
      JOIN users u ON u.id=CASE WHEN c.owner=? THEN substr(c.key,?) ELSE c.owner END
      ${profileJoins}
      WHERE ((c.owner=? AND c.key GLOB ?) OR c.key=?) AND ${accountAvailableSql}
      AND ${unblockedSql("u.id","?")} AND CASE WHEN json_valid(c.value) THEN json_extract(c.value,'$.state')<>'closed' ELSE 0 END
      ORDER BY c.updated DESC LIMIT ?`,
      )
      .bind(
        id,
        communityContactPrefix.length + 1,
        ...profileKeys,
        id,
        prefixGlob,
        communityContactPrefix + id,
        suspensionKey,
        id, id,
        inboxLimit,
      )
      .all<ProfileRow & { value: string }>();
    return reply({
      contacts: contacts.results.flatMap((row) => {
        const profile = person(row);
        const record = parse<Contact>(row.value);
        return profile && record
          ? [
              {
                ...profile,
                photo: profile.photo && !!row.visible,
                state: record.state,
                outgoing: record.initiator === id,
              },
            ]
          : [];
      }),
    });
  }
  const [profile, handle] = await Promise.all([readProfile(id),db().prepare("SELECT username FROM users WHERE id=?").bind(id).first<{username:string|null}>()]);
  return reply({ visible: !!profile?.visible, photo: !!profile?.photo, ...(handle?.username?{username:handle.username}:{}) });
}

export async function POST(request: Request) {
  const language = langOf(request);
  const account = await user(request);
  if (!canWrite(account)) return localizedFail("signIn", language, 401);
  const id = account!.id;
  try {
    safe(request);
    const input = (await request.json()) as {
      action?: string;
      owner?: unknown;
      profile?: unknown;
      username?: unknown;
      enabled?: unknown;
      base64?: unknown;
      peer?: unknown;
      text?: unknown;
    };
    const now = Date.now();
    const prepareUpsert = (key: string, value: string) =>
      db()
        .prepare(
          `INSERT INTO user_preferences(owner,key,value,updated)
      VALUES (?,?,?,?) ON CONFLICT(owner,key) DO UPDATE SET value=excluded.value,updated=excluded.updated`,
        )
        .bind(id, key, value, now);
    const prepareRemove = (key: string) =>
      db().prepare("DELETE FROM user_preferences WHERE owner=? AND key=?").bind(id, key);

    const upsert = (key: string, value: string) => prepareUpsert(key, value).run();
    const remove = (key: string) => prepareRemove(key).run();
    if (input.action === "profile") {
      if(input.enabled===true||(typeof input.base64==="string")){const terms=await termsRequired(id);if(terms)return terms;}
      if (input.owner !== id) return localizedFail("unavailable", language, 409);
      const profile = normalizeDisplayProfile(input.profile);
      if (!profile) return localizedFail("nameRequired", language);
      if (input.enabled !== undefined && typeof input.enabled !== "boolean")
        return localizedFail("error", language);
      if (input.base64 !== undefined && input.base64 !== null && !validCommunityPhoto(input.base64))
        return localizedFail("photoError", language);
      const writes = [prepareUpsert(displayProfileKey, JSON.stringify(profile))];
      let username:string|null|undefined;
      if(input.username!==undefined){
        const candidate=usernameCandidate(input.username);
        if(!candidate.ok)return localizedFail(candidate.reason==="invalid"?"usernameInvalid":"usernameUnavailable",language,candidate.reason==="invalid"?400:409);
        username=candidate.username;
        await throttle("account-username:"+id,12);
        // DB unique index arbitrates simultaneous claims; the whole profile
        // transaction rolls back on conflict. Never query whose handle it is.
        writes.push(db().prepare("UPDATE users SET username=? WHERE id=?").bind(username,id));
      }
      if (input.base64 !== undefined) {
        await throttle("community-photo:" + id, 15);
        writes.push(
          input.base64 === null
            ? prepareRemove(communityPhotoKey)
            : prepareUpsert(communityPhotoKey, input.base64 as string),
        );
      }
      if (input.enabled !== undefined)
        writes.push(
          input.enabled
            ? prepareUpsert(communityVisibilityKey, "true")
            : prepareRemove(communityVisibilityKey),
        );
      await db().batch(writes);
      return reply({ ok: true, profile, ...(username!==undefined?{username}:{}) });
    }
    if (input.action === "visibility") {
      if(input.enabled===true){const terms=await termsRequired(id);if(terms)return terms;}
      if (typeof input.enabled !== "boolean") return localizedFail("error", language);
      const profile = await readProfile(id);
      if (input.enabled && (!profile || !person(profile)))
        return localizedFail("nameRequired", language);
      if (input.enabled) await upsert(communityVisibilityKey, "true");
      else await remove(communityVisibilityKey);
      return reply({ ok: true });
    }
    if (input.action === "photo") {
      if(typeof input.base64==="string"){const terms=await termsRequired(id);if(terms)return terms;}
      await throttle("community-photo:" + id, 15);
      const value = input.base64;
      if (value === null) {
        await remove(communityPhotoKey);
        return reply({ ok: true });
      }
      if (!validCommunityPhoto(value)) return localizedFail("photoError", language);
      await upsert(communityPhotoKey, value);
      return reply({ ok: true });
    }

    const peer = input.peer;
    if (
      !validId(peer) ||
      peer === id ||
      !["request", "accept", "decline", "close", "message"].includes(input.action ?? "")
    )
      return localizedFail("unavailable", language, 404);
    const blockingAction=["request","accept","message"].includes(input.action??"");
    if(blockingAction){const terms=await termsRequired(id);if(terms)return terms;if(!await isUnblocked(id,peer))return localizedFail("unavailable",language,404);}
    const { owner, key } = pair(id, peer);
    const existing = await readContact(id, peer);
    const contact = parse<Contact>(existing?.value);
    const peerProfile = await readProfile(peer);
    if (!peerProfile || !person(peerProfile)) return localizedFail("unavailable", language, 404);
    if (input.action === "request") {
      const self = await readProfile(id);
      if (!peerProfile.visible || !self?.visible || !person(self))
        return localizedFail("unavailable", language, 404);
      if (contact?.state === "pending" || contact?.state === "active") return reply({ ok: true });
      if (existing) return localizedFail("unavailable", language, 409);
      await throttle("community-request:" + id, 10);
      await db()
        .prepare(
          `INSERT INTO user_preferences(owner,key,value,updated)
        SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM user_preferences WHERE key=? AND owner IN (?,?) AND value='true')=2
        AND ${unblockedSql("?8","?9")} ON CONFLICT(owner,key) DO NOTHING`,
        )
        .bind(
          owner,
          key,
          JSON.stringify({ initiator: id, state: "pending", messages: [] } satisfies Contact),
          now,
          communityVisibilityKey,
          id,
          peer,id,peer,
        )
        .run();
      if(!await isUnblocked(id,peer))return localizedFail("unavailable",language,404);
      return reply({ ok: true });
    }
    if (!existing || !contact || contact.state === "closed")
      return localizedFail("unavailable", language, 404);
    if (input.action === "accept" || input.action === "decline") {
      if (contact.state !== "pending" || contact.initiator === id)
        return localizedFail("unavailable", language, 403);
      if (input.action === "accept" && !peerProfile.visible)
        return localizedFail("unavailable", language, 403);
      contact.state = input.action === "accept" ? "active" : "closed";
    } else if (input.action === "close") {
      contact.state = "closed";
    } else {
      const text = typeof input.text === "string" ? input.text.trim() : "";
      if (contact.state !== "active") return localizedFail("unavailable", language, 403);
      if (!text || text.length > bodyLimit) return localizedFail("error", language);
      await throttle("community-message:" + id, 40);
      contact.messages = [
        ...contact.messages,
        { id: crypto.randomUUID(), sender: id, text, at: now },
      ].slice(-messageLimit);
    }
    if (contact.state === "closed") contact.messages = [];
    const visibilityGuard = input.action === "accept";
    const result = await db()
      .prepare(
        "UPDATE user_preferences SET value=?,updated=? WHERE owner=? AND key=? AND value=?" +
          (blockingAction?` AND ${unblockedSql("?6","?7")}`: "") +
          (visibilityGuard
            ? " AND (SELECT COUNT(*) FROM user_preferences WHERE key=? AND owner IN (?,?) AND value='true')=2"
            : ""),
      )
      .bind(
        JSON.stringify(contact),
        now,
        owner,
        key,
        existing.value,
        ...(blockingAction?[id,peer]:[]),
        ...(visibilityGuard ? [communityVisibilityKey, id, peer] : []),
      )
      .run();
    return result.meta.changes ? reply({ ok: true }) : localizedFail("updated", language, 409);
  } catch (error) {
    if(error instanceof Error&&/UNIQUE constraint failed: users\.username/i.test(error.message))return localizedFail("usernameUnavailable",language,409);
    return error instanceof Error && error.message === messages.tooManyAttempts
      ? localizedFail("rate", language, 429)
      : localizedFail("error", language);
  }
}
