# Aghsan-Benutzerhandbuch

Organisiere Informationen und Aufgaben in einem Baum. Wechsle zwischen Baum, Tabelle, Karten und Folien, ohne Daten neu eingeben zu müssen.

## 1. Erste Schritte

### Wie ist ein Baum aufgebaut?
- In der Bibliothek liegen deine Bäume und Ordner. Ein Ordner sortiert Bäume, ein Zweig sortiert Knoten innerhalb eines Baums.
- Ein Knoten ist alles, was du speicherst: eine Überschrift, Aufgabe, Datei, Frage oder Information. Unter einem Knoten können weitere Knoten liegen.

### Aghsan im Überblick
Aghsan vereint Inhalts-, Aufgaben- und Wissensverwaltung, Quizfragen, eigene Baumtypen und typisierte Eigenschaften. Ordne verschachtelte Daten, Beziehungen und Verknüpfungen, zeige sie als Baum, Tabelle, Raster oder Folien und teile oder exportiere sie. Die folgenden Kapitel erklären die Arbeitsabläufe.

### In fünf Minuten ausprobieren
1. Öffne Aghsan. Um die Werkzeuge ohne Änderungen an deinen Daten auszuprobieren, wähle „Einstellungen → Einführungstour“. Du kannst zurückgehen, Schritte überspringen oder die Tour beenden.
2. Melde dich an und wähle in der Bibliothek „Baum hinzufügen“. Gib einen Namen ein und wähle den Baumtyp. Aktiviere das Beispiel, wenn du lieber mit fertigen Daten beginnst.
3. Erstelle einen Knoten namens „Planung“. Füge darunter den Zweig „Termin festlegen“ hinzu. Wähle „Geschwisterknoten hinzufügen“, um einen zweiten Knoten auf derselben Ebene anzulegen.
4. Speichere und wechsle von der Baumansicht zur Tabelle. Dort findest du dieselben Knoten wieder.

