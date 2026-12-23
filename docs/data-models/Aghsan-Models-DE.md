# Aghsan | Modelle und Felder

## 1. Modellübersicht

### Bibliothek und Bäume

1. Bibliotheksübersicht
2. Ordner
3. Baumtyp
4. Baum
5. Knoten
6. Knotenebene
7. Baumübersicht in der Bibliothek
8. Beziehungstyp
9. Eigenschaftsdefinition
10. Eigenschaftswert
11. Änderungsdaten eines Knotens
12. Name der bearbeitenden Person
13. Textübersetzung
14. Namensübersetzung für einen Baum, Ordner oder Typ

### Aufgaben und Tests

15. Einstellungen für Aufgabenphasen
16. Zusätzliche Aufgabenphase
17. Angezeigte Aufgabenphase
18. Testfrage
19. Testergebnis
20. Benutzerantwort

### Benutzereinstellungen und Ansichten

21. Profil
22. Sprachpaket
23. Oberflächenmodus
24. Anpassung der App-Oberfläche
25. Position einer Aktion
26. Element im Systembaum
27. Zuordnung eines Elements im Systembaum
28. Navigationszustand im Baum
29. Gespeicherte Ansicht
30. Einstellungen für Tabellenspalten
31. Filterregel
32. Suchoptionen
33. Sortierung
34. Kartenvorderseite und Kartenrückseite
35. Kartenfeld
36. Format der Baumansicht
37. Folienformat
38. Layout der Aufgabentafel
39. Aufgabeneffekte
40. Favoriten
41. Zuletzt geöffnete Bäume
42. Geräteeinstellungen
43. Lokaler Entwurf
44. Anzeigeeinstellung für das Bibliotheksarchiv

### Import, Export und Sicherung

45. Importeinstellungen
46. Zuordnung der Importspalten
47. Importquelle
48. Exporteinstellungen
49. Exportumfang
50. Bibliotheksarchiv
51. Ordner im Archiv
52. Baumtyp im Archiv
53. Baum im Archiv
54. Datei im Archiv
55. Sicherungsverzeichnis
56. Baum in der Sicherung
57. Anhang in der Sicherung
58. Plan des Datenassistenten
59. Vom Assistenten vorgeschlagene Aktion

### Konto und Sicherheit

60. Konto in der App
61. Anfrage zum Zurücksetzen des Passworts
62. Kontakteinstellungen
63. Sichtbares Konto
64. Kontakt
65. Kontaktnachricht

### Datenbanktabellen

66. Kontodatensatz
67. Sitzungsdatensatz
68. Anmeldeversuche
69. Kontotoken-Datensatz
70. Baumdatensatz
71. Ordnerdatensatz
72. Baumtypdatensatz
73. Anhangsdatensatz
74. Teil der Baumdaten
75. Sperre einer Wartungsaufgabe
76. Bibliotheksrevision
77. Position eines geteilten Baums
78. Einstellungsdatensatz

### Tabellen zur Zusammenarbeit

79. Einzelne Baumberechtigung
80. Änderungsvorschlag für einen Baum
81. Abschnitt eines Änderungsvorschlags
82. Aufgabenart
83. Zusammenarbeit an einer Aufgabe
84. Meldung zur Aufgabenzuweisung

## 2. Felder je Modell

### Bibliothek und Bäume

**1. Bibliotheksübersicht**

Aktueller Benutzer, Bäume, Ordner, Baumtypen, Reihenfolge in der Bibliothek, Versionsnummer der Bibliothek.

**2. Ordner**

ID, Eigentümer, Übergeordneter Ordner, Name, Übersetzter Name, Farbe, Reihenfolge, Archivstatus.

**3. Baumtyp**

ID, Eigentümer, Name, Übersetzter Name, Symbol, Farbe, Verhalten des Typs.

**4. Baum**

