"use client";
import { messages } from "../../shared/i18n/translations";
export async function api(path: string, body?: unknown, method = "POST", signal?: AbortSignal) {
  const r = await fetch(path, {
    method: body === undefined ? "GET" : method,
    signal,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => {
    throw Error(messages.couldNotCompleteTheOperation);
  });
  const result: any = await r.json().catch(() => {
    throw Error(messages.couldNotCompleteTheOperation);
  });
  if (!r.ok) {
    throw Error(
      typeof result?.error === "string" && result.error
        ? result.error
        : messages.couldNotCompleteTheOperation,
    );
  }
  return result;
}
