# Entwicklungsstand und Planung

## 1.1.0 – Unsichere Duplikate bereinigen & Textkorrektur

Stand 25.12.2026: umgesetzt, automatisiert getestet, manuell in Thunderbird bestätigt, als `dist/MailFolderCompare-1.1.0.xpi` gebaut und als GitHub-Release `v1.1.0` veröffentlicht (sowie auf `tabbert.dev` auf `v1.1.0` aktualisiert; bereit zum Nachreichen auf ATN).

- Doppeltes „unten unter“ in `syncHint` (DE) entfernt und englisches Pendant geglättet.
- **Duplikate suchen und bereinigen:** Als **Unsicher** eingestufte Gruppen sind jetzt ausdrücklich per Einzel-Checkbox oder per Sammelbutton **Unsichere Kopien auswählen** für den Papierkorb wählbar. `createMovePlan` bleibt standardmäßig ohne `unsicher`, unterstützt aber `{ allowUncertain: true }` mit unverändertem Keeper-Schutz (mindestens ein Exemplar pro Gruppe bleibt immer im Ordner). Die Löschvorschau zeigt eine Warnung, ein **Unsicher**-Badge und einen angepassten Bestätigungstext, sobald unsichere Kopien enthalten sind.
- Sammelauswahl (`selectTierCopies`) ersetzt vorherige Einzelauswahlen derselben Sicherheitsstufe sauber.
- Fehlenden Zeilenumbruch zwischen Gruppenüberschrift und Hinweis „Mindestens ein Exemplar bleibt im Ordner.“ in der Duplikatansicht behoben (`.group > .hint` in `src/compare.css`).
- **Automatisierte Tests (simuliert, synthetische Daten):** 56 Tests bestanden (inkl. `.group > .hint`-CSS-Check, `syncHint`-Prüfung sowie Einzel-/Sammelauswahl, Warnhinweis, Bestätigungstext und Keeper-Schutz).
- **Paketprüfung:** `dist/MailFolderCompare-1.1.0.xpi` inkl. `icons/` und `_locales/` gebaut und per `python3 -m zipfile -t` fehlerfrei geprüft.
- **Manueller Test in Thunderbird am 25.12.2026 bestätigt:** korrigierter Text in `syncHint`, Einzel-Checkboxen und Sammelbutton **Unsichere Kopien auswählen**, Löschvorschau mit Warnhinweis, **Unsicher**-Badge, angepasstem Bestätigungstext sowie Keeper-Schutz („Original behalten“).

## 1.0.0 – Erstes stabiles Release

Stand 24.12.2026. Alle Kernfunktionen aus `0.1`–`0.5.1` sind umgesetzt und in Thunderbird bestätigt. Das offizielle Release `v1.0.0` ist auf GitHub veröffentlicht (`DennisTabbert/thunderbird-mail-folder-compare`) und am 24.12.2026 auf `addons.thunderbird.net` (`https://addons.thunderbird.net/addon/mailfolder-compare/`) eingereicht worden.

- Eigenes Icon-Set (`src/icons/icon.svg`, `icon-{16,32,48,64,96,128}.png`) sowie Tab-Favicons in allen drei Add-on-Seiten ergänzt.
- `src/manifest.json` um `homepage_url` und `developer` erweitert; Kurzbeschreibungen in Deutsch und Englisch auf den vollen `1.0.0`-Funktionsumfang aktualisiert; Berechtigungen bleiben minimal (`menus`, `accountsRead`, `messagesRead`, `downloads` + optionales `messagesMove`, kein `messagesDelete`).
- `docs/ATN.md` enthält fertige englische und deutsche Texte für ATN-Kurzbeschreibung, Beschreibung, Datenschutzrichtlinie und Reviewer-Hinweise.
- **Automatisierte Tests (simuliert, synthetische Daten):** 56 Tests bestanden (inkl. Manifest-/Icon-Signatur-Check und statischer Sicherheitsprüfung auf `innerHTML`/`outerHTML`/`eval`/`new Function`/`fetch`/`XMLHttpRequest`/`messages.delete`).
- **Paketprüfung:** `dist/MailFolderCompare-1.0.0.xpi` inkl. `icons/` und `_locales/` gebaut und per `python3 -m zipfile -t` fehlerfrei geprüft.
- **Manuelle Sichtprüfung in Thunderbird am 24.12.2026 bestätigt:** Das neue Add-on-Icon wird im Add-ons-Manager sauber und kontrastreich dargestellt.

