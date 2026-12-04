"use client";
import { translate as $tr } from "../preferences";
export async function api(path: string, body?: unknown, method = "POST") {
  const r = await fetch(path, {
    method: body === undefined ? "GET" : method,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const result: any = await r.json();
  if (!r.ok) throw Error(result.error || $tr("تعذّر تنفيذ العملية."));
  return result;
}