ID, Eigentümer, Ordner, Name, Übersetzter Name, Typ, Farbe, Sichtbarkeit, Status des Veröffentlichungsantrags, Knoten, Eigenschaftsdefinitionen, Knotenebenen, Beziehungstypen, Aufgabenphasen, Verweise auf Anhänge, Änderungsdaten der Knoten, Änderungsdaten des Entwurfs, Version, Letzte Aktualisierung, Momentaufnahme der Bibliothek, Archivstatus.

**5. Knoten**

ID, Übergeordneter Knoten, Kategorie oder Element, Ebene, Name, Farbe, Datei oder Bild, Beschreibung, Eigenschaftswerte, Reihenfolge, Originalknoten bei einer Verknüpfung, Beziehungstyp zum übergeordneten Knoten, Erlaubte Beziehungen zum übergeordneten Knoten, Erlaubte Beziehungen zu untergeordneten Knoten, Aufgabenstatus, Abgeschlossen?, ID der Aufgabenphase, Fragedaten, Bestehensgrenze, Übersetzungen, Quelle, Sichtbarkeit, Typ und Veröffentlichungsstatus in der Bibliotheksverwaltung, Archivstatus in der Bibliotheksverwaltung. Optionale Nummer für temporäre Ebenen.

**6. Knotenebene**

ID, Name, Übersetzter Name.

**7. Baumübersicht in der Bibliothek**

ID, Eigentümer, Ordner, Typ, Name, Übersetzter Name, Sichtbarkeit, Farbe, Archivstatus.

**8. Beziehungstyp**

ID, Name, Übersetzter Name.

**9. Eigenschaftsdefinition**

ID, Name, Typ, Optionen, Untereigenschaften, Art der automatischen Vorbelegung, Standardwert, Schreibgeschützt, Pflichtwert, Gültige Ebenen, Übersetzbar, Übersetzungen.

**10. Eigenschaftswert**

ID, Name, Wert, Manuell eingegebener Wert, Übersetzungen, Untergeordnete Werte.

**11. Änderungsdaten eines Knotens**

Erstellt am, Erstellt von, Geändert am, Geändert von.

**12. Name der bearbeitenden Person**

Hauptname, Arabischer Name.

**13. Textübersetzung**

Originaltext, Übersetzungen nach Sprache.

**14. Namensübersetzung für einen Baum, Ordner oder Typ**

Originalname, Übersetzte Namen nach Sprache.

### Aufgaben und Tests

**15. Einstellungen für Aufgabenphasen**

Namen der Grundstatus, Zusätzliche Phasen vor „In Bearbeitung“, Zusätzliche Phasen danach, Reihenfolge der Phasen, Übersetzte Namen je Phase.

**16. Zusätzliche Aufgabenphase**

ID, Name.

**17. Angezeigte Aufgabenphase**

ID, Name, Grundstatus, Übersetzter Name.

**18. Testfrage**

Fragetyp, Fragetext, Punkte, Antwortoptionen, Richtige Antwort, Erklärung bei richtiger Antwort, Erklärung bei falscher Antwort.

**19. Testergebnis**

Erreichte Punkte, Mögliche Punkte, Anzahl beantworteter Fragen, Gesamtzahl der Fragen.

**20. Benutzerantwort**

Knoten-ID, Antwort des Benutzers.

### Benutzereinstellungen und Ansichten

**21. Profil**

Hauptname, Arabischer Name, Anzeige des Namens je nach Sprache.

**22. Sprachpaket**

Sprachcode, Name, Schreibrichtung, Übersetzungen der Oberfläche, Übersetzungen der Daten.

**23. Oberflächenmodus**

Aktueller Modus, Funktionen im einfachen Modus, Funktionen im erweiterten Modus.

**24. Anpassung der App-Oberfläche**

Reihenfolge der Gruppen, Elemente in der Kopfleiste, Ausgeblendete Elemente der Kopfleiste, Reihenfolge der Ansichten, Werkzeuge je Bildschirmgröße, Ausgeblendete Werkzeuge, Positionen der zusätzlichen Werkzeuge, Positionen der Aktionen, Tastenkürzel.