### Status bei addons.thunderbird.net (ATN)

`v1.0.0` wurde am 24.12.2026 unter `https://addons.thunderbird.net/addon/mailfolder-compare/` eingereicht (ATN-Validator: 0 Fehler, alle 4 Fachprüfungen bestanden, 7 harmlose Firefox-Linter-Warnungen für Thunderbird-APIs) und wartet auf die ATN-Freigabe. Icon, Screenshots, Tags, Kategorien, Datenschutzrichtlinie sowie englische und deutsche Texte sind hinterlegt.

## 0.5.1 – Kontextmenü-Sprachwechsel

Stand 24.12.2026. In Thunderbird werden MV3-Kontextmenü-Einträge dauerhaft mit der bei Installation aktiven Sprache gespeichert.

- `src/background.js`: baut das Kontextmenü zusätzlich bei `runtime.onStartup` neu auf und aktualisiert die drei Untermenü-Titel bei `menus.onShown` über `menus.update` + `menus.refresh`, sobald sich `browser.i18n.getUILanguage()` geändert hat (mit Fallback auf Neuaufbau).
- **Automatisierte Tests (simuliert, synthetische Daten):** 55 Tests bestanden (`tests/menu.test.mjs` prüft jetzt `onStartup` und Live-Aktualisierung bei `onShown` inkl. nur einmaligem `refresh()`).
- **Paketprüfung:** `dist/MailFolderCompare-0.5.1.xpi` gebaut und per `python3 -m zipfile -t` fehlerfrei geprüft.
- **Manueller Test in Thunderbird am 24.12.2026 bestätigt:** Nach Umstellung auf Englisch erscheinen alle drei Kontextmenü-Einträge (**Compare folders**, **Export message index**, **Find duplicates**) sowie alle Add-on-Tabs auf Englisch.
- **Dokumentation & Veröffentlichung:** Vier anonymisierte Screenshots unter `docs/screenshots/` in `README.md` und `README.de.md` eingebunden und als GitHub Pre-Release `v0.5.1` veröffentlicht.

## 0.5.0 – Duplikatsuche und Bereinigung in den Papierkorb

Stand 24.12.2026 unter Thunderbird 153.9.0esr. Die lokalen MV3-Schemata (`getFull`, `listAttachments`, `getAttachmentFile`, `move`, `specialUse`) wurden geprüft. Keine zusätzlichen Berechtigungen erforderlich (`messagesMove` bleibt optional unter `optional_permissions`; kein `messagesDelete` nötig). Nach ausdrücklicher Entscheidung werden ausgewählte Duplikate direkt in den Papierkorb desselben Kontos verschoben (wiederherstellbar bis zum Leeren des Papierkorbs, niemals endgültig gelöscht).

