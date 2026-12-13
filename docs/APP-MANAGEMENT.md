# Advanced management trees

Open Settings → Advanced management trees. The existing Main library tree
continues using the advanced library service. Interface, Settings and
operations, and Code are separate, genuine workspace tree models with stable
system nodes and the regular outline, table, grid, slides and search components.
They never write to the user's content trees.

- **Interface:** nested app components with description and icons. Select a
  linked toolbar group or tool to change its ordering/visibility. Each editor
  stages changes until the regular toolbar Save action, with Undo and Redo
  (including keyboard shortcuts). Drag uses the shared carried-row/card
  preview and rejects placements that the interface cannot use. The normal
  and compact profiles are selected in the arrangement options dialog;
  essential controls cannot be removed.
- **Settings and operations:** select an editable leaf to change its actual
  preference or its keyboard shortcut. Read-only nodes document behavior,
  icons and shortcuts, including operations whose controls are not configurable.
- **Code:** published source paths are generated during framework builds.
  Files have a read-only role (such as interface, infrastructure, shared, or
  tests) and extension, both read-only finite options with multiselect filters. Site administrators
  can view highlighted source, images, paged PDFs, Word text, and a bounded
  spreadsheet preview. Other archived types can be downloaded. Only exact
  allowlisted entries can be fetched. Non-code assets are limited to the app
  icon and authored, publicly distributed examples under `public/examples/`.
  Local files, secrets, runtime data and build internals are excluded. The
  protected source archive is not included in public client data.

Ordinary tree attachments use the same in-app viewer without gaining source
access. They retain the existing media permissions and support safe previews
for uploaded images, PDF, Office documents and supported text formats, with
download for other formats. Word and spreadsheet previews are bounded.

The training workspace is separate and disposable. Its lessons are split into
chapters, with previous/next/skip controls and both step and chapter navigation.
Exit returns directly to the prior workspace, without reopening Settings.

## Archive and account operations

The Main Library table includes a read-only Archive column. Archiving an
owned tree or folder is reversible and does not grant, remove or change
sharing rights. A folder's descendants are hidden in the ordinary library
view while it is archived, without changing their individual archive flags.
Settings → Show archived opens a dedicated archive dialog. Its display switch also
shows archived entries in the ordinary library.

The Interface tree documents the photo, discoverability, user search and
contact controls in their dialog hierarchy. The optional profile photo is the
first account field; the photo and discovery preference are staged until Save Changes. The Operations & Settings tree
lists profile and messaging actions under account access; archive operations
and the archive display preference live under organization and presentation,
respectively. These system nodes document the controls without revealing any
profile's visibility setting, photos, search results or private messages.
