import type { LocalizedLibraryName } from "./localized-library-name";

export type LibraryTree = {
  id: string;
  owner: string;
  folder: string | null;
  type: string;
  name: string;
  localizedName?: LocalizedLibraryName;
  visibility: string;
  archived?: number;
  collaborationRole?: string | null;
  color?: string | null;
};