- `src/background.js`: neuer Kontextmenüpunkt **Duplikate suchen** (`duplicates.html` über bestehendes Einmal-Token).
- `src/duplicates.mjs`: automatischer lokaler SHA-256-Abgleich von Textinhalten und Anhängen (`fingerprintMessage`, ausschließlich für Duplikatkandidaten, überspringt verschlüsselte/unvollständige Nachrichten), 3-stufige Klassifizierung (**Identisch**, **Wahrscheinlich identisch**, **Unsicher**), automatische Erkennung des Konto-Papierkorbs (`findTrashFolder` über `specialUse: ["trash"]`), Adapter für `report.mjs` (`duplicateRows`, `groupSections`), 13-spaltiger CSV-Export (`duplicatesCsv`, `duplicatesFilename`), `createMovePlan` (erzwingt mind. 1 verbleibendes Exemplar pro Gruppe, schließt `Unsicher` aus) und `moveDuplicates` (paketweise, Wiederholungen, Einzelisolierung, Abbruch, niemals `messages.delete`).
- `src/duplicates.html`, `src/duplicates.js`, `src/compare.css` und `src/_locales/{de,en}/messages.json`: zweisprachige Oberfläche für helle und dunkle Designs mit Kennzahlen, Jahresverteilung, Suche/Filter/Sortierung, Ergebnis-CSV, Sicherheitsstufen-Badges, Deaktivierung des letzten verbleibenden Auswahlkästchens pro Gruppe, Anzeige des erkannten Papierkorbs, Löschvorschau, Pflichtbestätigung, Fortschritt, Abbruch und automatischer Neuprüfung.
- **Automatisierte Tests (simuliert, synthetische Daten):** 54 Tests bestanden (`tests/duplicates.test.mjs` inkl. `findTrashFolder`, `tests/duplicates-ui.test.mjs` inkl. Papierkorb-Erkennung und Schutz wenn der Papierkorb selbst gescannt wird, aktualisierte `tests/menu.test.mjs` und `tests/comparison-ui.test.mjs` sowie alle bestehenden Tests).
- **Paketprüfung:** `dist/MailFolderCompare-0.5.0.xpi` mit `manifest.json` auf oberster Ebene inkl. `duplicates.html`, `duplicates.js`, `duplicates.mjs` und `_locales` gebaut und per `python3 -m zipfile -t` fehlerfrei geprüft.
- **Erster lesender Scan in Thunderbird am 24.12.2026 bestätigt:** 5.492 Nachrichten in einem großen Ordner geprüft → 54 Duplikatgruppen (38 **Identisch**, 0 **Wahrscheinlich identisch**, 16 **Unsicher**), 38 bereinigbare Kopien, Jahresverteilung sauber dargestellt.
- **Papierkorb-Bereinigung in Thunderbird am 24.12.2026 bestätigt:** Nach Umstellung auf automatische Papierkorb-Erkennung (`specialUse: ["trash"]`) funktionierte das Verschieben ausgewählter Duplikate in den Papierkorb direkt und zuverlässig.
- **Dokumentation & Veröffentlichung:** Zweisprachige GitHub-Dokumentation (`README.md` EN + `README.de.md` DE mit Sprachwechsel-Links) erstellt und als GitHub Pre-Release `v0.5.0` veröffentlicht.

### Noch offene manuelle Prüfungen

Gelegentlich noch gegenprüfen: `0.4.1`-Anzeige nach Neuvergleich, Abbruch- und Fehlerfälle beim Kopieren/Verschieben, englische Oberfläche und dunkles Design. Danach Vorbereitung für `1.0`.

## 0.4.1 – Korrektur der Kopierleiste und Statuszeile nach Neuvergleich

Stand 23.12.2026. Der echte IMAP-Kopiertest von 0.4.0 in Thunderbird deckte zwei kleine Anzeige-Fehler nach erfolgreichem Nachkopieren auf. Keine neuen Berechtigungen.

- `src/compare.css`: `[hidden] { display: none !important; }` ergänzt, damit `.sync-row { display: flex; }` ausgeblendete Richtungszeilen nicht länger sichtbar hält.
- `src/compare.js`: `updateSyncBar()` leert Text und deaktiviert Buttons einer ausgeblendeten Richtung. Nach dem automatischen Neuvergleich zeigt die obere Statuszeile `recompareDone` statt „Es wurden keine Nachrichten verändert.“.
- Dauerhafte Add-on-ID auf `mailfolder-compare@tabbert.dev` umgestellt (zuvor `mailfolder-compare@addons.invalid`). Öffentliches GitHub-Repository `DennisTabbert/thunderbird-mail-folder-compare` und Pre-Release `v0.4.1` veröffentlicht.
- **Automatisierte Tests (simuliert, synthetische Daten):** 43 Tests bestanden (aktualisierte `tests/comparison-ui.test.mjs` prüft Version `0.4.1`, Add-on-ID `mailfolder-compare@tabbert.dev`, `[hidden]`-Regel, ausgeblendete/geleerte Quellzeile und `recompareDone`-Status nach dem Kopieren).
- **Paketprüfung:** `dist/MailFolderCompare-0.4.1.xpi` mit `manifest.json` auf oberster Ebene gebaut und per `python3 -m zipfile -t` fehlerfrei geprüft.

