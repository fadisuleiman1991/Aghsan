import { libraryName, type LocalizedLibraryName } from "./localized-library-name";
import { messages } from "../../shared/i18n/translations";
import {dataColors} from '../../shared/theme/colors';
export type LibraryFolder = {
  id: string;
  owner?: string;
  parent: string | null;
  name: string;
  localizedName?: LocalizedLibraryName;
  color: string;
  sort_order: number;
  archived?: number;
};
export const folderColor = dataColors.node;
export const folderSiblings = (
  folders: LibraryFolder[],
  parent: string | null,
) =>
  folders
    .filter((f) => f.parent === parent)
    .sort((a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id));
export function folderDescendants(folders: LibraryFolder[], id: string) {
  const result = new Set<string>(),
    stack = [id];
  const byParent = new Map<string, LibraryFolder[]>();
  for (const f of folders)
    if (f.parent) {
      const list = byParent.get(f.parent) || [];
      list.push(f);
      byParent.set(f.parent, list);
    }
  while (stack.length) {
    const current = stack.pop()!;
    if (result.has(current)) continue;
    result.add(current);
    for (const f of byParent.get(current) || []) stack.push(f.id);
  }
  return result;
}
export function folderPath(folders: LibraryFolder[], id: string, language?: string) {
  const byId = new Map(folders.map((f) => [f.id, f])),
    parts: string[] = [],
    seen = new Set<string>();
  let f = byId.get(id);
  while (f && !seen.has(f.id)) {
    seen.add(f.id);
    parts.unshift(language ? libraryName(f, language) : f.name);
    f = f.parent ? byId.get(f.parent) : undefined;
  }
  return parts.join(" / ");
}
export function planFolderChange(current: LibraryFolder[], command: any) {
  const folders = structuredClone(current),
    action = command.action;
  let item = folders.find((f) => f.id === command.id),
    deleted: LibraryFolder | undefined;
  const normalize = (
    parent: string | null,
    items = folderSiblings(folders, parent),
  ) =>
    items.forEach((f, i) => {
      f.parent = parent;
      f.sort_order = i;
    });
  const validateParent = (parent: string | null, id?: string) => {
    if (parent && !folders.some((f) => f.id === parent))
      throw Error(messages.parentFolderNotFound);
    if (id && parent && folderDescendants(folders, id).has(parent))
      throw Error(messages.aFolderCannotBeMovedIntoItself);
  };
  if (
    action === "folder" ||
    action === "updateFolder" ||
    action === "renameFolder"
  ) {
    if (action !== "folder" && !item) throw Error(messages.folderNotFound);
    if (
      typeof command.name !== "string" ||
      !command.name.trim() ||
      command.name.trim().length > 200
    )
      throw Error(messages.aFolderNameIsRequired);
    const color =
      command.color === undefined ? item?.color || folderColor : command.color;
    if (typeof color !== "string" || !/^#[a-f0-9]{6}$/i.test(color))
      throw Error(messages.invalidFolderColor);
    const parent =
      action === "renameFolder" ? item!.parent : command.parent || null;
    validateParent(parent, item?.id);
    if (action === "folder") {
      item = {
        id: crypto.randomUUID(),
        parent,
        name: command.name.trim(),
        color,
        sort_order: 0,
      };
      folders.push(item);
    }
    const oldParent = item!.parent;
    item!.name = command.name.trim();
    item!.color = color;
    const siblings = folderSiblings(folders, parent).filter(
      (f) => f.id !== item!.id,
    );
    let position =
      command.position === undefined
        ? parent === oldParent && action !== "folder"
          ? item!.sort_order
          : siblings.length
        : Number(command.position);
    if (
      !Number.isInteger(position) ||
      position < 0 ||
      position > siblings.length
    )
      throw Error(messages.invalidFolderPosition);
    siblings.splice(position, 0, item!);
    normalize(parent, siblings);
    if (oldParent !== parent) normalize(oldParent);
  } else if (action === "reorderFolder") {
    if (!item) throw Error(messages.folderNotFound);
    if (command.direction !== -1 && command.direction !== 1)
      throw Error(messages.invalidReorderDirection);
    const siblings = folderSiblings(folders, item.parent),
      index = siblings.findIndex((f) => f.id === item!.id),
      next = index + command.direction;
    if (next >= 0 && next < siblings.length)
      [siblings[index], siblings[next]] = [siblings[next], siblings[index]];
    normalize(item.parent, siblings);
  } else if (action === "deleteFolder") {
    if (!item) throw Error(messages.folderNotFound);
    deleted = { ...item };
    const lifted = folderSiblings(folders, item.id),
      siblings = folderSiblings(folders, item.parent).flatMap((f) =>
        f.id === item!.id ? lifted : [f],
      );
    folders.splice(
      folders.findIndex((f) => f.id === item!.id),
      1,
    );
    normalize(item.parent, siblings);
  } else throw Error(messages.invalidOperation);
  return { folders, deleted, id: item!.id };
}
