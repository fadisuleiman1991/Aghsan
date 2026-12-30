# Bestandsaufnahme der gemeinsamen UI-Komponenten von Aghsan

Stand der Prüfung: private Vorschau 3.7.88 (28. Dezember 2026), vor der
Neugestaltung des Exports. Die Zahlen geben an, wie viele Quelldateien eine
Komponente direkt importieren, nicht wie oft sie auf dem Bildschirm erscheint.
Die generierte Datei des Quellcodebaums ist ausgeschlossen. Die Prüfung
betrifft die Benutzeroberfläche, nicht die Vereinheitlichung von
Geschäftsregeln, Berechtigungen oder Datenspeicherung.

## Bereits verwendete gemeinsame Komponenten

| Komponente | Aktuelle Verwendung | Quelle / Beispiele |
|---|---|---|
| Dialog | 56 Dateien; Titel, Schließen, Navigation, Aktionen, Scrollen und Schutz laufender Vorgänge | `Dialog.tsx` und `useDialogNavigation` |
| Informations- und Hilfesymbol | Erklärungen bei Bedarf in Kontoeinstellungen, Benutzerverzeichnis und Kontexthilfe | `InfoDialogButton.tsx` und der `Dialog.tsx`-Kontext; notwendige Warnungen und Fehler bleiben sichtbar |
| Aktionsschaltfläche | 76 Dateien; Symbol, Text und Deaktivierung | `ActionButton.tsx` |
| Auswahlmenü | 45 Dateien; Tastatur, Einzel- und hierarchische Auswahl | `FieldMenu.tsx` |
| Kompaktes Feld und Feldgruppe | 35 Dateien; Beschriftung und Eingabe in ein- oder zweispaltiger Anordnung | `CompactField.tsx` |
| Eigenschaftsauswahl als Baum | 8 Dateien; Spalten, Karten, Import, Export und Berechtigungen | `PropertyFieldBranches.tsx`: Zweig, Zweige und Einstellungsgruppe |
| Ausdruckseditor | 5 Dateien; Karten, Export, Import, Standardwerte und logische Ausdrücke | `ExpressionInput.tsx` und `ExpressionReferenceTree` |
| Formatierter Text | Beschreibung, mehrzeilige Eigenschaft und Ausdrücke (Karte und Export); Darstellung an vier Stellen | `RichTextField.tsx` und `RichTextValue.tsx` |
| Einfache Textsuche | Bibliothek, Hilfe, Verknüpfungen, Mehrfachfilter, Benutzerverzeichnis und Kontoverwaltung | `SearchField.tsx` und `search-field.css`; in dieser Änderungsrunde ergänzt |
| Formatierung von Feldwerten | Karten, Tabelle und Tabelle der Eigenschaftsoperationen | `FieldTextControls.tsx` und `FieldValueText.tsx` |
| Farbe und Anhang | Farbe in 7 Dateien, Anhang in 5 | `ColorField.tsx` und `FileField.tsx` |
| Sortierreihenfolge | 3 Dateien für Karten, Spalten und Filterwerte; wiederverwendbares Ziehen | `ListOrderButtons.tsx` und `useSortableDrag` |
| Übersetzung | Unter anderem Namen von Ebenen, Beziehungen und Ausdrücken; Wertbearbeitung | `LabelTranslations.tsx` (8 Dateien), `DataTranslationEditor.tsx` (7), `DataLanguagePicker.tsx` (6) |
| Name, Datum und Auswahlwerte | Name (7), Datum (6), Eigenschaftstypen und zulässige Werte | `NameField.tsx`, `DatePropertyInput.tsx`, `PropertyTypeOptions.tsx`, `AllowedValuesInput.tsx`, `ChoiceTextInput.tsx` |
| Bestätigung und Hinweise | `AppPrompts` (20), Bestätigungsinhalt (12), Hinweise und Zähler | `AppPrompts.tsx`, `ConfirmationContent.tsx`, `CountLabel.tsx`, `Toast.tsx` |
| Sichtbarkeitsauswahl | Per Tastatur bedienbare Auswahlzeile mit Häkchen | `SettingsCheckRow.tsx` (4); `GroupedSelection.tsx` |
| Formatierungsgrundlage | Abstände, Maße, Farben, arabische Schreibrichtung und Dialoggrößen | `src/shared/styles/tokens.css`, `primitives.css`, `controls.css`, `dialogs.css`, `property-field-tree.css`, `src/shared/theme/colors.ts` |