### Offene manuelle Tests für 0.4.1

Kurz in Thunderbird gegenprüfen, dass nach dem Kopieren einer Richtung die nun leere Zeile verschwindet und oben „Die Ordner wurden erneut verglichen.“ steht. Außerdem bleiben Abbruch, Fehlerbehandlung, englische Oberfläche und dunkles Design noch manuell zu prüfen.

## 0.4.0 – Differenzsynchronisierung (nur Kopieren)

Stand 23.12.2026 unter Thunderbird 153.9.0esr. Die lokalen MV3-Schemata (`messages.json`, `manifest.json`, `permissions.json`) wurden geprüft. Reguläre Berechtigungen bleiben unverändert; `messagesMove` ist ausschließlich unter `optional_permissions` deklariert und wird erst per Benutzerklick angefordert.

- `src/sync.mjs` kapselt die reine Kopierlogik (`eligibleItems`, `filterSelected`, `createCopyPlan`, `copyMessages`): nur eindeutig fehlende Nachrichten (`onlySource` / `onlyTarget`), Paketgröße konfigurierbar (Standard 10), Wiederholungen bei Fehlern (Standard 2, abbrechbare Wartezeit), Einzelisolierung fehlgeschlagener Pakete, Meldung fehlender lokaler IDs und Abbruchbehandlung. `messages.move` und `messages.delete` werden nie aufgerufen.
- `src/compare.mjs` führt lokale Nachrichten-IDs ausschließlich in einer seitlichen `WeakMap` (`localIds`), sodass Vergleichs-Metadaten weiterhin ohne lokale ID bleiben.
- `src/compare.html`, `src/compare.css`, `src/compare.js` und `src/_locales/{de,en}/messages.json` ergänzen Auswahlkästchen nur für fehlende Nachrichten, „Sichtbare auswählen“/„Auswahl aufheben“, Kopiervorschau mit Richtung/Anzahl/Optionen, Pflicht-Bestätigungskästchen, Fortschrittsbalken, Abbruch, Fehlerliste und automatischen Neuvergleich nach erfolgreichem Kopieren. Der deutsche Suchplatzhalter wurde gekürzt, damit er nicht abgeschnitten wird.
- **Automatisierte Tests (simuliert, synthetische Daten):** 43 Tests bestanden (`tests/sync.test.mjs`, aktualisierte `tests/compare.test.mjs` und `tests/comparison-ui.test.mjs` inkl. Manifest-, Berechtigungsablehnungs- und Kopier-/Neuvergleichs-Test sowie alle bestehenden Tests).
- **Paketprüfung:** `dist/MailFolderCompare-0.4.0.xpi` mit `manifest.json` auf oberster Ebene, `report.mjs`, `sync.mjs` und `_locales` gebaut und per `python3 -m zipfile -t` fehlerfrei geprüft.
- **Manueller IMAP-Test in Thunderbird am 23.12.2026 bestätigt (helles Design, kontenübergreifender Vergleich):** Nach Auswahl und Bestätigung wurden 9 von 9 fehlenden Nachrichten erfolgreich kopiert (Ziel 1.765 → 1.774, übereinstimmende Paare 1.719 → 1.728, fehlend in der Quelle 9 → 0). Quelle (1.778), fehlend im Ziel (13), unsichere Gruppen (33) und zusätzliche Exemplare (16) blieben unverändert. Die zwei dabei aufgefallenen Anzeige-Fehler wurden in `0.4.1` behoben.

