/** Existing limit for ordinary authenticated JSON requests (18 MB decimal). */
export const jsonRequestMaxBytes = 18_000_000;

/** Keep the legacy error messages but distinguish a byte limit from invalid JSON. */
export class BoundedJSONError extends Error {
  constructor(message: string, readonly reason: "limit" | "invalid") {
    super(message);
  }
}

/** Read a bounded UTF-8 JSON stream without trusting Content-Length. */
export async function boundedJSON(message: Request | Response, maximum: number): Promise<unknown> {
  if (Number(message.headers.get("content-length")) > maximum)
    throw new BoundedJSONError("body limit", "limit");
  if (!message.body) throw new BoundedJSONError("body limit", "invalid");
  const reader = message.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let json = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maximum) throw new BoundedJSONError("body limit", "limit");
      json += decoder.decode(value, { stream: true });
    }
    return JSON.parse(json + decoder.decode());
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw new BoundedJSONError("invalid JSON body", error instanceof BoundedJSONError && error.reason === "limit" ? "limit" : "invalid");
  } finally {
    reader.releaseLock();
  }
}
