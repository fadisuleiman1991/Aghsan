# Aghsan data models / Datenmodelle

The three language editions list the same 129 models and fields, in the same order.

- **العربية:** [PDF](Aghsan-Models-AR.pdf) · [تحديث الحقول 3.7.49](Aghsan-Models-AR-Updates-3.7.49.md) · [تحديث الحقول 3.7.63](Aghsan-Models-AR-Updates-3.7.63.md) · [تحديث الحقول 3.7.65](Aghsan-Models-AR-Updates-3.7.65.md)
- **English:** [Markdown](Aghsan-Models-EN.md) · [PDF](Aghsan-Models-EN.pdf)
- **Deutsch:** [Markdown](Aghsan-Models-DE.md) · [PDF](Aghsan-Models-DE.pdf)

Models 85–129 and subsequent field updates are listed in the supplemental pages of the PDF editions.

The English and German Markdown editions and the Arabic update supplements are directly readable in the application's Code Tree. The PDF editions are the layout-ready copies.

The backup rows describe new tree-recovery snapshots (manifest v2). Legacy v1
snapshots may have additional metadata fields; those fields are not used in
tree restore. See [maintenance and restore](../../MAINTENANCE.md).

Base reference: application 3.7.23 (after web revision 532). Model supplement 104–109 reflects the durable schema through application 3.7.49 (migrations 0018–0022). Google live integration is paused by default; the schema is not proof of provider access or active scheduling. Models 93–96 and 101–103 are runtime transfer structures; the count is not a count of database tables. Models 97–100 are structured values/settings, not new database tables.

Model supplement 110–122 reflects actual 3.7.63 / web revision 573, migrations 0023–0028, scoped value and library projections, and strict image-path archive transfer. Eight additional records are persisted; projection and transfer models do not add tables.

Model supplement 123–129 reflects 3.7.65, migrations 0029–0030, group-only grant cutover and operation matrix. Four additional stored records, three structured operation models; the former individual-grant stores are compatibility views.