## 0.3.0 – Ergebnisübersicht, Suche, Filter, Sortierung und Ergebnis-CSV

Stand 23.12.2026. Keine zusätzlichen Berechtigungen gegenüber 0.1.0/0.2.1. Die Vergleichs- und Exportfunktionen bleiben unverändert schreibgeschützt.

- `src/report.mjs` stellt das Zeilenmodell (`reportRows`), die Abweichungsverteilung nach UTC-Jahr (`distribution`), Suche/Filter/Sortierung (`selectRows`), Gruppierung (`sectionItems`), den 15-spaltigen CSV-Export (`reportCsv`) und das Dateinamensschema (`reportFilename`) bereit. Gruppen-IDs werden vor der Filterung vergeben, damit Teil-Exporte vergleichbar bleiben.
- `src/compare.html`, `src/compare.css`, `src/compare.js` und `src/_locales/{de,en}/messages.json` ergänzen Kennzahlen für alle Ergebniskategorien, klickbare Jahresbalken, Live-Suche (Betreff, Absender, Message-ID), Kategoriefilter (inkl. „Alle Abweichungen“ ohne angeschnittene Duplikatgruppen), Jahresfilter, Sortierung (neueste, älteste, größte, Betreff, Absender) und den Ergebnis-CSV-Export mit Trennzeichenwahl.
- **Automatisierte Tests (simuliert, synthetische Daten):** 34 Tests bestanden (`tests/report.test.mjs`, aktualisierte `tests/comparison-ui.test.mjs` sowie bestehende Vergleichs-, Menü- und Exporttests). Alle `data-i18n`- und `data-i18n-placeholder`-Schlüssel in `compare.html` sind für Deutsch und Englisch geprüft.
- **Paketprüfung:** `dist/MailFolderCompare-0.3.0.xpi` mit `manifest.json` auf oberster Ebene und `report.mjs` gebaut und per `python3 -m zipfile -t` fehlerfrei geprüft.
- **Manueller Test in Thunderbird am 23.12.2026 bestätigt (helles Design, kontenübergreifender Vergleich zweier großer Ordner):** 5.011 vs. 5.492 Nachrichten ergaben 5.009 übereinstimmende Paare, 1 nur in der Quelle, 446 nur im Ziel, 36 zusätzliche Exemplare im Ziel, 1 unsichere Gruppe, 0 Duplikatgruppen in der Quelle und 39 Duplikatgruppen im Ziel (Summe 10.503). Die Darstellung von Kennzahlen, Jahresbalken, Filterleiste, Exportbereich und Gruppenliste wurde bestätigt. Der leicht abgeschnittene deutsche Platzhaltertext im Suchfeld wurde in 0.4.0 gekürzt.

### Noch offene Punkte aus 0.3.0

Bei Gelegenheit noch im Dunkelmodus, auf Englisch sowie mit dem Ergebnis-CSV-Export und Jahresklick-Filter gegenprüfen.

## 0.2.1 – Leere Betreffzeilen und zusätzliche Exemplare

Der erste manuelle Vergleich zweier IMAP-Konten mit 0.2.0 am 23.12.2026 bestätigte die Ordnerauswahl, die Auswertung und das Aufklappen der Gruppen. Zwei Paare ohne Betreff blieben trotz übereinstimmender sonstiger Angaben unsicher. Die Anzahl möglicher Duplikatgruppen allein erklärte die Differenz nicht eindeutig.

- 0.2.1 akzeptiert zwei leere Betreffzeilen bei gleicher Message-ID, Absenderadresse, Versandsekunde und gleicher positiver Größe. Zusätzliche Exemplare müssen zu einem bereits gefundenen Paar passen und erscheinen separat. Wiederverwendete IDs allein reichen nicht aus.
- 26 automatisierte Tests mit synthetischen Daten und simulierten APIs bestanden.
- Manueller Vergleich in Thunderbird am 23.12.2026 mit 0.2.1 bestätigt. Bei 196 Nachrichten in der Quelle und 223 im Ziel gab es 196 übereinstimmende Paare, 27 zusätzliche Exemplare im Ziel, keine einseitigen Nachrichten und keine unsicheren Gruppen. Die 27 Duplikatgruppen im Ziel sind ergänzende Hinweise. Der Vergleich prüft Metadaten, keine Nachrichteninhalte oder Anhänge.

