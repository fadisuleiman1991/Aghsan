export type LibraryTree = {
  id: string;
  owner: string;
  folder: string | null;
  type: string;
  name: string;
  visibility: string;
  color?: string | null;
};

export type LibraryTreeSummary = LibraryTree & {
  version: number;
  pending: number;
  updated: number;
};

export type LibraryTreeType = {
  id: string;
  name: string;
  icon: string;
  color: string;
  semantics: string;
  owner?: string;
};
