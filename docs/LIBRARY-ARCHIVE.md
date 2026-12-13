# Library document ZIP
Under **Advanced Management → Tree operations → Export**, select the management
tree itself, checked trees/folders, or the complete library. The management
tree uses the existing single-tree export. The other options open that same
export form and apply its format and settings to each included saved tree.
Checking a folder includes its descendants. Existing active display filters
are not silently applied to other trees in the library.

The ZIP has a real **Main library** directory (localized), real subdirectories
including empty ones, and one selected-format file per tree. Word + PDF includes
both files for each tree. Names unsafe for ordinary filesystems are sanitized,
and collisions are resolved without overwriting. Structured exports with
attachments also carry optional attachment bytes under a hidden .aghsan
directory. Batch PDF creates actual downloadable documents without opening
print dialogs, and embeds an importable text representation of each tree.

Under **Advanced Management → Tree operations → Import**, a normal file follows
the ordinary import workflow. A ZIP shows a preview of the contained documents
and folders. Import matches folders by path and name, creates missing folders,
and adds new private trees; no existing tree is overwritten. ZIP entries use
the same document parsing and mapping options as a single file. Word and PDF
are document formats and do not have all fields of JSON/YAML. Previously
exported Aghsan library ZIPs remain readable. The archive is limited to 24 MiB
compressed and 30 MiB unpacked.
