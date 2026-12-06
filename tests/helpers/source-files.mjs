import { readdirSync } from "node:fs";
import { join } from "node:path";

export function sourceFiles(root) {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const file = join(root, entry.name);
    return entry.isDirectory() ? sourceFiles(file) : [file];
  });
}
