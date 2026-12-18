/** Classifies the role in the project, independently of the extension/viewer. */
export function codeFileRole(path: string) {
  const name = path.split("/").at(-1) ?? "";
  if (path.startsWith("tests/") || /\.(test|spec)\.[jt]sx?$/.test(name)) return "tests";
  if (path.startsWith("docs/")) return "docs";
  if (path.startsWith("public/")) return "assets";
  if (path.startsWith("drizzle/") || path.startsWith("db/") || /\.sql$/i.test(name))
    return "database";
  if (
    /^(?:tsconfig|vite\.config|next\.config|package\.json)/.test(name) ||
    /\/(?:config|settings-store)\.[jt]sx?$/.test(path) ||
    path.includes("/preferences/")
  )
    return "settings";
  if (
    path.startsWith("app/api/") ||
    path.startsWith("app/mcp/") ||
    path.startsWith("src/application/")
  )
    return "server";
  if (path.startsWith("src/infrastructure/") || path.startsWith("worker/")) return "infrastructure";
  if (path.startsWith("src/domain/")) return "domain";
  if (path.startsWith("src/shared/")) return "shared";
  if (path.startsWith("scripts/")) return "tools";
  if (
    path.startsWith("app/") ||
    path.startsWith("src/workspace/") ||
    /\.(tsx|jsx|s?css)$/.test(name)
  )
    return "interface";
  if (path.startsWith("src/features/")) return "feature";
  return "other";
}

export function codeFilePreview(path: string): {
  kind: "text" | "image" | "pdf" | "word" | "sheet" | "audio" | "video" | "download";
  mime: string;
} {
  const ext = path.split("/").at(-1)?.split(".").at(-1)?.toLowerCase() ?? "";
  const images: Record<string, string> = {
    svg: "image/svg+xml",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    gif: "image/gif",
    webp: "image/webp",
    avif: "image/avif",
    ico: "image/x-icon",
  };
  if (Object.hasOwn(images, ext)) return { kind: "image", mime: images[ext] };
  switch (ext) {
    case "pdf":
      return { kind: "pdf", mime: "application/pdf" };
    case "docx":
      return {
        kind: "word",
        mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      };
    case "xlsx":
      return {
        kind: "sheet",
        mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      };
    case "mp3":
      return { kind: "audio", mime: "audio/mpeg" };
    case "wav":
      return { kind: "audio", mime: "audio/wav" };
    case "mp4":
      return { kind: "video", mime: "video/mp4" };
    case "webm":
      return { kind: "video", mime: "video/webm" };
  }
  if (/^(?:tsx?|jsx?|mjs|cjs|css|scss|sql|md|txt|json|ya?ml|html?|xml|csv|sh|toml|ini)$/.test(ext))
    return { kind: "text", mime: "text/plain; charset=utf-8" };
  return { kind: "download", mime: "application/octet-stream" };
}
