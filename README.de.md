🇬🇧 [English](README.md) · 🇩🇪 Deutsch

# MailFolder Compare

**MailFolder Compare** ist eine kostenlose, quelloffene Thunderbird-Erweiterung (MPL 2.0) für IMAP-Migrationen und saubere E-Mail-Ordner. Sie zeigt direkt in Thunderbird, ob unterschiedliche Ordnergrößen durch tatsächlich fehlende Nachrichten oder lediglich durch Duplikate entstehen – komplett lokal, ohne externe Dienste oder Telemetrie.

Aktuelle Version: **v1.1.0** (ab Thunderbird 153 / ESR, automatische Oberfläche in Deutsch und Englisch für helle und dunkle Designs).

## Funktionsübersicht

- **Direkter Ordnervergleich (0.2.0 / 0.2.1):** Zwei beliebige Ordner direkt über Kontogrenzen hinweg vergleichen (ohne vorherigen CSV-Export). Lokale Nachrichten-IDs, IMAP-UIDs, Labels und Lesestatus entscheiden nicht über die Zuordnung.
- **Ergebnisübersicht & Ergebnis-CSV (0.3.0):** Kennzahlen für alle Kategorien, klickbare zeitliche Verteilung der Abweichungen nach Versandjahr (UTC), Live-Suche (Betreff, Absender, Message-ID), Kategorie- und Jahresfilter, Sortierung sowie 15-spaltiger CSV-Export der gefilterten Auswahl.
- **Differenzsynchronisierung (0.4.0 / 0.4.1):** Ausgewählte, eindeutig fehlende Nachrichten in beide Richtungen gezielt **nachkopieren** – mit Vorschau, Pflichtbestätigung, optionaler Berechtigung `messagesMove`, konfigurierbaren Paketen, Wiederholungsversuchen, Abbruch und automatischem Neuvergleich.
- **Duplikatsuche & Papierkorb-Bereinigung (0.5.0):** Eigenständige Suche in einem einzelnen Ordner mit automatischem lokalem **SHA-256-Abgleich** von Nachrichteninhalten und Anhängen für Duplikatkandidaten, drei Sicherheitsstufen, wiederverwendbarer Übersicht/CSV-Ausgabe und kontrolliertem Verschieben ausgewählter Duplikate direkt in den **Papierkorb** desselben Kontos. Mindestens ein Exemplar jeder Gruppe bleibt immer erhalten; es wird niemals endgültig gelöscht.
- **Einzelordner-CSV-Export (0.1.0):** Export aller Nachrichten-Metadaten eines einzelnen Ordners als UTF-8-CSV (12 Spalten, Formelschutz, konfigurierbares Trennzeichen, ohne Nachrichteninhalte oder Anhangsdateien).

## Screenshots

*(Kontonamen anonymisiert, sichtbare Betreffzeilen verpixelt.)*

### Ordner-Kontextmenü
![Ordner-Kontextmenü](docs/screenshots/context-menu.png)

### Ordner vergleichen
![Ordner vergleichen](docs/screenshots/compare-folders.png)

### Duplikate suchen und bereinigen
![Duplikate suchen und bereinigen](docs/screenshots/find-duplicates.png)

### Nachrichtenindex exportieren
![Nachrichtenindex exportieren](docs/screenshots/export-index.png)

## Installation

