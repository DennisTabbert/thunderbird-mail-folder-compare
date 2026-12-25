# Changelog

Alle wesentlichen Änderungen an **MailFolder Compare** werden in dieser Datei dokumentiert.

Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionierung folgt [Semantic Versioning](https://semver.org/lang/de/).

## [1.1.0] – 2026-12-25

### Hinzugefügt
- Optionale manuelle und Sammelauswahl (**Unsichere Kopien auswählen**) für als **Unsicher** eingestufte Duplikatgruppen in **Duplikate suchen und bereinigen** – mit identischem Keeper-Schutz (mindestens ein Exemplar pro Gruppe bleibt immer im Ordner), **Unsicher**-Kennzeichnung in der Vorschau, ausdrücklicher Warnung und angepasstem Bestätigungstext vor dem Verschieben in den Papierkorb.

### Behoben
- Doppeltes „unten unter“ im deutschen Hinweistext `syncHint` entfernt (und englisches `syncHint` entsprechend geglättet).
- Die Sammelauswahl (**Identische Kopien auswählen** / **Unsichere Kopien auswählen**) ersetzt bestehende Einzelauswahlen innerhalb derselben Sicherheitsstufe sauber, sodass kein Konflikt mit dem Keeper-Schutz entsteht.
- Fehlenden Zeilenumbruch zwischen Gruppenüberschrift und Hinweis „Mindestens ein Exemplar bleibt im Ordner.“ in der Duplikatansicht behoben (`.group > .hint`).

## [1.0.0] – 2026-12-24

### Hinzugefügt
- Eigenes Add-on-Icon (`src/icons/icon.svg` sowie PNGs in `16`, `32`, `48`, `64`, `96` und `128` px) für helle und dunkle Designs sowie Tab-Favicons in `compare.html`, `duplicates.html` und `export.html`.
- `homepage_url` und `developer`-Metadaten in `src/manifest.json` für GitHub und `addons.thunderbird.net` (ATN).
- Zweisprachige Einreichungs-, Datenschutz- und Reviewer-Dokumentation unter `docs/ATN.md`.
- Automatisierte Release- und Sicherheitsprüfungen (Manifest-Metadaten, PNG-Signaturen aller Icons, statische Prüfung auf fehlende `innerHTML`/`outerHTML`/`eval`/`new Function`/`fetch`/`XMLHttpRequest`/`messages.delete`-Aufrufe in `src/*.{js,mjs}`).

### Geändert
- Kurzbeschreibungen (`src/_locales/{de,en}/messages.json`) auf den vollständigen `1.0.0`-Funktionsumfang (Vergleich, Nachkopieren, Duplikatbereinigung, CSV-Export) aktualisiert.

## [0.5.1] – 2026-12-24

### Hinzugefügt
- Vier anonymisierte englische Screenshots unter `docs/screenshots/` in `README.md` und `README.de.md` eingebunden.

### Behoben
- Kontextmenü-Einträge (`src/background.js`) werden zusätzlich bei `runtime.onStartup` neu aufgebaut und bei einem Sprachwechsel über `menus.onShown` (`menus.update` + `menus.refresh`) automatisch aktualisiert, sodass sie nach einer Änderung der Thunderbird-Sprache nicht mehr in der alten Sprache stehen bleiben.

## [0.5.0] – 2026-12-24

### Hinzugefügt
- Eigenständige Duplikatsuche für einzelne Ordner über das Kontextmenü (**MailFolder Compare → Duplikate suchen**, `src/duplicates.mjs`, `src/duplicates.html`, `src/duplicates.js`).
- Automatische lokale SHA-256-Prüfung von Textinhalten und Anhängen (Web Crypto API) für gefundene Duplikatkandidaten; eindeutige Nachrichten werden nicht geladen.
- Drei Sicherheitsstufen: **Identisch**, **Wahrscheinlich identisch** (z. B. reine Kopfzeilen oder verschlüsselt) und **Unsicher** (abweichende Inhalte/Anhänge, widersprüchliche Metadaten oder fehlende/abweichende Message-ID).
- Wiederverwendung von `src/report.mjs` für Kennzahlen, klickbare Jahresverteilung (UTC), Suche, Filter, Sortierung und 13-spaltigen Ergebnis-CSV-Export.
- Duplikat-Bereinigung direkt in den **Papierkorb** desselben Kontos (`findTrashFolder` über `specialUse: ["trash"]` mit `messages.move`, ohne `messagesDelete`, niemals endgültiges Löschen). Vorschau, Pflichtbestätigung, optionale Berechtigung `messagesMove`, Pakete, Wiederholungen, Abbruch und automatische Neuprüfung; mindestens ein Exemplar jeder Gruppe bleibt immer erhalten.

### Geändert
- Zweisprachige GitHub-Dokumentation mit Sprachwechsel-Links eingerichtet (`README.md` auf Englisch, `README.de.md` auf Deutsch).

## [0.4.1] – 2026-12-23

### Geändert
- Dauerhafte Add-on-ID auf `mailfolder-compare@tabbert.dev` umgestellt (zuvor Entwicklungs-Platzhalter `mailfolder-compare@addons.invalid`).
- Öffentliches GitHub-Repository `DennisTabbert/thunderbird-mail-folder-compare` und Pre-Release `v0.4.1` vorbereitet.

### Behoben
- Ausgeblendete Richtungszeilen im Kopierbereich bleiben nicht mehr sichtbar (`[hidden] { display: none !important; }` in `src/compare.css`); `updateSyncBar()` leert Text und deaktiviert Buttons einer ausgeblendeten Richtung.
- Nach erfolgreichem automatischem Neuvergleich zeigt die obere Statuszeile jetzt „Die Ordner wurden erneut verglichen.“ statt „Es wurden keine Nachrichten verändert.“.

## [0.4.0] – 2026-12-23

### Hinzugefügt
- Differenzsynchronisierung zum kontrollierten Nachkopieren eindeutig fehlender Nachrichten (`src/sync.mjs`), niemals Verschieben oder Löschen.
- Optionale Berechtigung `messagesMove` unter `optional_permissions`; Anfrage erst beim ausdrücklich bestätigten Klick auf **Jetzt kopieren**.
- Auswahlkästchen ausschließlich für fehlende Nachrichten (`onlySource` / `onlyTarget`), „Sichtbare auswählen“ / „Auswahl aufheben“, Kopiervorschau mit Richtung, Anzahl, Paketgröße (`1–50`, Standard `10`), Wiederholungsversuchen (`0–3`, Standard `2`) und Pflicht-Bestätigung.
- Fortschrittsbalken, Abbruchmöglichkeit, Einzelisolierung fehlgeschlagener Pakete, Fehlerliste und automatischer Neuvergleich nach erfolgreichem Kopieren.
- Lokale Nachrichten-IDs werden ausschließlich in einer seitlichen `WeakMap` (`localIds`) geführt und nicht Teil der Vergleichs-Metadaten.

### Geändert
- Deutschen Suchplatzhalter gekürzt, damit er im Eingabefeld nicht abgeschnitten wird.

## [0.3.0] – 2026-12-23

### Hinzugefügt
- Ergebnisübersicht (`src/report.mjs`) mit Kennzahlen für alle Kategorien und klickbarer zeitlicher Verteilung der Abweichungen nach Versandjahr (UTC).
- Live-Suche (Betreff, Absender, Message-ID), Kategoriefilter (inkl. „Alle Abweichungen“ ohne angeschnittene Duplikatgruppen), Jahresfilter und Sortierung (neueste, älteste, größte, Betreff, Absender).
- Export der gefilterten Vergleichsergebnisse als UTF-8-CSV (BOM, CRLF, 15 Spalten, wählbares Trennzeichen, Formelschutz, Gruppen-IDs von vor der Filterung).

## [0.2.1] – 2026-12-23

### Behoben
- Zwei leere Betreffzeilen werden bei gleicher Message-ID, Absenderadresse, Versandsekunde und gleicher positiver Größe als Übereinstimmung erkannt.
- Zusätzliche Exemplare zu bereits gefundenen Paaren werden getrennt ausgewiesen; wiederverwendete Message-IDs allein reichen dafür nicht aus.

## [0.2.0] – 2026-12-23

### Hinzugefügt
- Direkter, kontenübergreifender Ordnervergleich über das Ordner-Kontextmenü (`src/compare.mjs`, `src/compare.html`, `src/compare.css`, `src/compare.js`).
- Seitenweises Einlesen über `src/index.mjs` mit Abbruchmöglichkeit und Prüfung der lokalen Ordnerzähler vor und nach dem Lesen.
- Zweisprachige Oberfläche (Deutsch und Englisch) für helle und dunkle Designs.

## [0.1.0] – 2026-12-23

### Hinzugefügt
- Lokaler CSV-Export eines einzelnen Ordners über das Kontextmenü (**MailFolder Compare → Nachrichtenindex exportieren**).
- UTF-8-CSV mit BOM, CRLF, 12 Metadatenspalten, wählbarem Trennzeichen (Standard Semikolon), Formelschutz und portablen Dateinamen.
- Offline-sichere Anhangsprüfung bei IMAP (nur im Offline-Modus); keine Nachrichteninhalte oder Anhangsdateien exportiert.
