# Thunderbird Add-ons (addons.thunderbird.net) Submission Guide

Ready-to-paste English and German listing texts, privacy policy, and reviewer notes for **MailFolder Compare v1.0.0** (`mailfolder-compare@tabbert.dev`).

---

## Short Summary (max. 250 characters)

### English
Compare two mail folders locally across accounts, inspect missing messages and duplicates with filters and CSV export, selectively copy missing mail, and move verified duplicates to Trash. No tracking or external servers.

### Deutsch
Zwei Mail-Ordner lokal und kontenübergreifend vergleichen, Abweichungen und Duplikate filtern/exportieren, fehlende Mails gezielt nachkopieren und geprüfte Duplikate in den Papierkorb verschieben. 100 % lokal.

---

## Description

### English
**MailFolder Compare** helps you keep mail folders clean and verify IMAP migrations (for example, moving from one IMAP provider to another) directly inside Mozilla Thunderbird.

When Thunderbird shows different message counts after a large copy operation, MailFolder Compare tells you immediately whether messages are genuinely missing or simply duplicated.

**Key Features**
- **Direct Folder Comparison:** Compare any two mail folders across accounts without exporting CSV files first. Never relies on local message IDs, IMAP UIDs, labels, or read flags.
- **Interactive Report Overview:** Summary cards, clickable year-by-year breakdown (UTC), live search (subject, sender, Message-ID), category and year filters, sorting, and 15-column CSV export.
- **Copy-Only Diff Sync:** Selectively copy clearly missing messages in either direction with preview, explicit confirmation, configurable batch sizes, retries, cancellation, and automatic re-comparison. Uncertain matches are never transferred.
- **Duplicate Finder & Trash Cleanup:** Standalone single-folder duplicate scan with automatic local SHA-256 verification of message bodies and attachments for candidate duplicates only. Classifies groups into *Identical*, *Likely identical*, and *Uncertain*, and lets you move selected duplicate copies straight to the account's Trash folder — always keeping at least one original per group.
- **Single-Folder CSV Export:** Export 12 metadata columns as UTF-8 CSV (BOM, CRLF, formula-injection protection, semicolon/comma/tab) without Bcc, message bodies, or attachment files.
- **Bilingual & Theme-Aware:** Automatic English and German UI supporting light and dark Thunderbird themes. Context menu labels update automatically when the Thunderbird UI language changes.

**Open Source:** Licensed under MPL 2.0. Source code and issue tracker: https://github.com/DennisTabbert/thunderbird-mail-folder-compare

### Deutsch
**MailFolder Compare** hilft direkt in Mozilla Thunderbird dabei, E-Mail-Ordner sauber zu halten und IMAP-Migrationen (z. B. beim Wechsel zwischen zwei IMAP-Anbietern) zuverlässig zu prüfen.

Zeigt Thunderbird nach umfangreichen Kopiervorgängen unterschiedliche Nachrichtenzahlen an, erkennst du sofort, ob tatsächlich Nachrichten fehlen oder nur Duplikate vorliegen.

**Funktionen**
- **Direkter Ordnervergleich:** Vergleicht zwei beliebige Ordner über Kontogrenzen hinweg ohne vorherigen CSV-Export. Lokale IDs, IMAP-UIDs, Labels und Lesestatus entscheiden nicht über die Zuordnung.
- **Interaktive Ergebnisübersicht:** Kennzahlen, klickbare Jahresverteilung (UTC), Live-Suche (Betreff, Absender, Message-ID), Kategorie-/Jahresfilter, Sortierung und 15-spaltiger CSV-Export.
- **Kontrolliertes Nachkopieren:** Kopiert ausgewählte, eindeutig fehlende Nachrichten in beide Richtungen – mit Vorschau, Pflichtbestätigung, konfigurierbaren Paketen, Wiederholungen, Abbruch und automatischem Neuvergleich. Unsichere Treffer sind ausgeschlossen.
- **Duplikatsuche & Papierkorb-Bereinigung:** Eigenständige Suche in einem einzelnen Ordner mit automatischem lokalem SHA-256-Abgleich von Nachrichteninhalten und Anhängen ausschließlich für Duplikatkandidaten. Drei Sicherheitsstufen (*Identisch*, *Wahrscheinlich identisch*, *Unsicher*) und Verschieben ausgewählter Duplikate direkt in den Konto-Papierkorb – mindestens ein Original pro Gruppe bleibt immer erhalten.
- **Einzelordner-CSV-Export:** 12 Metadatenspalten als UTF-8-CSV (BOM, CRLF, Formelschutz, Semikolon/Komma/Tabulator) ohne Bcc, Nachrichtentexte oder Anhangsdateien.
- **Zweisprachig & Design-angepasst:** Automatische deutsche und englische Oberfläche für helle und dunkle Designs. Kontextmenü-Einträge passen sich nach Sprachwechsel automatisch an.

