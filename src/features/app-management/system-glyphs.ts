import {
  Archive, ArrowLeftRight, Bookmark, ChartNoAxesColumn, Clipboard, CodeXml, Copy, CopyPlus,
  Download, Ellipsis, FileCode2, Folder, FolderTree, GitBranch, Image, Info,
  Languages, LayoutGrid, ListChecks, ListTree, Maximize, MessageSquare, Network, Palette,
  PanelLeft, PanelsTopLeft, PanelTop, Pencil, Plus, Presentation, Redo2,
  Save, Scissors, Search, Settings, SlidersHorizontal, Sparkles, Star, Table2,
  Trash2, Undo2, Upload, User, type LucideIcon,
} from "lucide-react";
import { desktopMenuIcons, desktopMenuSections } from "../../workspace/components/desktop-menu-icons";

export const systemGlyphs: Readonly<Record<string,LucideIcon>> = {
  Archive, ArrowLeftRight, Bookmark, ChartNoAxesColumn, Clipboard, CodeXml, Copy, CopyPlus,
  Download, Ellipsis, FileCode2, Folder, FolderTree, GitBranch, Image, Info,
  Languages, LayoutGrid, ListChecks, ListTree, Maximize, MessageSquare, Network, Palette,
  PanelLeft, PanelsTopLeft, PanelTop, Pencil, Plus, Presentation, Redo2,
  Save, Scissors, Search, Settings, SlidersHorizontal, Sparkles, Star, Table2,
  Trash2, Undo2, Upload, User,
  ...Object.fromEntries(Object.entries(desktopMenuSections).map(([id, title]) =>
    ["desktop-menu-" + id, desktopMenuIcons[title]])),
};