## 0.2.0 – Direkter Ordnervergleich

Stand 23.12.2026 unter Thunderbird 153.9.0esr. Die offiziellen Manifest-V3-Referenzen für Release und ESR sowie die lokale API wurden geprüft. Keine zusätzlichen Berechtigungen. Der CSV-Export von 0.1 bleibt verfügbar.

- Der Menüpunkt „Ordner vergleichen“ öffnet eine zweisprachige Vergleichsseite. Der angeklickte Ordner ist als Quelle vorausgewählt. Beide Ordner sind über Kontogrenzen hinweg frei wählbar.
- `src/compare.mjs` vergleicht Vorkommen anhand der Message-ID mit Absenderadresse, Betreff und Versandzeit. Identische Größen werden bevorzugt. Nach eindeutigen Paaren folgen unsichere Gruppen nach gleicher ID und anschließend nach gleichen Metadaten. Wiederholungen in einem Ordner sind gesonderte Hinweise. Details siehe README.
- `src/index.mjs` stellt beiden Funktionen die seitenweise Abfrage einschließlich Abbruch bereit. Der Vergleich prüft lokale Zähler vor und nach dem Lesen. Er bestätigt keine vollständige Synchronisierung mit dem Server.
- 23 automatisierte Tests mit synthetischen Nachrichten und simulierten APIs bestanden. Zusätzlicher Test mit 25.000 gegen 24.990 Nachrichten in umgekehrter Reihenfolge und mit abweichenden Größen ergab 24.990 Paare und zehn nur in der Quelle gefundene Nachrichten.

### Weitere manuelle Tests

Mit 0.2.1 weiterprüfen. Zwei synthetische Testordner mit einer gemeinsamen Nachricht und einer zusätzlichen Kopie in der Quelle sollten ein Paar, ein zusätzliches Exemplar und eine Duplikatgruppe in der Quelle ergeben. Auch verschiedene Konten, leere Ordner, ausgeklappte Gruppen, Abbruch, Neustart und den bisherigen CSV-Export prüfen. Keine echten Daten ins Repository übernehmen. Erst nach Rückmeldung und Auftrag mit 0.3 fortfahren.

## 0.1.0 – Bisheriger CSV-Export

Stand 23.12.2026 auf TUXEDO OS 24.04.5 mit Thunderbird 153.9.0esr, Git 2.43 und Node.js 24.24.0. Mindestversion 153.0. Die offiziellen Manifest-V3-Referenzen für ESR und Release sowie die lokal installierten API-Schemata wurden geprüft.

- Fertig sind die zweisprachige Exportseite, die Auswahl eines einzelnen Ordners, der seitenweise Export über `messages.list` und `continueList`, Abbruch während der Verarbeitung, Dateidialog und XPI-Datei. Einzelheiten und Berechtigungen stehen in der README.
- Die Ordner-ID wird über ein einmaliges, kurzlebiges Token übergeben. Im Tab bleiben die CSV-Daten bis zum Speichern lokal. `downloads.download` verwendet eine Blob-URL mit `saveAs: true` und `conflictAction: "uniquify"`. Erfolg wird erst bei abgeschlossenem Download gemeldet.
- `messages.listAttachments` kann Nachrichteninhalte intern nachladen. Deshalb wird es bei IMAP nur bei `navigator.onLine === false` aufgerufen. Online gilt unknown. Das Verhalten im Offline-Modus mit und ohne lokal verfügbare Nachrichten muss noch in Thunderbird bestätigt werden.
- Bestanden sind elf automatisierte Tests mit simulierten APIs und synthetischen Nachrichten. Ein unabhängiger CSV-Parser hat für jedes der drei Trennzeichen 10.100 Nachrichten aus 101 simulierten Seiten geprüft. Das XPI-Archiv wurde geprüft.

