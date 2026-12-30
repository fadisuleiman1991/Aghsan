# Optional document pagination
The Word/PDF export preference `balanceDocumentColumns` is false when absent;
it is an export-only setting, not a transformation of the tree. The independent
`allowDocumentItemMerging` preference defaults to true, but has no effect unless
optimization is enabled. Users may disable it to keep each saved expression
on its own line. Other formats
retain their original output. The archive document exporter uses the same
planner for its canvas PDF path.

1. Measure the selected expression at the selected font, page/column geometry
   and direction. Browser-print PDF additionally measures the native layout
   in an isolated shadow root before attempting changes. Word uses the current
   device's canvas font metrics and conservative width/height reserves without
   changing the original Word paragraph spacing; later Word layout can differ
   when a font or renderer differs.
2. Prioritize a return to a higher category (especially item to category)
   according to the depth difference and the measured size of the new branch.
   A branch that fits in one column may start in either column; a branch that
   needs multiple columns preferentially begins at the first column of a page.
   Use native row breaks first: a bounded dynamic program compares the possible
   column and page boundaries, preserving already-aligned major starts,
   rejecting newly excessive gaps, and accepting only a higher-scoring
   hierarchy, processing higher levels first and protecting already intact small
   higher-level branches. Same-depth small category-to-category transitions receive little priority.
   Local follow-up transactions reflow a bounded neighboring window when
   necessary; all columns outside that window retain their current members.
   Never change the exact IDs or order.
3. Allow 15% empty space at a same-depth transition, plus 5 percentage points
   per upward level difference (with extra priority for item-to-category) to
   a maximum 30% for ordinary column boundaries. A major new page may
   leave up to 45% of its preceding last column unused only if the
   preceding page's total unused area is at most 25%. Never skip an
   entire column. Do not worsen pre-existing larger gaps. Try moving a small
   lower-level prefix back to the preceding column, or a new branch head
   forward. Reflow adjacent columns before merging. If permitted, recover
   room by combining short eligible sibling leaves anywhere in the
   affected original column, pairs first, then triples and higher arity
   only as needed. The separator is ` | `; wrap is not allowed.
4. Commit only an accepted layout. Preserve already aligned major starts,
   exact node membership/order, and earlier higher-priority group spans. PDF validates actual physical columns and
   rendered merged line heights before printing; small rounding overflow is
   corrected by trimming measured inter-row spacing in that same column only.
   Word places a page-break-before property or an explicit column break at
   the start of the target nonempty paragraph, matching the reference files; it never creates an empty list item or paragraph.
5. Native pagination remains the safe fallback for uncertain geometry, such as
   embedded media, shortcuts, alignment-specific/multiline expressions, rich
   text that wraps, or an overwide unbreakable token. All data and formatting
   are retained in fallback. Word is editable and may reflow on another computer.

Regression tests exercise movement, pair/triple merging, width/parent/level
constraints, unchanged downstream columns, dynamic gap thresholds, exact
exported text and absence of empty paragraphs.