## Was sich jetzt vereinheitlichen lässt

1. **Einfache Textsuche (umgesetzt):** eine gemeinsame Zeile für Symbol,
   Eingabefeld, Löschen und Wiederherstellung des Fokus. Sie wird in Bibliothek,
   Hilfe, Knotenauswahl und anderen Bereichen verwendet. Die erweiterte Suche
   mit Zahlenbereichen, Datum, Vergleichen oder logischen Filtern behält ihre
   bestehenden Steuerelemente. Suchfunktion und Darstellung bleiben getrennt.
2. **Sichtbarkeit von Spalten, Karten und Export (Export verwendet den
   gemeinsamen Einstellungsbaum):** Auswahlbaum, Zeile sowie Reihenfolge- und
   Formatierungssteuerung teilen. Der jeweilige Controller liefert Felder,
   Sichtbarkeit, Reihenfolge und Einstellungen. Tabelle und Excel verwenden
   dasselbe `TableSettingsPanel` über einen unabhängigen Exportcontroller;
   Karte und Word/PDF teilen sich den Ausdruckseditor. JSON/YAML nutzen die
   Auswahl von Datenfeldern ohne visuelle Formatierung. Dialoge nicht
   duplizieren; Exporteinstellungen dürfen eine gespeicherte Ansicht nicht
   ungefragt ändern.
3. **Feldzeile mit Aktionen (umgesetzt):** zugeordnete Beschriftung, Eingabe und
   Schaltflächen in einer Zeile. Ebenen und Beziehungen verwenden dasselbe
   Muster. `FieldActionRow.tsx` wurde extrahiert, ohne CSS, Einschränkungen oder
   funktionsspezifische Schaltflächen zu verändern.
4. **Auswahl- und Eigenschaftszeilen:** 18 Dateien verwenden `check-label`,
   40 Dateien Kontrollkästchen. Das bedeutet nicht, dass alle gleich sind.
   Sichtbarkeitsauswahl, einfache Option und Mehrfachauswahl unterscheiden und
   die passende Zeilenkomponente verwenden; nicht alle auf einmal ersetzen.
5. **Liste mit veränderbarer Reihenfolge:** die Zeile aus Name, Griff,
   Verschieben und Löschen mit `useSortableDrag` und `ListOrderButtons` weiter
   vereinheitlichen. Regeln für untergeordnete Elemente und Berechtigungen
   bleiben außerhalb der visuellen Komponente.
6. **Hierarchische Elementauswahl:** Baum-, Ordner- und Eigenschaftsauswahl
   über `FieldMenu` und `PropertyFieldBranches` teilen, wenn die Auswahlregeln
   übereinstimmen. Die Bibliotheksauswahl für Eigentum und Freigabe bleibt
   von der Auswahl einer Eigenschaft innerhalb eines Baums getrennt.

## Was getrennt bleiben sollte

- Ein Knoteneditor ist kein Kontoeditor. Eingabefelder und Dialoge werden
  geteilt, nicht die Validierungsregeln.
- Karten, Tabellen und Exporte sind unterschiedliche Darstellungen.
  Feldauswahl und Formatierung können gemeinsam genutzt werden, ohne
  individuelle Funktionen wie Fixierung, Spaltenbreite, Kartenseite,
  Textrichtung oder Links zu verlieren.
- Excel, Word, PDF und JSON/YAML sind keine gleichwertigen Dateiformate.
  Exportvorgänge bleiben in der Anwendungsschicht; jede Exportfunktion
  verarbeitet ihr eigenes Format.