- Manueller IMAP-Onlineexport unter Linux am 23.12.2026 bestätigt. Die deutsche Exportseite und der Semikolon-Export mit mehr als 100 Nachrichten funktionieren. Alle Datensätze hatten zwölf Spalten, gültige UTC-Zeitpunkte, Größen und Statuswerte. Der Anhangsstatus war wie vorgesehen unbekannt. Die in Thunderbird angezeigte Gesamtzahl und die Zahl der CSV-Datensätze stimmten überein (je 196). Alle 196 Message-IDs im Export waren eindeutig.

### Offene Exporttests

Mit synthetischen Nachrichten leere und kleine lokale Ordner, IMAP offline mit und ohne Anhang, lange Betreffzeilen und Duplikate testen. Dateinamenskollision, Abbruch und Neustart überprüfen. Keine echten Daten ins Repository übernehmen.

Noch offen sind englische Oberfläche, weitere Plattformen und die manuelle Prüfung von Release und ESR. Geplant sind später konfigurierbare Kontokurznamen. Synchronisierung ist noch nicht implementiert.

### Bisheriger manueller Test

Für 0.0.1 wurde am 23.12.2026 unter Linux bestätigt, dass der Menüaufruf die deutsche Hinweisseite öffnete. Das war noch kein Exporttest.

## 0.4 – Differenzsynchronisierung

Nur ausgewählte, eindeutig fehlende Nachrichten nach Vorschau und ausdrücklicher Bestätigung kopieren. Fortschritt, Abbruch, konfigurierbare Pakete, Fehlerbehandlung, Wiederholungen und Abschlussvergleich vorsehen. Niemals verschieben oder löschen.

## 0.5 – Duplikatsuche und Bereinigung (Vorschlag)

Eigenständiger Kontextmenüpunkt für einen einzelnen Ordner, unabhängig von einer Migration. Gruppierte Darstellung potenzieller Duplikate auf Basis der wiederverwendbaren Ergebnisübersicht aus 0.3 mit drei Sicherheitsstufen:

- **Identisch:** Nachrichteninhalte und Anhänge sowie passende Metadaten stimmen überein.
- **Wahrscheinlich identisch:** Gleiche Message-ID und übereinstimmende Metadaten.
- **Unsicher:** Widersprüchliche oder unvollständige Informationen.

Ein etwaiges Verschieben in einen separaten Sicherungsordner wird erst nach ausdrücklicher Neubewertung des bisherigen Nur-Lese-Grundsatzes entschieden.

## 1.0 – Veröffentlichung vorbereiten

Release und ESR auf Linux, Windows und macOS testen. Berechtigungen und Datenschutz prüfen. Dokumentation auf Deutsch und Englisch, Changelog, Lizenz, Icon und XPI fertigstellen. GitHub und addons.thunderbird.net vorbereiten. Veröffentlichung auf addons.thunderbird.net nur nach ausdrücklicher Freigabe.

## Offizielle API-Referenzen

[Manifest V3](https://developer.thunderbird.net/add-ons/whats-new/manifest-v3) · [Menüs ESR](https://webextension-api.thunderbird.net/en/esr-mv3/menus.html) · [Menüs Release](https://webextension-api.thunderbird.net/en/mv3/menus.html) · [Tabs](https://webextension-api.thunderbird.net/en/esr-mv3/tabs.html) · [Konten](https://webextension-api.thunderbird.net/en/esr-mv3/accounts.html) · [Ordner](https://webextension-api.thunderbird.net/en/esr-mv3/folders.html) · [Nachrichten](https://webextension-api.thunderbird.net/en/esr-mv3/messages.html) · [Downloads](https://webextension-api.thunderbird.net/en/mv3/downloads.html)
