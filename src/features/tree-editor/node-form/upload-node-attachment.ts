import { maxMediaBytes } from "../../../shared/files/media-kind";
import { messages } from "../../../shared/i18n/translations";

export async function uploadNodeAttachment(
  file: File,
  send: typeof fetch = fetch,
): Promise<string> {
  if (!file.size) throw new Error(messages.chooseAttachment);
  if (file.size > maxMediaBytes) throw new Error(messages.attachmentTooLarge);

  const body = new FormData();
  body.append("file", file);
  let response: Response;
  try {
    response = await send("/api/media", { method: "POST", body });
  } catch {
    throw new Error(messages.nodeAttachmentUploadFailed);
  }
  if (response.status === 413) throw new Error(messages.attachmentTooLarge);
  if (response.status === 401) throw new Error(messages.pleaseLogIn);
  if (response.status === 403) throw new Error(messages.notAllowed);

  // The host can return an empty or HTML response before the request reaches
  // the app. Never replace the actual failure with a JSON parser exception.
  const data = (await response.json().catch(() => null)) as {
    url?: unknown;
    error?: unknown;
  } | null;
  if (
    !response.ok ||
    typeof data?.url !== "string" ||
    !/^\/api\/media\?id=[a-f0-9-]{36}$/.test(data.url)
  ) {
    const knownError = [
      messages.chooseAttachment,
      messages.nodeAttachmentStorageUnavailable,
      messages.nodeAttachmentStorageNotConfigured,
      messages.nodeAttachmentRecordUnavailable,
    ].find((message) => message === data?.error);
    if (knownError) throw new Error(knownError);
    throw new Error(messages.nodeAttachmentUploadFailed);
  }
  return data.url;
}