- Lese- und Schreibberechtigungen sowie die Authentifizierung gehören in
  die Domänen- und Serverregeln, nicht in die Farbe oder Sichtbarkeit einer
  Schaltfläche.

Weitere Vorgaben zu Fokus und Layout stehen in `UI-ARCHITECTURE.md`. Jede
Vereinheitlichung muss die bestehenden Oberflächenelemente bewahren, das
tatsächliche Formular testen und Arabisch, Englisch und Deutsch bei schmalen
Bildschirmen prüfen, ohne Daten oder vorhandene Benutzereinstellungen zu ändern.

### Wiederverwendbare Ausdrucksbibliotheken (3.7.93)
Ein `CardExpressionManager` verwaltet die allgemeine Bibliothek in den
Anwendungseinstellungen und die baumspezifische Bibliothek in den Baumoperationen.
Er verwendet `ExpressionInput`, `RichTextField`, `FieldMenu`,
`LabelTranslations` und die gemeinsame Dialoghülle. Die Definition bestimmt Typ,
Ebenen und zulässige Verweise; Karten und Export wählen gespeicherte Definitionen
statt eines doppelten Editors oder eigener Ebenen. Kartensichtbarkeit, Reihenfolge
und äußere Formatierung bleiben unabhängig.

Die Definition bestimmt auch den Verwendungsbereich (Karte, Export oder beide).
Die Einschränkung gilt bei der Auswahl und bei der Darstellung; bestehende
Definitionen gelten standardmäßig für beide Bereiche.

### Suche und Exportausdrucksauswahl (3.7.95)
Die normale Textsuche ignoriert Zeichenmarkierungen durch kanonische
Unicode-Normalisierung (z. B. أ/إ/آ und ö/õ), ohne gespeicherten Text zu ändern.
Explizite Zeichenklassen, Escape-Sequenzen und zeichenstrukturabhängige
Quantifizierer behalten ihre Regex-Semantik.
Beim Ersetzen bleiben die ursprünglichen Textgrenzen erhalten. Verzeichnis-
und Kontosuche behalten die Zugriffs- und Seitennavigationsregeln.
Alle kompatiblen Exportausdrücke bleiben auswählbar; eine überlappende Auswahl
ersetzt den Konflikt und behält die übrigen Auswahlen.

### Oberflächenprofile
Die einfache und erweiterte Oberfläche verwenden gemeinsam `interfaceFeatures`
mit separaten Schaltern für die Verwaltung gespeicherter Ausdrücke und die
Direkteingabe. Der Export der aktuellen Tabelle folgt der vorhandenen Import-/
Exportoption. Das Ausblenden der Verwaltung löscht keine Ausdrücke und
unterbricht keine aktive Bearbeitung. Hilfe und notwendige Warnungen bleiben zugänglich.

### Optionale intelligente Suche (3.7.96)
Die Freitextsuche im Baum nutzt die intelligente Suche nur bei aktivierter Option.
Sie berücksichtigt genaue Treffer zuerst, danach Flexionen, Tippfehler und
begrenzt verwandte Wörter in berechtigten Suchfeldern sowie kleinen benachbarten
Kategorien. Hierarchie und explizite Sortierung bleiben erhalten; unsortierte
Karten und Folien werden nach Relevanz geordnet. Spalten- und Logikfilter,
exakte Vergleiche und Ersetzen bleiben getrennt. Es werden keine Daten an einen
KI-Dienst gesendet.

Das gemeinsame Informationsmenü hat vier geordnete Ziele: Vorteile, Einsatzbereiche,
Download und Hilfe. Es verwendet das gemeinsame Menü und den Dialog; Einleitung
und Funktionsliste bleiben von der Bedienhilfe getrennt. Download nutzt die vorhandene
Web-App-Installation und Hinweise; das PDF-Handbuch bleibt in der Hilfe. Eine unveröffentlichte Store-Version wird nicht behauptet.