> Beispiel: Im Baum „Wochenendausflug“ liegen die Zweige „Planung“ und „Vorbereitung“. Unter „Vorbereitung“ kannst du „Karte“ und „Wasser“ ablegen.
[Aghsan öffnen](https://quiet-branch-demo-fs26.fadi-suleiman-de.chatgpt.site/)

### Inhalt
- 1 Erste Schritte, 2 Bibliothek und Bäume, 3 Ansichten
- 4 Bearbeiten und speichern, 5 Suche, Filter und Sortierung, 6 Eigenschaften und Beziehungen
- 7 Aufgaben, Tests und Sprachen, 8 Freigaben und Dateien, 9 Konto und Hilfe, 10 Softwarearchitektur und Qualität

- Unter **Information > Download** die Sprache und das Hoch- oder Querformat des Werbevideos wählen und die MP4-Datei herunterladen.

## 2. Bibliothek und Bäume
Vor dem Öffnen eines Baums befindest du dich in der Bibliothek. Danach beziehen sich die Werkzeuge zum Anzeigen und Bearbeiten auf den geöffneten Baum.

### Deine Bibliothek organisieren
- Öffne die Seitenleiste. Lege zum Beispiel je einen Ordner für Arbeit und Lernen an.
- Suche in der Bibliothek nach einem Baum- oder Ordnernamen. Die Suche innerhalb eines Baums ist davon getrennt.
- Du kannst die Bibliothek nach Ordner, Sichtbarkeit oder Typ organisieren.
- Am Computer kannst du „Datei → Öffnen“ und das Untermenü mit zuletzt geöffneten Bäumen nutzen. Die Seitenleiste lässt sich breiter oder schmaler ziehen.

### Ordner und Bäume archivieren
- Wähle im Menü eines Ordners oder Baums **Archivieren**. Der Eintrag und sein Inhalt bleiben in deiner Bibliothek, sind in der normalen Ansicht aber ausgeblendet.
- Unter **Einstellungen → Archivierte anzeigen** öffnest du die archivierten Bäume. Dort kannst du suchen oder archivierte Einträge in der Seitenleiste anzeigen.
- Im Verwaltungsbaum **Hauptbibliothek** zeigt die Spalte **Archivstatus** den Status. Archivieren löscht nichts und ändert keine Freigaben.

- Entwürfe werden auf dem aktuellen Gerät gespeichert. Wird ein Baum (oder sein übergeordneter Ordner) archiviert, bleibt der Entwurf erhalten, wird aber ausgeblendet. Nach der Wiederherstellung ist er erneut verfügbar. Eine bestätigte endgültige Löschung entfernt den zugehörigen lokalen Entwurf. Ist der Status eines älteren Entwurfs nicht überprüfbar, bleibt er zur Wiederherstellung erhalten.
- Beim Wiederherstellen eines Hauptbibliotheks-Entwurfs stammen freigegebene Bäume und Berechtigungen aus der aktuellen autorisierten Serveransicht; veraltete Freigabezeilen werden nicht wiederhergestellt.

### Den passenden Typ wählen
- **Inhalte:** Notizen, Dateien, Arbeitsanweisungen oder eine geordnete Liste.
- **Aufgaben:** Arbeit mit Status und Phasen, etwa eine Reise vorbereiten oder ein Projekt umsetzen.
- **Tests:** Fragen, Antworten und Ergebnisse zum Üben oder Wiederholen.
- **Wissen:** Zusammenhängende Informationen, etwa ein Wörterbuch oder eine Themenübersicht. Beginne mit großen Themen und ergänze die Details.

### Baumeinstellungen ändern
- Unter „Baumaktionen“ kannst du Name, Typ, Farbe oder Ordner ändern, sofern du die nötigen Rechte hast. Ein Wechsel der Ansicht ändert den Baumtyp nicht.
- „Grundlagenbäume → Hauptbibliothek“ hilft, mehrere Ordner und Bäume zusammen zu organisieren. Gespeicherte Änderungen wirken sich auf die echte Bibliothek aus.
- In der Hauptbibliothek zeigt **Anzahl der Knoten** die tatsächliche Knotenzahl je Baum (einschließlich Kategorien und Kürzeln) sowie die Summe aller Bäume in einem Ordner und seinen Unterordnern. Der berechnete Wert ist schreibgeschützt und wird beim Öffnen der Bibliothek oder Verschieben aktualisiert.
- Die Hauptbibliothek gliedert Eigenschaften in Allgemeines, Metadaten, Baumtyp und benutzerdefinierte Eigenschaften. Standardmäßig erscheinen Name, Typ, Knotenzahl, Sichtbarkeit und letzte Änderung; ID, Eigentümer, Revision sowie Anzahlen von Kategorien, Elementen, Verknüpfungen, Eigenschaften, Ebenen, Beziehungstypen, Anhängen und Aufgabenphasen sind in den Ansichtseinstellungen wählbar. Berechnete Felder sind schreibgeschützt. Beschreibungen, Anhänge und benutzerdefinierte Eigenschaften der Bibliothek sind persönliche Anmerkungen zu Ordner- und Baumzeilen; sie ändern keine Bauminhalte und werden nicht weitergegeben.
- Nach dem Öffnen mehrerer Bäume nacheinander führt „Zurück“ im Browser oder unter Android in umgekehrter Reihenfolge durch sie. Temporäre Arbeitsbereiche werden zuerst geschlossen; bei ungespeicherten Änderungen bleibt die Speicher-, Entwurfs- oder Abbruchentscheidung erhalten.
- Beim Filtern im Baum und in der Tabelle bleiben nicht passende Eltern zur Orientierung deaktiviert; nur ihre Zweige lassen sich öffnen und schließen. **Nicht passende Eltern ausblenden** zeigt Treffer unter dem nächsten passenden Vorfahren oder an der Anzeigewurzel. Alles auswählen umfasst keine Kontext-Eltern; die tatsächlichen Knotenpositionen bleiben unverändert. Die vollständigen Details zeigen den ursprünglichen Pfad; die Anzeige der Kartenkinder ist unabhängig von allgemeinen Eigenschaften.

> Wenn du einen Baum nicht findest: Lösche die Bibliothekssuche und prüfe den Ordner, die aktuelle Gruppierung und das angemeldete Konto.
- Öffne in **Typen verwalten** die Eigenschaften eines Typs, um seine eingebauten Eigenschaften und die seiner Bäume anzusehen. Ein eigener Typ hat zunächst einen leeren bearbeitbaren Eigenschaftsbaum; definiere dort Eigenschaften für neue Bäume dieses Typs. Den eigenen Typ löschst du über die Operationen seines Eigenschaftsbaums.

## 3. Die passende Ansicht wählen

Öffne die Formatoptionen der aktuellen Ansicht oder wähle am Computer **Ansicht → Ansicht formatieren**, um eine der vier Ansichten einzustellen, ohne zu ihr zu wechseln.

Alle vier Ansichten greifen auf dieselben Daten zu. Wähle die Ansicht, die gerade am besten zu deiner Aufgabe passt.

### Baum
- Am besten, wenn du sehen möchtest, wo die einzelnen Knoten liegen. Klappe Zweige auf oder zu, um zwischen Überblick und Details zu wechseln.
- Über die Formatoptionen kannst du Zeilendichte, Abstand zwischen Ebenen und Hilfslinien einstellen.

### Tabelle
- Am besten, wenn du die Werte mehrerer Knoten vergleichen möchtest. Blende die benötigten Eigenschaftsspalten ein. Spalten lassen sich verschieben, fixieren und in der Breite ändern.
- Ziehe die Spaltenüberschrift, um die Spalte zu verschieben. Zum Sortieren klickst du auf das separate Symbol neben der Überschrift. Ausgeblendete Spalten behalten ihre Werte.
- Die Tabelleneinstellungen trennen Formatierung, Sichtbarkeit, Reihenfolge sowie Sortieren und Filtern. Blende optionale Spalten einer Gruppe gemeinsam ein oder aus, hefte sie an oder löse sie. Ziehe sie in den Reihenfolge-Einstellungen auch zwischen Gruppen. Zur Formatierung gehören inhaltsgerechte Breiten und einfache Kopfzeilen mit Sortierpfeil.
- Unter **Sichtbarkeit** der Spalten kannst du den Text jeder normalen sichtbaren Spalte formatieren: Farbe, Schriftgröße, horizontale Ausrichtung, fett, kursiv, unterstrichen oder durchgestrichen. Bei schmaler Breite liegen Ausrichtung und Textstil in Menüs. Die Einstellungen verändern den Zellinhalt in der Anzeige, nicht die Knotendaten. Die Operationstabelle des Eigenschaftsbaums hat eine eigene Spaltenformatierung; reine Steuerspalten bieten keine Textformatierung. Gespeicherte Ansichten und exportierte Baumeinstellungen enthalten diese Formate.
- Mit Zurücksetzen stellst du den Standardtextstil der einzelnen Spalte wieder her. Beim Ausblenden oder Verschieben bleibt ihr Format erhalten; Anheften, Filtern und Sortieren ändern sich nicht. Kopfzeilen und Operationsschaltflächen behalten ihre normale Darstellung. Die Breitenanpassung berücksichtigt die gewählten Schriften.

### Raster
- Lege in den **Einstellungen der Rasteransicht** die Kartenanzahl pro Zeile und beide Kartenseiten fest. Mit **Karte beim Anklicken umdrehen** kannst du einzelne Karten direkt wenden. In einem Aufgabenbaum erscheint auf Aufgabenebene die Aufgabentafel.
- Drehe eine Karte über die Schaltfläche oder die Bezeichnung ihrer Seite um. Öffne Details durch einen Doppelklick oder Doppeltipp auf die Karte oder über die Detailaktion, je nach Gerät und Ansicht.

### Folien
- Am besten zum schrittweisen Lesen oder Vorführen von Inhalten und Fragen. Auch in den Folieneinstellungen lässt sich das Umdrehen per Klick aktivieren. Blättere durch die Folien derselben Ebene. Bei Bedarf kehrst du eine Ebene höher zurück.
- Aktiviere den Vollbildmodus in der Ansichtsleiste. Dort bleiben die Ansichten erreichbar. In Baum und Tabelle bleiben die Symbole zum Direktbearbeiten und Auswählen sichtbar, auch wenn sie deaktiviert sind. Im Raster und in den Folien steht „Inhaltsvorlage anpassen“ anstelle der Direktbearbeitung. Weitere Aktionen findest du im Menü mit den drei Punkten. Über das Symbol zum Verkleinern verlässt du den Vollbildmodus.

### Karteneinstellungen
- Wähle im Raster oder in den Folien **Allgemein**, **Vorderseite** oder **Rückseite**. Formatiere die Seite und lege sichtbare Felder und deren Reihenfolge getrennt fest. Mit **Inhaltsvorlage anpassen** speicherst du eine benannte Inhaltsvorlage in der allgemeinen oder baumspezifischen Vorlagenbibliothek und wählst sie wie ein Feld aus. Kopiere bei Bedarf die Einstellungen der anderen Seite.
- Aktiviere in der Seitenformatierung Studio, um eine Karte vollständig mit ihrem Anhang zu füllen. Studio ist nur auf einer Seite zugleich möglich. In der Touch-Ansicht öffnen Antippen und Doppeltippen die Datei bzw. wenden die Karte. Am Computer führen Klick und Doppelklick in die Karte (bei einem Blattknoten zu den vollständigen Details) bzw. wenden sie. Vertausche die Aktionen bei Bedarf in den Einstellungen. Unter dem vollständigen Bild stehen am Computer Datei ansehen, Herunterladen und Favorit separat zur Verfügung. Halte die Kartenfläche gedrückt, um die Karte zu verschieben. Bei geöffneter PDF- oder Dateivorschau wirken die Seiten- und Zoomaktionen auf die Datei, nicht auf die Karte darunter.
- Übernimmt eine Ansicht die Einstellungen der anderen, ändere sie in der Quellansicht. Beim Lösen der Verknüpfung kehren die eigenen Einstellungen zurück. Beim Zurücksetzen ändern sich nur die Karteneinstellungen, nicht die Knotendaten.
- Unter **Vollständige Details** findest du die verfügbaren Eigenschaften nach Gruppen, auch wenn sie in Karte oder Tabelle ausgeblendet sind. Klappe die Gruppen über ihre Überschriften auf oder zu.
- In **Sichtbarkeit** einer Seite kannst du **Unterknoten** einschalten. Die direkten Kinder erscheinen in der Karte; klappe einen Eintrag auf, um die weiteren Ebenen zu sehen. Das Etikett-Symbol zeigt Feldtitel an; ein durchgestrichenes Etikett bedeutet ausgeblendet. Je Feld stellst du Farbe, Schriftgröße, horizontale Ausrichtung, fett, kursiv, unterstrichen oder durchgestrichen ein. Bei schmaler Breite liegen Ausrichtung und Textstil in Menüs.
- In **Reihenfolge** ordnest du Felder oben, mittig oder unten an und änderst die Reihenfolge innerhalb der Gruppen. Passt der Inhalt, bleiben die Felder an ihrer Position; bei längerem Inhalt lässt sich die Karte mit Abständen zwischen belegten Gruppen scrollen. Studio zeigt das gesamte Medium ohne Beschnitt; am Computer stehen die separaten Aktionen darunter. Durch Zusammenziehen und Spreizen kannst du Karten verlassen und öffnen; nach Überschreiten der Mitte wird die Bewegung beim Loslassen abgeschlossen, sonst geht sie zurück.

- In den Gruppenüberschriften **Oben**, **Mitte** und **Unten** kannst du eine Aufzählung oder Nummerierung und den Zeilenabstand wählen. In der Operationstabelle bleiben die Spalten durch gruppierte Formatwerkzeuge kompakt.

## 4. Knoten bearbeiten und speichern
### Hinzufügen und bearbeiten
- „Zweig hinzufügen“ legt einen Knoten unter dem aktuellen Knoten an. „Geschwisterknoten hinzufügen“ legt ihn auf derselben Ebene an.
- In den Knotendetails oder im Aktionsmenü kannst du Name, Beschreibung, Farbe, Eigenschaften und Datei bearbeiten. Klicke auf das Bild selbst, um es zu öffnen.
- Das Kontrollkästchen markiert Knoten für Aktionen und ist nicht dasselbe wie das Öffnen ihrer Details. Markiere einen oder mehrere Knoten für eine Sammelaktion und prüfe die angezeigte Anzahl.
- Namen unter demselben Elternknoten müssen eindeutig sein. Gleiche Namen in verschiedenen Zweigen sind möglich. So identifiziert der vollständige hierarchische Namenspfad einen Knoten; beim Umbenennen oder Verschieben ändert er sich, die interne ID bleibt bestehen.

### Verschieben und ordnen
- Ziehe das Element am Computer mit der Maus. Auf dem Handy halte es gedrückt und ziehe es, sofern das Verschieben verfügbar ist. Achte vor dem Loslassen auf die Positionsmarkierung.
- Wenn du auf einem Knoten loslässt, wird das Element sein untergeordneter Zweig. Zwischen Zeilen wird es an die angezeigte Position und Ebene verschoben. Eine rote Markierung bedeutet, dass es nicht verschoben wird.
- „Einrücken“ verschiebt einen Knoten eine Ebene tiefer, „Ausrücken“ eine Ebene höher, sofern die Baumstruktur es erlaubt. Prüfe das Ergebnis vor dem Speichern.
- Kopieren, Ausschneiden, Einfügen und Duplizieren findest du im Bearbeitungsmenü. Fehlt eine Aktion, prüfe deine Rechte, den Knotentyp und die Ansicht.

### Direkt im Baum oder in der Tabelle bearbeiten
- Aktiviere die Direktbearbeitung über den Stift. Im Namensfeld trennt die Eingabetaste den Text am Cursor. Der Text dahinter wandert in den neuen Knoten: als erster Unterknoten, wenn es bereits Unterknoten gibt, sonst als nächster Geschwisterknoten. Am Namensanfang entsteht eine Leerzeile darüber. In anderen Spalten springt die Eingabetaste zur nächsten bearbeitbaren Zelle derselben Spalte.
- Ohne Textauswahl rückt die Leertaste am Namensanfang ein und die Rücktaste aus. In einer leeren neuen Zeile rückt auch die Eingabetaste aus. Die Pfeiltasten bewegen den Cursor zuerst im Text. Am oberen oder unteren Rand wechselst du zur benachbarten sichtbaren Zeile.
- Mit × löschst du nur die Zeile. Die übrigen Zeilen behalten ihre Reihenfolge; nötigenfalls passt Aghsan ihre Ebenen an. Steht die Änderung im Konflikt mit der Typreihenfolge oder den Beziehungsregeln, prüfe die angebotenen Optionen.

### Lange Texte bearbeiten und formatieren
- Öffne **Text bearbeiten** neben einem langen Textfeld. Markiere einen Abschnitt zur Formatierung; nutze Vorschau, Rückgängig/Wiederholen und Speichern oder Abbrechen. Für einen Link im Text markierst du den Text und gibst eine HTTP/HTTPS-Adresse ein. Der Klartext bleibt durchsuchbar.

### Temporäre Knoten prüfen
- Gib einem temporären Knoten einen Namen, um ihn als regulären Knoten zu behalten. Beim Beenden fragt Aghsan nach den übrigen Hilfsknoten. Wähle „Dauerhaft behalten“, um sie als „Permanenter Knoten 1“ usw. zu speichern, „Unverändert behalten“, um die Knoten auch nach dem Speichern als temporär zu führen, oder „Entfernen und Unterknoten hochrücken“, um die Unterknoten ohne Datenverlust auf die nächste zulässige Ebene zu verschieben. Mit „Abbrechen“ bearbeitest du weiter.
- Aghsan ändert die Zeilenreihenfolge nicht im Hintergrund. Würde das Entfernen die Reihenfolge ändern, kannst du weiterbearbeiten oder die temporären Knoten behalten.
- Temporäre und dauerhafte Knoten sehen gleich aus. Den Status zeigt die standardmäßig ausgeblendete Tabellenspalte „Knotenbeständigkeit“.

### Speichern und rückgängig machen
- „Speichern“ übernimmt Datenänderungen. „Ansicht speichern“ merkt sich Ansicht, Filter und Format. Änderungen an Knoten musst du weiterhin separat speichern.
- Verwende „Rückgängig“ oder „Wiederholen“, um Bearbeitungen zu überprüfen. Prüfe vor dem Bestätigen einer Löschung die markierten Knoten und die Zweige darunter.
- Der Baumeigentümer kann unter **Baumaktionen → Aktivitätsverlauf** gespeicherte Änderungen, Freigaben und Berechtigungsänderungen von heute, der letzten sieben oder 30 Tage ansehen. Lösche einen Eintrag oder leere den Verlauf, ohne Baumdaten zu ändern.

> Klappe nach einem größeren Verschiebevorgang den Zielzweig auf. Verschobene Knoten können in einem zugeklappten Zweig oder durch einen aktiven Filter verborgen sein.

- Dialoge mit zusätzlichen Optionen zeigen zuerst die wichtigsten Felder. Wähle unter der letzten Standardoption „Erweiterte Einstellungen“, um beispielsweise Farbe und Anhang eines Knotens einzublenden. Beim Ausblenden bleiben deine Eingaben erhalten. Der Dialog wächst mit dem Inhalt. Erreicht er den Bildschirmrand, kannst du darin scrollen.

## 5. Finden, was du brauchst
### Suchen und filtern
- Gib den Suchtext in das Suchfeld im Baum ein. Öffne für genauere Ergebnisse die Filteroptionen und wähle ein Feld oder eine Spalte.
- Neben dem Spaltentitel verbindet **AND** (UND) den Filter mit dem bisherigen Ergebnis. **OR** (ODER) lässt Treffer aus dem bisherigen Ergebnis oder aus dieser Spalte zu. Die Spaltenreihenfolge zählt; Spalten ohne Filter werden übersprungen. Gib bei Zahlenbereichen Unter- und Obergrenze an; beide sind eingeschlossen. Lasse eine Grenze bei Bedarf leer.
- Öffne **Allgemeiner Filter → Erweiterte Einstellungen → Filter mit logischen Ausdrücken**. Vergib zum Beispiel den Namen `dringend` und gib `{{name}} CONTAINS "dringend"` ein. Spätere Ausdrücke können frühere Namen verwenden. Unter **Ergebnis** kannst du `dringend AND NOT ({{name}} CONTAINS "archiviert")` eingeben und anwenden. Verwende das Einfügemenü für Felder und Namen mit Leerzeichen. Das Ergebnis ersetzt die allgemeine Suche; Spaltenfilter bleiben wirksam. Gespeicherte Ansichten und gefilterte Exporte verwenden dasselbe Ergebnis.
- Verwende +, -, *, /, % (Rest) und ^ (Potenz) in Ausdrücken. Füge Preis und Menge ein und multipliziere sie im Ausdruck `Gesamt`. Gib dann `Gesamt > 100` als Ergebnis ein. Wenn die Bedingung von einer nicht möglichen Rechnung abhängt, etwa bei einem fehlenden Wert oder einer Division durch null, trifft der Filter auf den Knoten nicht zu.
- Wähle **Aktuellen Ausdruck speichern**, um einen logischen Ausdruck mit Namen im Baum zu behalten. Verwende ihn in kompatiblen Filtern, Karten- und Export-Inhaltsvorlagen oder füge eine kompatible Rechenformel als Kopie in einen numerischen Standardwert ein. Über die gespeicherte Liste kannst du Ausdrücke ändern oder löschen. Bestehen Abhängigkeiten, fragt Aghsan vor dem Entfernen der Referenzen nach.
- Filter und ausgeblendete Spalten löschen keine Daten. Fehlt ein Element, setze die Filter zurück und klappe den betreffenden Zweig auf.

- Alle Filtertypen bieten **Hat einen Wert / Hat keinen Wert**, auch für Mehrfachwerte. Erneute Auswahl hebt den Filter auf.

### Text suchen und ersetzen
- Bei einer unterstützten wörtlichen Textsuche gib den Ersatztext ein und wähle **Ersetzungsvorschau**. Prüfe markierte Treffer und die Bestätigungsleiste unten; bestätige oder brich ab. Nur passende änderbare Texte im erlaubten aktuellen Suchbereich werden ersetzt. Reguläre Ausdrücke, Ausschlussfilter und erweiterte logische Filter sind keine Ersetzungsoperationen.

### Zeilen sortieren
- Klicke einmal auf das Sortiersymbol für aufsteigende und ein zweites Mal für absteigende Reihenfolge. Der dritte Klick schaltet die Sortierung aus. Die Zahl neben der Überschrift zeigt die Priorität an. Klicke darauf, um sie zu ändern: Priorität 1 sortiert zuerst, Priorität 2 entscheidet bei gleichen Werten.
- Öffne in der Tabelle die Werteliste einer Spalte mit festen Auswahlwerten. Die Pfeile verschieben die Werte einschließlich leerer Einträge und sortieren die Zeilen entsprechend. Kontrollkästchen filtern weiterhin nur. Die Reihenfolge lässt sich zurücksetzen, ohne die Daten zu ändern.
- Die Sortierung ändert die Reihenfolge in der Ansicht oder auf Wunsch beim Export. Sie verschiebt Knoten nicht zwangsläufig innerhalb des Baums.
- Zahlen- und Datumsfilter unterstützen einen einschließlich der Grenzen geltenden Von-bis-Bereich. Ein freies Feld bedeutet keine Grenze. Bei **Vorgegebene Werte und Text** wählst du konfigurierte Werte, **Andere Werte** oder beides; durchsuche vorher die Optionen. Mehrfachwerte werden einzeln geprüft. Spaltenfilter verknüpfen sich über AND/OR mit vorherigen aktiven Filtern in Spaltenreihenfolge; der erste hat keine Verknüpfung. Bei Sortierung nach Mehrfachwerten kann ein Knoten mehrfach mit Kennzeichnung erscheinen. Das sind Anzeigeeinträge, keine gespeicherten Duplikate.
- Öffne bei der erweiterten Filterung die Info-Schaltfläche für Operatoren und reservierte Wörter. Ein gespeicherter benannter Ausdruck kann in kompatiblen Ausdruckseditoren wiederverwendet werden. Prüfe beim Löschen eines referenzierten Ausdrucks die abhängigen Ausdrücke vor der Bestätigung.

### Favoriten und gespeicherte Ansichten
- Markiere wichtige Knoten mit dem Stern und zeige bei Bedarf nur die Favoriten an. Das Entfernen des Sterns löscht den Knoten nicht.
- Benenne eine gespeicherte Ansicht, etwa „Aufgaben der Woche“. Beim Öffnen werden aktive Ansicht, Suche, Filter und Sortierung sowie die Einstellungen für Baum, Tabelle, Raster und Folien wiederhergestellt. Die Daten der Knoten ändern sich dabei nicht.
- Am Computer findest du die Suche auch im Menü „Bearbeiten“, wenn du lieber Menüs als Symbole nutzt.
- Die Standardansicht bleibt immer in der Liste und kann nicht gelöscht werden. Mit „Als Standardansicht speichern“ ersetzt du ihre Einstellungen ohne Namenseingabe. Eigentümer ändern den gemeinsamen Baumstandard; andere Nutzer speichern nur ihren persönlichen Standard.

### Tastenkürzel
- Speichern: `Strg+S`, Suchen: `Strg+F`, Alles auswählen: `Strg+A`.
- Kopieren, Ausschneiden und Einfügen: `Strg+C`, `Strg+X` und `Strg+V`. Rückgängig und Wiederholen: `Strg+Z` und `Strg+Y`.
- Auf dem Mac verwendest du bei passenden Kürzeln `Cmd` statt `Strg`. Zum Wiederholen verwendest du `Cmd+Umschalt+Z`. Die im App-Menü angezeigten Kürzel gelten.
- Wechsle mit `Tab` zwischen Gruppen von Schaltflächen. Mit den Pfeiltasten wechselst du innerhalb einer Gruppe, sofern die Ansicht das unterstützt. Beim Schreiben gelten die Kürzel des Textfelds.

## 6. Daten für deine Arbeit anpassen
### Eigene Eigenschaften
- Öffne die **Baumeigenschaften** über die Baumaktionen, um den Eigenschaftsbaum im Arbeitsbereich zu bearbeiten. Seine Gruppen enthalten allgemeine Eigenschaften, Metadaten, typspezifische sowie eigene Eigenschaften. Die allgemeinen Definitionen sind fest; eigene Eigenschaften lassen sich in der passenden Gruppe oder unter einer anderen Eigenschaft ergänzen. Wähle „Nur Überschrift“ für eine Gruppe ohne Wert oder beispielsweise Zahl, Auswahl oder mehrzeiligen Text für ein Feld mit Wert.
- „Pflichtwert“ bedeutet: Ein Knoten, für den diese Eigenschaft gilt, braucht beim Speichern einen Wert. Du kannst eine Eigenschaft auf bestimmte Knotentypen beschränken.
- Lege einen Standardwert fest, erlaube Übersetzungen oder schütze die Eigenschaft vor Änderungen, soweit verfügbar. Ausdrücke sind für Text, mehrzeiligen Text und Zahlen erlaubt; Formeln für Zahlen verwenden nur Rechenoperationen und numerische Eigenschaften. Lege Sichtbarkeit und Reihenfolge im Eigenschaftsbaum fest oder wähle in dessen Tabelleneinstellungen **Operationstabelle**, um alle entsprechenden Bedienelemente zusammen zu sehen. Speichere Änderungen und kehre mit Zurück zum ursprünglichen Baum zurück. Nicht gespeicherte Änderungen kannst du als Entwurf behalten oder verwerfen.
- Wähle einen Eigenschaftstyp: Überschrift, Text, mehrzeiliger Text, Zahl, Datum, vorgegebene Werte, vorgegebene Werte und Text, Datei oder Link. Ein Datum kann Stunde und Minute enthalten. Dateien wählst du über die Dateiauswahl. Aktiviere **Mehrere Werte zulassen**, wenn ein Knoten mehrere eindeutige Werte erhalten soll. Suche in den vorgegebenen Optionen und füge Werte einzeln hinzu oder entferne sie. Beim gemischten Typ kannst du auch freien Text eingeben. Gib je Zeile eine erlaubte Option an; doppelte Werte sind unzulässig. Übersetzungen der erlaubten Optionen müssen dieselbe Zeilenzahl haben.
- Die Info-Schaltfläche neben dem regulären Ausdruck erklärt die unterstützte Syntax. Anzeigevorgaben befinden sich in **Erweiterte Einstellungen**, Standardbefüllung und Gültigkeit im Hauptdialog. Standardausdrücke gibt es nur für Text, mehrzeiligen Text und Zahl.

- Für eine eigenständige **Link**-Eigenschaft wähle Link als Typ. Gib die Website-Adresse ein (z. B. example.com oder https://example.com) und optional den Anzeigetext. Eine optionale Link-Eigenschaft darf vollständig leer bleiben. Bei einem eingegebenen Wert muss die Adresse gültig sein; Links lassen sich in Tabelle und Karten öffnen.

### Unterknoten zählen
Blende in der Spaltenauswahl oder auf einer Kartenfläche **Direkte Unterknoten** oder **Alle Nachfahren** ein. Der erste Wert zählt nur die nächste Ebene, der zweite den ganzen Zweig ohne den Knoten selbst. Beide Werte sind schreibgeschützt. Filter und eingeklappte Zweige ändern sie nicht. Eine Verknüpfung zählt den Zweig ihres Ziels nicht nochmals mit.

Blende **Knotenposition** ein, um den Strukturpfad vom Wurzelknoten bis zum Knoten anzuzeigen, etwa 2.3.1. Die Nummerierung beginnt bei eins. Aufsteigendes Sortieren nach dieser Spalte stellt die ursprüngliche Baumreihenfolge wieder her. Filter, Sortierungen und eingeklappte Zweige ändern den Pfad nicht; nur Strukturänderungen tun dies.

Vergrößere oder verkleinere auf dem Handy die gesamte Tabelle vorübergehend proportional mit zwei Fingern zwischen 10 % und 100 % ihrer ursprünglichen Größe. Gespeicherte Spalteneinstellungen und andere Ansichten bleiben unverändert.

### Knotenebenen
- Am Anfang stehen häufig „Kategorie“ und „Element“. Du kannst sie umbenennen und geordnete Ebenen ergänzen, etwa „System → Projekt → Aufgabe“.
- Lege keine höhere Ebene unter einer niedrigeren ab. Wenn eine Position nicht erlaubt ist, prüfe die Ebene des Knotens und das Ziel.

### Beziehungen und Verknüpfungen: der Unterschied
- **Die Beziehung zum übergeordneten Knoten** beschreibt, warum ein Knoten darunter steht, etwa „Teil von“. Definiere Beziehungstypen über die Baumaktionen und wähle einen Typ beim Bearbeiten. Du kannst erlaubte Typen nach oben und nach unten einschränken.
- **Eine Verknüpfung** verweist auf einen Originalknoten im selben Baum. Wähle beim Anlegen eines Knotens „Als Verknüpfung hinzufügen“ und suche das Original. Beim Löschen der Verknüpfung bleibt das Original erhalten. Unter einer Verknüpfung können keine Zweige liegen.
- Verknüpfungen lassen sich mit allen Knoten, gar nicht, allein oder zusammen mit ihren Originalen anzeigen. Die Gruppierung ändert nur die Ansicht, nicht die tatsächliche Position.
- Die tatsächliche Beziehung zum übergeordneten Knoten, die erlaubten Typen und den **Ursprünglichen Knoten** findest du bei Bedarf unter **Allgemeine Zusatzinformationen**. Blende sie in der Tabelle oder auf der Karte ein oder öffne die vollständigen Details.

## 7. Aufgaben, Tests und Sprachen
### Aufgabentafel
- Öffne einen Aufgabenbaum und wähle das Raster. Wenn dort nur Projektkarten angezeigt werden, gehe hinunter zur Aufgabenebene.
- Ändere den Status unten an der Karte oder ziehe sie in eine andere Phase. Innerhalb einer Phase kannst du Karten bei unterstützter Ansicht umordnen.
- In den Formateinstellungen kannst du Phasen umbenennen, weitere ergänzen oder die zusätzlichen Phasen umordnen. Auf einem Handy sind Zeilen oft übersichtlicher, auf einem breiten Bildschirm Spalten.

### Aufgaben zuweisen
- Öffne das Menü der Aufgabenkarte. Der Eigentümer kann Aufgabenarten mit Namen und Farbe anlegen, ohne die Fortschrittsstufen zu ändern.
- Wer angemeldet ist und den Baum öffnen kann, kann Aufgaben zuweisen oder die Zuweisung entfernen. Zur Auswahl stehen der Eigentümer und Personen mit einem der beiden Bearbeitungsrechte. Nicht angemeldete Gäste können öffentliche Bäume lediglich lesen.
- Beim Wechsel erhalten die bisher und die neu zuständige Person eine Meldung in der App. In der Tabellenansicht kannst du in der Spalte „Zuständige Person“ nach Namen sortieren oder filtern.

### Tests
- Erstelle einen Testbaum. Füge eine Frage hinzu und lege Typ, Punkte und richtige Antwort fest. Ergänze bei Bedarf Antwortoptionen oder eine Erklärung.
- Beantworte Fragen nacheinander in der Folienansicht und öffne die Ergebnisse, um Antworten und Punkte zu prüfen. Die Eingabe hängt vom Fragetyp ab.
- Möchtest du nicht alle Fragen selbst schreiben, füge beim Erstellen des Baums das fertige Beispiel ein.
- Zum Üben zeigt die Fragekarte vorne Medien, Frage und Antwortoptionen, hinten die richtige Antwort und eine vorhandene Begründung. Nach einer Anpassung findest du die Standarddarstellung in den Ansichtseinstellungen wieder.

#### Eine Prüfung ablegen
Öffne in einem Fragenbaum das Symbol **Prüfung**. Lege die Anzahl der Fragen sowie einen Prozentsatz oder eine Mindestpunktzahl zum Bestehen fest. Aghsan zieht bewertbare Fragen zufällig und ohne Wiederholung. Bei Fragen mit Bild oder Video erscheint das jeweilige Medium. Die Navigation bleibt unten sichtbar. Die Schaltfläche für die erste offene Frage erscheint nur, wenn du bereits weiter bist. Sobald alle Fragen beantwortet sind, erscheint die Abgabe auf jeder Frage.

Wenn du die Prüfung schließt, bleiben Antworten und Position gespeichert. Beim erneuten Öffnen kannst du gleich fortsetzen. Nach der Abgabe siehst du die Zahl richtiger und falscher Antworten sowie die erreichten und möglichen Punkte. Öffne **Statistik → Prüfungsverlauf**, um abgeschlossene Versuche anzusehen oder zu löschen. Unvollständige Versuche und alte Summen ohne gespeicherte Versuchsdetails zählen nicht.

Aghsan verteilt die Fragen automatisch auf Kategorien und Unterkategorien, im Verhältnis zur Zahl der bewertbaren Fragen. Eine eigene Gesamtpunktzahl rechnet die Punkte um, ohne die Gewichtung zu ändern. Du kannst sie auch automatisch bestimmen lassen. Übernimm die Prüfungseinstellungen und speichere den Baum.

### Oberflächensprache und Datensprache
- Die App-Sprache übersetzt Schaltflächen und Menüs. Deine Namen und Beschreibungen werden nicht automatisch übersetzt.
- Übersetze Daten über das Übersetzungssymbol neben Schließen beim Hinzufügen, Bearbeiten oder in der Importvorschau. Wähle die Sprachen, gib die Texte ein und speichere.
- Nach Eingabe des Originalnamens kannst du Beziehungs- und Aufgabenarten, Knotenebenen, eigene Aufgabenphasen und gespeicherte Ansichten übersetzen.
- Mit dem Übersetzungswerkzeug im Arbeitsbereich prüfst du eine bestimmte Sprache. Leicht hinterlegte Tabellenwerte sind noch nicht übersetzt. Der Originaltext bleibt erhalten.
- Für Dokumente in einer anderen Sprache wählst du beim Export die gewünschte Sprache neben Schließen. Automatische Übersetzung ist nur verfügbar, wenn der Dienst eingerichtet ist.

## 8. Teilen, importieren und exportieren
### Einen Baum teilen
- Mit „Teilen“ kopierst du den Baumlink oder wählst auf unterstützten Handys eine App zum Weitergeben.
- Ein Link vergibt keine Zugriffsrechte. Wer keinen Zugriff hat, kann den Baum nicht öffnen. Prüfe die Sichtbarkeit neben dem Namen.
- Stelle einen Baum nur dann auf öffentlich, wenn andere ihn lesen sollen. Unter Umständen muss die Verwaltung die Veröffentlichung genehmigen. Prüfe vor dem Antrag auch die Anhänge.

- Der Freigabelink identifiziert den Baum. Beim Speichern einer Ansicht kann der Eigentümer sie als Standardansicht des Baums festlegen. Neue Leser übernehmen diese Darstellung, einschließlich Formatierung; bestehende persönliche Einstellungen bleiben erhalten. Übertrage portable Einstellungen per strukturiertem Export mit Einstellungen.

### Zugriff verwalten und Änderungen genehmigen
- Öffne den **Berechtigungsbaum** unter Grundlagenbäumen in der Bibliothek oder in den Einstellungen. Ordner, Gruppen und Bäume nutzen die normalen Baum-, Tabellen-, Raster- und Folienansichten. Verwaltungsaktionen zum gewählten Knoten werden separat geöffnet. Gruppen zeigen Eigentümer und berechtigt sichtbare Mitglieder, Bäume ihren Berechtigungsumfang. Ein Baum kann mehreren Gruppen angehören. Mitgliedschaft gilt nach E-Mail-Verifizierung. Bestehende Rechte bleiben erhalten, neue Freigaben nur über Gruppen. Öffentliche Sichtbarkeit und der Administrator-Codebaum bleiben getrennt.
- Wähle einen Baum und öffne den separaten Berechtigungsdialog nach dem Muster der Eigenschaftssichtbarkeit. Wähle **Gesamter Baum** oder **Nur Eigenschaften**, dann Kein Zugriff, Lesen, Bearbeiten mit Genehmigung oder Bearbeiten ohne Genehmigung. Einzelne Eigenschaften können Standardwerte übernehmen oder abweichen. Bearbeiten umfasst Hinzufügen und Entfernen von Eigenschaftswerten, nicht das Anlegen oder Löschen von Eigenschaftsdefinitionen. Beim Speichern des Vollumfangs werden Einzelausnahmen nach einem Hinweis entfernt.
- Mitglieder sehen keine Mitgliederlisten fremder Gruppen. Verweigerte Felder bleiben verborgen. Genehmigungspflichtige Leseanfragen früherer Versionen behalten ihren Schutz, bis der Eigentümer die Richtlinie ausdrücklich ändert; keine automatische Rechteerweiterung.
- Mitglieder sehen zulässige Eigenschaften in Baum-, Tabellen-, Raster- oder Folienansicht. Im Eigenschaftsumfang bleibt die Struktur geschützt. Gekoppelte Werte erfordern Rechte für alle betroffenen Felder. Teilrechte öffnen keine unbeschränkten Import-, Export- oder Speicherrouten.
- Genehmigungspflichtige Änderungen als Vorschlag einreichen. Der Eigentümer prüft im Berechtigungsbaum; Revision und Rechte werden erneut geprüft. Ein anderer ausstehender Vorschlag wird nicht stillschweigend ersetzt. Direkte Rechte speichern zulässige Bearbeitungen direkt. Einheitliche Vollbaumrollen behalten den bisherigen Vollbaumablauf; Freigaben und endgültiges Löschen bleiben Eigentümersache.
- Die Rechte werden im Baum ohne doppelte Listen für erhaltene/erteilte Freigaben verwaltet. Bibliotheksübersicht, vollständiger Pfad, öffentliche Sichtbarkeit, Aktivitätsverlauf und Medienkontrollen bleiben getrennt; Rechteänderungen werden protokolliert.

### Einen einzelnen Baum importieren oder exportieren
- Wähle auf Android mehrere Fotos, PDF-, Video- oder Audiodateien und teile sie mit Aghsan. Wähle das Ziel, benenne einzelne Dateien um oder schließe sie aus, prüfe die gemeinsame Vorschau und bestätige einmal. Andere Dokumentformate mit eigenen Zuordnungen bleiben einzeln in der Warteschlange. Maximal acht Dateien und 32 MiB insgesamt (16 MiB je Mediendatei); vor der Bestätigung wird nichts hochgeladen oder eingefügt.
- Import: Wähle eine Datei, prüfe die Vorschau, ordne bei Bedarf die Spalten zu und kontrolliere das Ergebnis, bevor du weiterarbeitest.
- Für externe Links siehe Links nach Quelle organisieren unten. Eine eingefügte YouTube-Playlist bleibt ein Link, ohne einzelne Videos.
- Für mehrere Sprachen öffnest du **Importsprachen** neben dem Schließen-Symbol und legst die Hauptsprache fest. Wähle eine Datei pro Sprache. Wenn du Text eingegeben hast, wähle auch dessen Sprache. Du kannst den Text als Hauptquelle oder als Übersetzung einer anderssprachigen Datei nutzen. Haben Text und Datei dieselbe Sprache, wähle die gewünschte Quelle. Knotenstruktur und Reihenfolge müssen übereinstimmen. Prüfe das Ergebnis in der Vorschau.
- Export: Wähle den ganzen Baum, gefilterte Ergebnisse, die aktuelle Ansicht, Favoriten oder die Auswahl. Verknüpfungen kannst du einbeziehen oder ausschließen.
- Wähle am Desktop **Datei → Aktuelle Ansicht exportieren** oder am Telefon **Baumaktionen → Aktuelle Ansicht exportieren**. Die Tabelle wird direkt mit sichtbaren Spalten und deren Reihenfolge als Excel exportiert, unabhängig von den regulären Exporteinstellungen. Der Baum öffnet den Druck direkt mit sichtbaren Zweigen und aktueller Reihenfolge. Im Raster wählst du die aktuelle Seite oder abwechselnd Vorder- und Rückseiten sowie die Kartenanzahl pro Zeile, wobei die Kartenproportionen erhalten bleiben. Der Folienexport öffnet den Druck direkt mit beiden Seiten untereinander in einer Spalte auf einer Hochformatseite pro Folie. Wähle im Druckdialog „Als PDF speichern“; sehr lange Inhalte werden nicht abgeschnitten, sondern auf einer weiteren Seite fortgesetzt.
- Wähle **Word oder PDF** zum Lesen und Teilen, **Excel** für Tabellen oder **JSON/YAML** zum späteren Import mit möglichst vollständiger Datenstruktur. Dokumentformate erhalten nicht immer alle Details.
- Beim Word-Export verweist eine Verknüpfung innerhalb des Dokuments auf das Original, wenn dieses ebenfalls exportiert wurde.
- Beim Import in einen bestehenden Baum wählst du **Hinzufügen**, **Ersetzen** oder **Zusammenführen**. Hinzufügen erstellt Knoten. Ersetzen und Zusammenführen gleichen vollständige Originalnamenspfade unter dem ausgewählten Elternknoten ab, behalten IDs und können fehlende Pfade anlegen. Ersetzen ändert gelieferte Werte; beim normalen Zusammenführen bleiben vorhandene Einzelwerte bei leeren Eingaben erhalten und Mehrfachwerte werden ohne Duplikate ergänzt. Nicht erwähnte Knoten und Felder bleiben in beiden Modi unverändert. Prüfe den Sicherheitsbericht: Sperren stoppen den Import, Warnungen und Reparaturen müssen bestätigt werden.
- Für gezielte Aktualisierungen wähle im Import **Tabelle mit vollständigen Pfaden** (JSON, CSV, TSV oder XLSX) oder **Dateien mit Pfadnamen** und Ersetzen oder Zusammenführen. Tabellen brauchen eine Pfadspalte (vollständig ab Wurzel); ordne weitere Spalten Eigenschaften oder bearbeitbaren Knotenfeldern zu. `Küche__Besteck.png` bezeichnet Küche > Besteck. Prüfe Zuordnungen und alte/neue Werte. Kläre uneindeutige Tabellenzeilen vor dem Anwenden; Dateien kannst du überspringen. Leere Tabellenzellen bleiben unbeachtet, außer du aktivierst beim Ersetzen ausdrücklich das Leeren zugeordneter Felder. Wähle ggf. Hauptdatei oder zusätzliche Datei. Hier werden keine Knoten angelegt. Bei Testkorrekturen gib den Fragetext oder ein geordnetes JSON-Array mit unveränderter Anzahl der Antwortoptionen an; richtige Antwortpositionen und Medien bleiben bestehen.
- Wähle ZIP für ein Datenarchiv mit genau einer JSON-, YAML-, CSV- oder TSV-Datendatei und ausschließlich den referenzierten Dateien. Gib relative Pfade an, z. B. `file:media/besteck.png`. Fehlerhafte oder nicht referenzierte Dateien blockieren den Import. Prüfe vor dem Anwenden die Vorschau.
- Öffne für ein vollständiges Bildpaket den Zielbaum und wähle das spezielle Bild-ZIP (bis zu 2.500 Bilder und 256 MiB, Abgleich über vollständige Pfade). Nach Vorschau und Bestätigung ersetzt die Zusammenführung nur die Bilder vorhandener zugeordneter Knoten, ohne neue Knoten anzulegen. Verwende die normale Dateiauswahl und speichere den Baum anschließend.
- Beim strukturierten Export wähle Daten allein, Daten mit Einstellungen oder nur Einstellungen. Enthält eine Baumdatei Einstellungen, kannst du sie ignorieren, ersetzen oder zusammenführen. Eine reine Einstellungsdatei zielt auf einen vorhandenen bearbeitbaren Baum; sie erzeugt keine Knoten. Beim Ersetzen werden fehlende übertragbare Optionen zurückgesetzt, beim Zusammenführen bleiben ausgelassene Einstellungen erhalten.

### Links nach Quelle organisieren

- Wähle im **Import** die Quelle **Externe Links**. Füge Links zeilenweise ein; mit `Titel | https://example.com/artikel` kannst du selbst einen Titel angeben. Der Abruf öffentlicher Videometadaten ist vorübergehend nicht verfügbar. Für eine optionale Beschreibung nutze `Titel | URL | Beschreibung`. Die Kategorisierung nutzt selbst eingegebene Titel/Beschreibungen; schalte sie für eine manuelle Zuordnung aus.
- Wähle einen neuen Baum und aktiviere **Links nach Quelle unter Externe Links organisieren**. Pro Import sind bis zu 100 Links aus acht Quellen möglich. Prüfe **Linkvorschau**, anschließend **Quellenimport bestätigen**. Aghsan erstellt oder nutzt den Hauptordner Externe Links mit einem Inhaltsbaum je Quelle. Bereits vorhandene kanonische Links, auch archivierte, werden übersprungen; abweichende Parameter und Fragmente beliebiger URLs bleiben erhalten.
- Alternativ wähle **Exportdatei mit Links wählen**. Unterstützt werden die dokumentierte YouTube-Playlist-CSV mit Überschrift `Video ID` und optional `Playlist Video Creation Timestamp` oder erkannte TikTok-JSON-Abschnitte **Like List** / **Favourite Videos** mit vollständigen TikTok-Videolinks. Nicht jedes Exportformat und nicht jede Likes-Playlist wird unterstützt. TXT-Links stattdessen einfügen. Maximal 2 MB, 100 unterschiedliche Links und 1.000 Datenzeilen; unbekannte oder fehlerhafte Datensätze werden abgelehnt. Nur kanonische Links gelangen in die private Quellenimportvorschau. Andere Profilabschnitte, Nachrichten und Kontoinformationen werden nicht importiert; kein Metadatenabruf, keine KI und kein Videodownload. Vor dem Anlegen der Knoten prüfen und bestätigen.
- Öffne in einem eigenen, bearbeitbaren, privaten Quellenbaum Baumaktionen > Import und Export > **Nicht kategorisierte Links ordnen**. Prüfe vorgeschlagene Pfade, bestätige und speichere den Baum. Die lokale Kategorisierung verwendet eindeutige bestehende Kategorien und kann bei mindestens zwei nicht kategorisierten Links mit einem gemeinsamen bekannten Unterthema eine genauere Ebene vorschlagen. Aus Notizen zweier verschiedener bereits kategorisierter Links mit zwei gemeinsamen Begriffen und ohne konkurrierende Kategorie kann sie eine eigene Kategorie vorschlagen. Unklare Links bleiben nicht kategorisiert; keine Videoanalyse und kein automatisches Umordnen im Laufe der Zeit.

- Zum Aufräumen bekannter Duplikate öffne in einem eigenen, bearbeitbaren, privaten Quellenbaum Baumaktionen > Import und Export > **Doppelte Links archivieren**. Wähle eine Gruppe, **Original behalten** und bei den gewünschten Kopien **Ins Archiv verschieben**. Klicke **Archivierung prüfen**, prüfe alte und neue Pfade, übernimm und speichere (oder mache die Änderung vor dem Speichern rückgängig). Nur geeignete ausgewählte Blattknoten werden verschoben; unklare oder konfliktbehaftete Bewegungen werden gestoppt. Eine fehlende Archivkategorie wird erst beim Anwenden der bestätigten Vorschau angelegt. Keine Löschung, automatische Speicherung oder Verfügbarkeitsprüfung. Archivierte Links verhindern weiterhin Duplikate; zur Wiederherstellung verschiebe einen Knoten manuell heraus.

> **Google-Quellen** ist bis zur Datenschutz- und Aufbewahrungsprüfung pausiert. Direkte Google-Kontoverbindung, Abruf und Synchronisierung stehen derzeit nicht zur Verfügung. Verwende stattdessen den manuellen Import oder eine erkannte Exportdatei. Bei einer vorhandenen Verbindung bleiben Statusanzeige, Abbruch, Pausieren und Trennen möglich. Die vorbereitete tägliche Prüfung ist standardmäßig aus und bedeutet nicht, dass eine Zeitaufgabe läuft. Fehlende oder fehlgeschlagene Quellenabfragen führen nie zu Löschung oder Archivierung.

### Mehrere Bäume oder die ganze Bibliothek als Datei sichern
- Wähle in „Grundlagenbäume → Hauptbibliothek“ den Export und dann „Ausgewählte Bäume“ oder „Alle“. Bei einem markierten Ordner wird sein Inhalt einbezogen. Die üblichen Exporteinstellungen gelten für alle ausgewählten Einträge.
- Die Archivdatei enthält einen Bibliotheksordner und seine Unterordner. Jeder Baum wird als Datei im gewählten Format abgelegt.
- Zum Wiederherstellen importierst du in der erweiterten Verwaltung eine ZIP-Datei. Prüfe die Bäume und Ordner in der Vorschau. Der Import erstellt neue private Bäume, statt vorhandene zu überschreiben.

> Wenn du die Daten später wieder in Aghsan importieren willst, wähle ein strukturiertes Format. Speichere die Knoten-IDs mit, besonders bei Bäumen mit Verknüpfungen.

## 9. Konto und Hilfe
### Die App anpassen
- Klicke unten in der Seitenleiste auf deinen Kontonamen, um die Kontoeinstellungen zu öffnen.
- Unter „Einstellungen“ änderst du Sprache, Aussehen und Animationen. Im „Oberflächenmodus“ kannst du zwischen einfach und erweitert wechseln und die sichtbaren Werkzeuge anpassen. Daten und Zugriffsrechte bleiben unverändert.
- Melde dich auf gemeinsam genutzten Geräten ab. Nutze bei einem vergessenen Passwort die Wiederherstellung und folge den angezeigten Schritten.
- Unter **Einstellungen > Anwendungseinstellungen** importierst oder exportierst du App-Einstellungen als JSON oder stellst die Standardwerte wieder her. Beim Import wählst du Ersetzen oder Zusammenführen. Wähle beim Zurücksetzen die gewünschten Gruppen. Anwendungseinstellungen werden getrennt von Baumeinstellungen übertragen; Kontodaten, Bauminhalte und Prüfungshistorie sind ausgeschlossen.

### Profilbild und Nutzersuche
- Wähle oder entferne oben in den **Kontoeinstellungen** dein Profilbild. Klicke dann auf **Änderungen speichern**.
- Wähle die Sichtbarkeit und klicke auf **Änderungen speichern**. Deine Anmelde-E-Mail erscheint nicht in der Suche.
- Öffne **Personen und Nachrichten** in den Kontoeinstellungen. Aktiviere deine Sichtbarkeit, um Kontakt anzufragen. Nachrichten sind nach Annahme der Anfrage möglich.

### Erweiterte Verwaltung nur bei Bedarf
- Im Baum „Hauptbibliothek“ verwaltest du tatsächliche Ordner und Bäume. Die Bäume für Oberfläche, Aktionen und Einstellungen sowie Code zeigen den Aufbau der App oder bieten Anpassungen, sofern dein Konto sie erlaubt.
- Für deine eigenen Bäume brauchst du keine erweiterte Verwaltung.

### Sicherheit, Datenschutz und Wiederherstellung
- Bäume sind standardmäßig privat; wähle Lesen, Bearbeiten mit Genehmigung oder direktes Bearbeiten. Der Server prüft Eigentum und Berechtigungen für Daten und Anlagen; anonyme Besucher können nicht bearbeiten.
- Passwörter werden als PBKDF2-SHA256-Prüfwerte mit zufälligen Salzen statt im Klartext gespeichert. Sitzungen laufen ab und werden beim Zurücksetzen des Passworts widerrufen.
- Sensible Anfragen werden begrenzt und anhand ihrer Herkunft geprüft; Token zur Kontowiederherstellung sind bei eingerichtetem Dienst befristet und nur einmal verwendbar.
- Importprüfung vor dem Speichern weist doppelte Pfade und IDs, Zyklen und ungültige Werte ab; Versionsprüfungen verhindern widersprüchliche gleichzeitige Änderungen.
- Private Sicherungen von Bäumen und Anlagen werden per SHA-256-Prüfsumme verifiziert; Wiederherstellungen erfolgen als separate Kopien ohne Überschreiben des Originals. Baumeigentümer können das Aktivitätsprotokoll einsehen.

### Wenn etwas nicht klappt
- **Meine Bäume fehlen:** Prüfe das Konto, setze die Bibliothekssuche zurück und kontrolliere die Gruppierung.
- **Ein Knoten fehlt:** Klappe die Zweige auf, lösche Suche und Filter und prüfe, ob du nur Favoriten oder Verknüpfungen anzeigst.
- **Eine Schaltfläche fehlt:** Prüfe den Oberflächenmodus, das Menü mit den drei Punkten, die Ansicht und deine Rechte. Manche Schaltflächen erscheinen nur, wenn die Aktion möglich ist.
- **Die Exportdatei fehlt:** Prüfe die Downloads des Browsers. Falls Aghsan eine Schaltfläche „Herunterladen“ anzeigt, klicke darauf, sobald die Datei bereitsteht.
- **Eine Funktion ausprobieren:** Nutze zuerst die Einführungstour oder einen Baum mit Beispieldaten.

> Diese Anleitung gilt für die Webversion. Am Handy können Schaltflächen anders angeordnet sein; am Desktop gibt es zusätzliche Menüs.

## 10. Softwarearchitektur und Qualität

- Bei der Prüfung von Version 3.8.40 am 30. Dezember 2026 bestanden alle 706 automatisierten Tests in 132 Testdateien, darunter Datenlogik, Oberfläche, APIs, Berechtigungen, Import/Export und Sicherungen.
- Ein gemeinsames, von den vier Ansichten unabhängiges Datenmodell mit getrennten Schichten für Fachlogik, Oberfläche, Dienste und Speicherung erleichtert Wartung und Entwicklung.
- React und TypeScript für die Oberfläche, Cloudflare Workers im Backend, D1 für strukturierte Daten und R2 für Anlagen; strukturierte Formate und APIs unterstützen den Datenaustausch.
- Große Bäume nutzen segmentierte Speicherung und schrittweise Darstellung; ein Speicher-/Lese-Test mit 12.000 Knoten war erfolgreich. Datei- und Datengrößenlimits gelten weiterhin.
