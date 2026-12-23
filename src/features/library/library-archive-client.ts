import type { ArchiveSelection } from "../../domain/library/archive-selection";

import { messages } from "../../shared/i18n/translations";

export type ArchiveTotals = { folders: number; trees: number; media: number };

async function request(action: string, body: BodyInit, contentType?: string) {
  const response = await fetch("/api/library-archive?action=" + action, {
    method: "POST",
    body,
    ...(contentType ? { headers: { "Content-Type": contentType } } : {}),
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string } | null;
    throw Error(data?.error || messages.couldNotCompleteTheOperation);
  }
  return response;
}
export async function readLibraryExport(selection: ArchiveSelection | null) {
  const response = await request("export", JSON.stringify(selection), "application/json");
  return new Uint8Array(await response.arrayBuffer());
}
export async function readLibraryFields(selection: ArchiveSelection | null) {
  return (await request("fields", JSON.stringify(selection), "application/json")).json() as Promise<
    [string, string, (string | null)?, boolean?][]
  >;
}
export async function uploadLibraryArchive(
  file: File,
  selection: ArchiveSelection | null,
): Promise<ArchiveTotals> {
  const body = new FormData();
  body.set("archive", file);
  body.set("selection", JSON.stringify(selection));
  body.set("matchFolders", "1");
  return (await request("import", body)).json() as Promise<ArchiveTotals>;
}