**Quelloffen:** Lizenziert unter MPL 2.0. Quellcode und Issues: https://github.com/DennisTabbert/thunderbird-mail-folder-compare

---

## Privacy Policy

### English
MailFolder Compare processes all data **exclusively locally** inside your Thunderbird installation.

- It does **not** contact any external servers or cloud services.
- It does **not** collect telemetry, analytics, usage statistics, or crash reports.
- It does **not** display advertisements or store passwords/credentials.
- CSV files are generated locally in memory inside the extension tab and saved only to a location you choose via Thunderbird's Save dialog.
- For duplicate verification, SHA-256 checksums of text bodies and attachments are calculated locally in memory using the Web Crypto API (`crypto.subtle.digest`) for candidate duplicates only and are discarded when you close the tab.

**Permissions used**
- `menus`: Adds the *MailFolder Compare* submenu to the folder-pane context menu.
- `accountsRead`: Reads account names, folder paths, and locates each account's Trash folder (`specialUse: "trash"`).
- `messagesRead`: Reads message metadata for comparisons/exports and content/attachments only when verifying candidate duplicates (or checking IMAP attachment status while offline).
- `downloads`: Opens the local Save dialog for CSV exports and tracks completion of the extension's own download.
- `messagesMove` *(optional)*: Requested only when the user explicitly confirms copying missing messages (`messages.copy`) or moving verified duplicates to Trash (`messages.move`).

This extension **never** requests `messagesDelete` and **never** permanently deletes messages.

### Deutsch
MailFolder Compare verarbeitet sämtliche Daten **ausschließlich lokal** in deiner Thunderbird-Installation.

- Es werden **keine** externen Server oder Cloud-Dienste kontaktiert.
- Es gibt **keine** Telemetrie, Analyse-Tools, Nutzungsstatistiken oder Fehlerberichte.
- Es gibt **keine** Werbung und es werden keine Passwörter oder Zugangsdaten gespeichert.
- CSV-Dateien entstehen rein lokal im Speicher des Erweiterungs-Tabs und werden nur über den Speicherdialog von Thunderbird an dem von dir gewählten Ort gesichert.
- Zur Duplikatprüfung werden SHA-256-Prüfsummen von Textinhalten und Anhängen ausschließlich lokal per Web Crypto API (`crypto.subtle.digest`) für gefundene Duplikatkandidaten berechnet und beim Schließen des Tabs verworfen.

**Verwendete Berechtigungen**
- `menus`: Erzeugt das Untermenü *MailFolder Compare* im Ordner-Kontextmenü.
- `accountsRead`: Liest Kontonamen, Ordnerpfade und den Konto-Papierkorb (`specialUse: "trash"`).
- `messagesRead`: Liest Nachrichten-Metadaten sowie Inhalte/Anhänge nur für die Prüfung von Duplikatkandidaten (bzw. IMAP-Anhangsstatus im Offline-Modus).
- `downloads`: Öffnet den lokalen Speicherdialog für CSV-Exporte und überwacht den Abschluss des eigenen Downloads.
- `messagesMove` *(optional)*: Wird erst bei ausdrücklicher Bestätigung zum Nachkopieren fehlender Nachrichten (`messages.copy`) oder zum Verschieben bestätigter Duplikate in den Papierkorb (`messages.move`) angefordert.

Die Erweiterung fordert **kein** `messagesDelete` an und löscht **niemals** Nachrichten endgültig.

---

## Notes to Reviewers (ATN Submission Form)

- Pure, unminified Manifest V3 vanilla JavaScript, HTML, CSS, and JSON — no frameworks, no bundler, no transpiler, no third-party runtime dependencies.
- Requires Thunderbird 153.0 or later (tested on Thunderbird 153.9.0esr, Linux).
- All DOM output uses `createElement` / `textContent` (no `innerHTML`, `outerHTML`, `eval`, or `new Function`).
- `messagesMove` is declared under `optional_permissions` and requested strictly via `browser.permissions.request` as the first async call inside the user-confirmed click handler (`#startCopy` in `compare.js`, `#startMove` in `duplicates.js`).
- `messages.delete` is never called anywhere. Duplicate cleanup moves selected duplicate copies exclusively to the account's Trash folder (`specialUse: ["trash"]`), and both UI and `createMovePlan` enforce keeping at least one copy per group in the source folder.
- **Build XPI locally:**
  ```sh
  (cd src && python3 -m zipfile -c ../dist/MailFolderCompare-1.0.0.xpi manifest.json background.js export.html export.js csv.mjs index.mjs compare.html compare.css compare.js compare.mjs report.mjs sync.mjs duplicates.html duplicates.js duplicates.mjs icons _locales)
  ```
- **Run automated unit/integration tests (Node.js 24, synthetic data):**
  ```sh
  node --test --test-isolation=none tests/*.test.mjs
  ```
- **Safe manual testing:** Right-click any folder under *Local Folders* to access *Compare folders*, *Export message index*, and *Find duplicates*.