**25. Position einer Aktion**

Aktions-ID, ID der übergeordneten Gruppe, Reihenfolge.

**26. Element im Systembaum**

Symbol, Zuordnung zur Oberfläche oder Aktion, Dateipfad, Befehl für das Tastenkürzel.

**27. Zuordnung eines Elements im Systembaum**

Art der Zuordnung, ID der Gruppe, des Werkzeugs, des Tastenkürzels oder der Einstellung.

**28. Navigationszustand im Baum**

Ansicht, Kartenseite, Ausgewählter Knoten, Aktueller Zweig, Aufgeklappte Knoten, Ein- oder ausgeklappte Details, Foliennummer.

**29. Gespeicherte Ansicht**

ID, Name, Ansicht, Suchtext, Suchoptionen, Filter, Sortierung (Spalte, Richtung, optionale Reihenfolge fester Werte und Priorität der fixierten Sortierspalten), Spalteneinstellungen, Layout der Aufgabentafel, Übersetzter Name.

**30. Einstellungen für Tabellenspalten**

Fixierte Spalten, Ausgeblendete Spalten, Reihenfolge der fixierten Spalten, Reihenfolge der nicht fixierten Spalten, Spaltenbreiten, Version der Sichtbarkeit der Testfelder, Version der Sichtbarkeit der Änderungsfelder.

**31. Filterregel**

Art der Übereinstimmung, Wert, Mehrere Werte, Ausschluss, Groß- und Kleinschreibung beachten, Verknüpfung (UND/ODER; optional).

**32. Suchoptionen**

Zu durchsuchendes Feld, Art der Übereinstimmung, Wert, Mehrere Werte, Ausschluss, Groß- und Kleinschreibung beachten. Optional: Logikfilter mit geordneten Paaren (Name, Ausdruck) und einem Ergebnisausdruck.

**33. Sortierung**

Feld, Richtung, optionale Reihenfolge fester Werte (einschließlich „Ohne Wert“), optionale Prioritäten fixierter Sortierspalten.

**34. Kartenvorderseite und Kartenrückseite**

Felder auf der Vorderseite, Felder auf der Rückseite, Titel auf der Rückseite anzeigen.

**35. Kartenfeld**

Feld-ID, Namen anzeigen, Vorlage für die Anzeige des Werts.

**36. Format der Baumansicht**

Zeilendichte, Abstand zwischen Ebenen, Hilfslinien.

**37. Folienformat**

Folienzähler, Bildanpassung, Übergangsanimation.

**38. Layout der Aufgabentafel**

Automatisch, Spalten oder Zeilen.

**39. Aufgabeneffekte**

Abgeschlossene Aufgabe durchstreichen, Blockierte Aufgabe rot anzeigen.

**40. Favoriten**

Liste der IDs favorisierter Knoten.

**41. Zuletzt geöffnete Bäume**

Liste der IDs der zuletzt geöffneten Bäume.

**42. Geräteeinstellungen**

Breite der Seitenleiste, Seitenleiste einklappen, Detailbereich auf dem Desktop einklappen, Größe des Detailbereichs, Anzahl der Rasterspalten.

**43. Lokaler Entwurf**

Schlüssel, Eigentümer, Baum-ID, Datum der Aktualisierung, Ausgangsversion, Bauminhalt.

**44. Anzeigeeinstellung für das Bibliotheksarchiv**

Archivierte anzeigen.

### Import, Export und Sicherung

**45. Importeinstellungen**

Eingebettete Daten verwenden, Vorlage, Einrückung, Kopfzeile, Dokumentspalten, Schriftgröße der Überschrift, Schreibrichtung, Spaltenzuordnung.

**46. Zuordnung der Importspalten**

Spalte mit dem Namen, ID, Übergeordneter Knoten, Darstellung, Beschreibung, Farbe, Bild, Tiefe, Eigenschaften, Wert für Kategorie, Wert für Element.

