# Changelog

Alle wesentlichen Änderungen an **MailFolder Compare** werden in dieser Datei dokumentiert.

Das Format orientiert sich an [Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionierung folgt [Semantic Versioning](https://semver.org/lang/de/).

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
