"use client";
import { useEffect, useState } from "react";
import type { ShjLanguage, ShjToken } from "@speed-highlight/core";

function language(path: string): ShjLanguage | undefined {
  const ext = path.split(".").at(-1)?.toLowerCase();
  const formats: Record<string, ShjLanguage> = {
    ts: "ts",
    tsx: "ts",
    js: "js",
    jsx: "js",
    mjs: "js",
    cjs: "js",
    css: "css",
    scss: "css",
    json: "json",
    md: "md",
    sql: "sql",
    yaml: "yaml",
    yml: "yaml",
    xml: "xml",
    html: "html",
    htm: "html",
    csv: "csv",
    sh: "bash",
    toml: "toml",
    ini: "ini",
  };
  return ext ? formats[ext] : undefined;
}
type Fragment = { text: string; token?: ShjToken };

export default function CodeSyntax({
  source,
  path,
  name,
}: {
  source: string;
  path: string;
  name: string;
}) {
  const [highlighted, setHighlighted] = useState<{
    source: string;
    path: string;
    parts: Fragment[];
  }>();
  useEffect(() => {
    const lang = language(path);
    if (!lang || source.length > 120_000) return; // Avoid excessive DOM for large files.
    let stopped = false;
    void import("@speed-highlight/core")
      .then(async ({ tokenize }) => {
        const parts: Fragment[] = [];
        await tokenize(source, lang, (text, token) => parts.push({ text, token }));
        if (!stopped && parts.length <= 24_000 && parts.map((p) => p.text).join("") === source)
          setHighlighted({ source, path, parts });
      })
      .catch(() => {});
    return () => {
      stopped = true;
    };
  }, [source, path]);
  const parts =
    highlighted?.source === source && highlighted.path === path ? highlighted.parts : undefined;
  return (
    <pre
      aria-label={name}
      tabIndex={0}
      dir="ltr"
      className="code-file-source"
      data-operation-native
    >
      <code>
        {parts?.map(({ text, token }, i) =>
          token ? (
            <span key={i} data-code-token={token}>
              {text}
            </span>
          ) : (
            text
          ),
        ) ?? source}
      </code>
    </pre>
  );
}