**47. Importquelle**

Format, Spalten, Datensätze, Knoten, Text, Eigenschaftsdefinitionen, Aufgabenphasen, Knotenebenen, Beziehungstypen, Baumfarbe, Warnungen, Bilder, Eingebettete Daten vorhanden.

**48. Exporteinstellungen**

Zeilenreihenfolge, Verknüpfungen einbeziehen, Farbe der Überschriften, Kompakte Ansicht, Farbe, Schriftart, Größe, Schreibrichtung, Summe, Sprache der Einstellungen, Datensprache, Dokumentsprache, Titel des Inhaltsverzeichnisses, Spalten pro Seite, Seitenzahlen, Inhaltsverzeichnis anzeigen, Vorlage, Bilddarstellung, Excel-Formatierung, Felder.

**49. Exportumfang**

Alles, Filterergebnisse, aktuelle Ansicht, Favoriten oder Auswahl.

**50. Bibliotheksarchiv**

Formatname, Versionsnummer, Ordner, Typen, Bäume, Anhänge.

**51. Ordner im Archiv**

ID, Name, Farbe, Übersetzungen, Übergeordneter Ordner, Reihenfolge.

**52. Baumtyp im Archiv**

ID, Name, Farbe, Übersetzungen, Symbol, Verhalten.

**53. Baum im Archiv**

ID, Name, Farbe, Übersetzungen, Ordner, Typ, Reihenfolge, Knoten, Eigenschaftsdefinitionen, Knotenebenen, Beziehungstypen.

**54. Datei im Archiv**

ID, Dateiname, Dateiformat.

**55. Sicherungsverzeichnis**

Format, Version, ID, Erstellungszeit, Bäume, Anhänge.

**56. Baum in der Sicherung**

ID, Name, Anzahl der Knoten, Baumdatei, Prüfsumme der Datei.

**57. Anhang in der Sicherung**

ID, Dateiname, Dateiformat, Dateipfad, Prüfsumme der Datei.

**58. Plan des Datenassistenten**

Zusammenfassung, Liste der Aktionen.

**59. Vom Assistenten vorgeschlagene Aktion**

Art der Aktion, Knoten-ID, ID des übergeordneten Knotens, Kategorie oder Element, Name, Beschreibung, Farbe.

### Konto und Sicherheit

**60. Konto in der App**

ID, E-Mail-Adresse, Rolle, Passwortänderung erforderlich, E-Mail-Adresse bestätigt.

**61. Anfrage zum Zurücksetzen des Passworts**

Status, Sprache, Zeitpunkt der Anfrage, Zeitpunkt des letzten Versuchs, Vom Administrator gestartet?.

**62. Kontakteinstellungen**

Sichtbarkeit in der Suche, Profilbild.

**63. Sichtbares Konto**

Konto-ID, Anzeigename, Arabischer Name bei Aktivierung, Profilbild vorhanden?.

**64. Kontakt**

Zwei Benutzer-IDs, ID des Anfragenden, Status, Nachrichten.

**65. Kontaktnachricht**

ID, Absender, Text, Sendezeit.

### Datenbanktabellen

**66. Kontodatensatz**

ID, E-Mail-Adresse, Zufallswert für die Passwortprüfung, Passwort-Hash, Rolle, Passwortänderung erforderlich, E-Mail-Adresse bestätigt, Erstellungsdatum.

**67. Sitzungsdatensatz**

Hash des Sitzungstokens, Benutzer-ID, Ablaufzeit.

**68. Anmeldeversuche**

Prüfschlüssel, Anzahl der Versuche, Ablaufzeit.

**69. Kontotoken-Datensatz**

Token-Hash, Benutzer-ID, Zweck, Ablaufzeit, Verwendungsstatus.

**70. Baumdatensatz**