1. **Thunderbird Add-ons (ATN):** Direkt über [Thunderbird Add-ons](https://addons.thunderbird.net/addon/mailfolder-compare/) installieren.
2. **Manuelle Installation (GitHub Releases):** Die aktuelle Datei `MailFolderCompare-1.1.0.xpi` von den [GitHub Releases](https://github.com/DennisTabbert/thunderbird-mail-folder-compare/releases) herunterladen (oder selbst lokal bauen, siehe unten). In Thunderbird ab 153 den Add-ons-Manager öffnen, über das Zahnrad **Add-on aus Datei installieren…** wählen und die `.xpi`-Datei öffnen.
3. **Hinweis bei Update von sehr frühen Entwicklungsständen:** Ab `v0.4.1` lautet die dauerhafte Add-on-ID `mailfolder-compare@tabbert.dev`. Wer zuvor eine interne Build-Version mit `mailfolder-compare@addons.invalid` installiert hatte, sollte diese einmalig entfernen, bevor die neue XPI-Datei installiert wird.

Zum vorübergehenden Laden für Tests kann alternativ über `about:debugging` („Temporäres Add-on laden…“) die Datei `src/manifest.json` ausgewählt werden. Nur eine Variante gleichzeitig laden.

## Nutzung

### 1. Ordner vergleichen & fehlende Nachrichten nachkopieren

1. Beide Ordner vollständig synchronisieren. Einen Ordner rechts anklicken und **MailFolder Compare → Ordner vergleichen** wählen.
2. Im Tab die vorausgewählte Quelle prüfen, den Zielordner wählen und **Vergleich starten** anklicken. Unterordner werden einzeln verglichen; virtuelle Ordner und Kontowurzeln sind ausgeschlossen.
3. Über Kennzahlen, klickbare Jahresbalken (UTC), Suche, Kategorie-/Jahresfilter und Sortierung die Abweichungen eingrenzen. Der Filter **Alle Abweichungen** blendet Duplikatgruppen bewusst aus, damit keine unvollständigen Gruppen angezeigt werden.
4. Über **Ergebnis als CSV speichern…** wird die gefilterte Auswahl lokal als UTF-8-CSV (BOM, CRLF, 15 Spalten, Semikolon/Komma/Tabulator) gespeichert. Die Gruppen-IDs stammen von vor der Filterung. Der Dateivorschlag folgt dem Schema `compare_<Quelle>_<Ziel>_<YYYYMMDD-HHmm>.csv`.
5. **Nachkopieren:** Nur eindeutig einseitig gefundene Nachrichten (**Nur in der Quelle gefunden** / **Nur im Ziel gefunden**) besitzen Auswahlkästchen. Nach **Vorschau zum Kopieren…**, Prüfung von Richtung, Anzahl, **Paketgröße** (Standard: 10) und **Wiederholungsversuchen** (Standard: 2) sowie Setzen des Bestätigungskästchens kopiert **Jetzt kopieren** ausschließlich die gewählten Nachrichten. Bei Bedarf wird einmalig die optionale Berechtigung `messagesMove` angefragt. Nach dem Kopieren erfolgt automatisch ein Neuvergleich.

### 2. Duplikate suchen & in den Papierkorb verschieben

1. Einen einzelnen Ordner rechts anklicken und **MailFolder Compare → Duplikate suchen** wählen.
2. **Duplikate suchen** anklicken. Für gefundene Kandidaten vergleicht das Add-on automatisch Textinhalte und Anhänge lokal per SHA-256 (Web Crypto API). Eindeutige Nachrichten werden nicht geladen oder gehasht.
3. Jede Duplikatgruppe erhält eine von drei Sicherheitsstufen:
   - **Identisch:** Gleiche Message-ID, Metadaten, Textinhalte und Anhang-Prüfsummen (SHA-256).
   - **Wahrscheinlich identisch:** Gleiche Message-ID und Metadaten, aber Inhalt oder Anhänge konnten nicht vollständig geprüft werden (z. B. reine Kopfzeilen oder verschlüsselt).
   - **Unsicher:** Abweichende Inhalte/Anhänge, widersprüchliche Metadaten oder fehlende bzw. unterschiedliche Message-ID.
4. Über Filter, Suche, Jahresverteilung, Sortierung und **Ergebnis als CSV speichern…** (13 Spalten mit `keep`, `duplicate` oder `review`) lässt sich das Ergebnis prüfen und exportieren.
5. Zum Bereinigen doppelte Kopien einzeln oder über **Identische Kopien auswählen** / **Unsichere Kopien auswählen** markieren. **Unsicher** eingestufte Gruppen werden nie automatisch gewählt; sind sie enthalten, zeigt die Löschvorschau eine Warnung, Kennzeichnungen und einen angepassten Bestätigungstext. Mindestens ein Exemplar jeder Gruppe bleibt immer im Quellordner erhalten (sowohl in der Oberfläche als auch im Plan erzwungen).
6. Nach **Vorschau zum Löschen…** und ausdrücklicher Bestätigung verschiebt **In den Papierkorb verschieben** die ausgewählten Kopien paketweise (mit Wiederholungsversuchen, Abbruch und automatischer Neuprüfung) direkt in den **Papierkorb** desselben Kontos (`specialUse: "trash"`). Dort bleiben sie wiederherstellbar, bis der Papierkorb geleert wird.

### 3. Einzelnen Ordner als CSV exportieren

1. Einen einzelnen Ordner rechts anklicken und **MailFolder Compare → Nachrichtenindex exportieren** wählen.
2. Trennzeichen prüfen (Standard: Semikolon; alternativ Komma oder Tabulator) und **CSV speichern…** anklicken.
3. Dateivorschlag: `<Konto>_<Ordner>_<YYYYMMDD-HHmm>.csv` in lokaler Zeit. Exportiert werden 12 Metadatenspalten (`account`, `folder`, `message_id`, `subject`, `from`, `to`, `cc`, `date_utc`, `size_bytes`, `read`, `flagged`, `has_attachments`) ohne Bcc, Nachrichtentexte oder Anhangsdateien.
4. Bei IMAP erfolgt die Anhangsprüfung (`messages.listAttachments`) nur bei erkanntem Offline-Modus, damit Thunderbird keine Inhalte online nachlädt; online bleibt `has_attachments` auf `unknown`.

## Vergleichsergebnisse verstehen

| Anzeige | Bedeutung |
| --- | --- |
| Übereinstimmende Paare | Message-ID, Absenderadresse, Betreff und Versandsekunde (UTC) stimmen nach Normalisierung überein. Bei beidseitig leerem Betreff müssen die Größen bekannt, positiv und gleich sein. |
| Nur in der Quelle / nur im Ziel | Auf der Gegenseite wurde kein passender Eintrag gefunden. |
| Zusätzliche Exemplare | Weitere Exemplare zu einem bereits zugeordneten Paar auf einer Seite. Erscheint nur bei Treffern. |
| Unsichere Zuordnungen | Gleiche Message-ID bei abweichenden/unvollständigen Metadaten oder gleiche Metadaten bei fehlender/abweichender ID. Zählt Gruppen, keine Paare. |
| Mögliche Duplikate | Mehrfache Message-ID oder identische Metadaten ohne ID innerhalb eines Ordners. Ergänzender Hinweis, überlappt mit den übrigen Kategorien. |

Hinweis zu Gmail: Durch Labels kann dieselbe Nachricht in mehreren Ordnern auftauchen. Vergleiche deshalb jeweils zusammengehörende Ordner einzeln.

## Datenschutz & Berechtigungen

- **Vollständig lokale Verarbeitung:** Keine externen Server, keine Cloud-Dienste, keine Telemetrie, keine Werbung, keine Zugangsdaten.
- **Formelschutz in CSV-Dateien:** Potenziell als Formel interpretierbare Zellwerte erhalten ein führendes Apostroph.
- **Nur benötigte Berechtigungen:**
  - `menus` – Kontextmenüeinträge im Ordnerbereich
  - `accountsRead` – Konten, Ordner und Papierkorb (`specialUse: "trash"`) auslesen
  - `messagesRead` – Nachrichten-Metadaten sowie Inhalts-/Anhangsabgleich für Duplikatkandidaten
  - `downloads` – lokalen Speicherdialog für CSV-Dateien öffnen und Abschluss prüfen
  - `messagesMove` *(optional)* – wird erst beim ausdrücklich bestätigten Nachkopieren (`messages.copy`) oder Verschieben in den Papierkorb (`messages.move`) angefragt.
- **Kein `messagesDelete`:** Das Add-on ruft niemals `messages.delete` auf und kann keine E-Mails endgültig löschen.

## Entwicklung, Tests & Build

- `src/` – Manifest V3, Hintergrundskript, Export-, Vergleichs-, Berichts-, Synchronisierungs- und Duplikatmodule sowie zweisprachige Texte (`_locales/de`, `_locales/en`).
- `tests/` – Automatisierte Node.js-Tests mit synthetischen Testdaten und simulierten APIs. Die Erweiterung selbst benötigt keine Laufzeit außerhalb von Thunderbird.
- `dist/` – Lokal gebaute `.xpi`-Pakete (in `.gitignore` ausgeschlossen).

```sh
node --test --test-isolation=none tests/*.test.mjs
mkdir -p dist
(cd src && python3 -m zipfile -c ../dist/MailFolderCompare-1.1.0.xpi manifest.json background.js export.html export.js csv.mjs index.mjs compare.html compare.css compare.js compare.mjs report.mjs sync.mjs duplicates.html duplicates.js duplicates.mjs icons _locales)
python3 -m zipfile -t dist/MailFolderCompare-1.1.0.xpi
```

---

[English README](README.md) · [Thunderbird Add-ons](https://addons.thunderbird.net/addon/mailfolder-compare/) · [tabbert.dev](https://tabbert.dev) · [Entwicklungsstand und Planung](ROADMAP.md) · [Änderungen](CHANGELOG.md) · [ATN-Einreichung & Datenschutz](docs/ATN.md) · [Entwicklungsrichtlinien](AGENTS.md) · [MPL 2.0](LICENSE)
