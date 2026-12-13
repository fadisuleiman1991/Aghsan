import {
  Archive, ArrowUp, BookOpen, Bookmark, ChartNoAxesColumnIncreasing, CheckSquare, ChevronsUpDown,
  ClipboardPaste, Copy, Ellipsis, FileDown, FilePlus2, FileText, Filter, FolderPlus, Folders,
  GitBranch, Globe, GraduationCap, House, Keyboard, Languages, LayoutGrid, ListChecks, ListTree,
  Link2, Lock, LogIn, LogOut, Maximize, Monitor, Network, Palette, PanelsTopLeft, Pencil, Plus, Redo2,
  RotateCcw, Save, Scissors, Search, Settings, Shapes, Share2, Shield, Sparkles, Square, Star, X,
  Table2, Presentation, Trash2, Undo2, Upload, UserRound, Users, WandSparkles, type LucideIcon,
} from "lucide-react";
import { messages as m } from "../../shared/i18n/translations";

export const desktopMenuIcons: Record<string, LucideIcon> = {
  [m.nodeAttachment]: FileText, [m.desktopEdit]: Pencil,
  [m.desktopView]: PanelsTopLeft, [m.desktopTools]: Shapes, [m.workspaceSettings]: Settings,
  [m.desktopHelp]: BookOpen, [m.newTree]: FilePlus2, [m.newFolder]: FolderPlus,
  [m.saveChanges]: Save, [m.saveAsPrivateCopy]: Copy, [m.saveACopyUsingCurrentFilters]: Filter,
  [m.import]: Upload, [m.importAsANewTree]: FilePlus2, [m.desktopImportIntoTree]: Upload,
  [m.export]: FileDown, [m.exportManagementTree]: FileDown, [m.exportSelectedTrees]: ListChecks,
  [m.exportAllTrees]: Archive, [m.home]: House, [m.shareTree]: Share2, [m.makePrivate]: Lock,
  [m.publishPublicly]: Globe, [m.requestPublication]: Globe,
  [m.undo]: Undo2, [m.redo]: Redo2, [m.cutBranch]: Scissors, [m.copyBranch]: Copy,
  [m.desktopPaste]: ClipboardPaste, [m.desktopDuplicate]: Copy, [m.addNode]: Plus,
  [m.addBranch]: GitBranch, [m.addSibling]: Plus, [m.editNode]: Pencil,
  [m.desktopNodeDelete]: Trash2, [m.nodeOperations]: Ellipsis, [m.treeProperties]: ListTree, [m.nodeLevels]: ListTree,
  [m.nodeShortcutDisplay]: Link2, [m.rename]: Pencil, [m.desktopTreeSettings]: Settings, [m.systemEditPositions]: PanelsTopLeft,
  [m.selectAll]: CheckSquare, [m.clearSelection]: Square, [m.tree]: Network,
  [m.grid]: LayoutGrid, [m.table]: Table2, [m.slides]: Presentation, [m.previousLevel]: ArrowUp,
  [m.desktopExpandCollapse]: ChevronsUpDown, [m.cardsPerRow]: LayoutGrid,
  [m.desktopViewFormat]: PanelsTopLeft, [m.slideAndGridCardFaces]: PanelsTopLeft,
  [m.searchNodes]: Search, [m.filterOptions]: Filter, [m.favoriteNodes]: Star,
  [m.savedViews]: Bookmark, [m.dataTranslationReview]: Languages,
  [m.dataTranslationReviewReport]: FileText, [m.dataTranslationReviewOff]: X, [m.enterViewFullscreen]: Maximize,
  [m.quizResult]: ChartNoAxesColumnIncreasing, [m.taskProgress]: ChartNoAxesColumnIncreasing,
  [m.dataAssistant]: WandSparkles, [m.advancedManagementTrees]: GitBranch,
  [m.manageTypes]: Shapes, [m.publicationRequests]: Shield, [m.backupAndRestore]: Archive,
  [m.desktopSettingsOpen]: Settings, [m.interfaceTheme]: Palette, [m.languageSettings]: Languages,
  [m.interfaceAnimations]: Sparkles, [m.automaticFollowingDeviceSettings]: Monitor,
  [m.turnAnimationsOff]: Square, [m.groupTreesBy]: ListTree, [m.folders]: Folders,
  [m.type]: Shapes, [m.visibility]: Globe, [m.manageShortcuts]: Keyboard,
  [m.draftsOnThisDevice]: FileText, [m.resetPreferencesToDefaults]: RotateCcw,
  [m.accountSettings]: UserRound, [m.adminManageUsers]: Users, [m.logOut]: LogOut, [m.logIn]: LogIn,
  [m.trainingTour]: GraduationCap, [m.userGuide]: BookOpen, [m.privacyPolicy]: Shield,
  [m.requestAccountDeletion]: Trash2,
};

// The real menubar and its representation in the Interface Tree share these sections.
export const desktopMenuSections = {
  file: m.nodeAttachment,
  edit: m.desktopEdit,
  view: m.desktopView,
  tools: m.desktopTools,
  settings: m.workspaceSettings,
  help: m.desktopHelp,
} as const;