ID, Eigentümer, Ordner, Name, Typ, Sichtbarkeit, Veröffentlichung ausstehend, Daten oder Speicherverweis, Version, Letzte Aktion, Letzte Aktualisierung, Verweise auf Anhänge, Eigenschaftsdefinitionen, Farbe, Aufgabenphasen, Archivstatus.

**71. Ordnerdatensatz**

ID, Eigentümer, Übergeordneter Ordner, Name, Farbe, Reihenfolge, Archivstatus.

**72. Baumtypdatensatz**

ID, Eigentümer, Name, Symbol, Farbe, Verhalten des Typs.

**73. Anhangsdatensatz**

ID, Eigentümer, Dateiformat.

**74. Teil der Baumdaten**

ID, Baum-ID, Revisions-ID, Position, Inhalt, Erstellungszeit.

**75. Sperre einer Wartungsaufgabe**

ID, Token, Ablaufzeit.

**76. Bibliotheksrevision**

Eigentümer, Revisionsnummer, Aktions-ID.

**77. Position eines geteilten Baums**

Benutzerkonto, Baum-ID, Ordner des Benutzers.

**78. Einstellungsdatensatz**

Eigentümer, Name der Einstellung, Wert, Letzte Aktualisierung.

### Tabellen zur Zusammenarbeit

**79. Einzelne Baumberechtigung**

Baum-ID, Konto-ID, Rolle, Letzte Änderung.

**80. Änderungsvorschlag für einen Baum**

ID, Baum-ID, Verfasserkonto, Ausgangsrevision, Erstellungszeit, Anzahl der Knoten, Anhangsreferenzen.

**81. Abschnitt eines Änderungsvorschlags**

Vorschlags-ID, Position, Inhalt.

**82. Aufgabenart**

ID, Baum-ID, Name, Farbe, Übersetzter Name.

**83. Zusammenarbeit an einer Aufgabe**

Baum-ID, Knoten-ID, ID der Aufgabenart, Konto der zuständigen Person, Aufgabenname, Letzte Änderung.

**84. Meldung zur Aufgabenzuweisung**

ID, Empfängerkonto, Baum-ID, Knoten-ID, Art der Meldung, Aufgabenname, Erstellungszeit, Lesezeit.

## Ergänzungen zum Datenmodell

**4. Baum**

Optionaler Prüfungsplan: Fragenzahl, optionale Gesamtpunktzahl und eine Bestehensgrenze (Prozent oder Punkte). Gespeichert in Revisionsblöcken mit dem Präfix exam: (74); gehört zum Baum im Archiv (53) und in der Sicherung.

**5. Knoten**

Optionales Kennzeichen preserveSiblingOrder: erhält nach einer ausdrücklich bestätigten Löschung die sichtbare Reihenfolge gleichgeordneter Knoten. Die Anzahl direkter und aller Nachkommen wird berechnet, nicht gespeichert.

**29. Gespeicherte Ansicht**

Ein optionaler Schnappschuss enthält die Formate aller vier Ansichten, darunter Rasterspaltenzahl, Aufgabentafel, Kartenseiten und die Einstellung zum Wenden per Klick je Kartenansicht. Ältere Stände können ihn auslassen.

**34–35. Kartenseiten und Kartenfelder**

Je Seite lassen sich Titelsichtbarkeit und Anzeigevorlage speichern. Felder können als ausgeblendet gekennzeichnet sein. Folien und Raster können getrennte Einstellungen haben; eine optionale Verknüpfung bestimmt die aktive Quelle. Quizkarten können als klassische Darstellung gekennzeichnet sein.

**78. Voreinstellung**

Der Prüfungsverlauf gehört zum Konto und Baum (bei Gästen zum Browser). Er umfasst Einstellungen, einen fortsetzbaren Entwurf (Frage-IDs, Position und Antworten) und abgeschlossene Versuche (ID, Datum, Punkte, Bestehensstatus und Zahl richtiger/falscher Antworten). Der Verlauf gehört nicht zum Baumarchiv.
