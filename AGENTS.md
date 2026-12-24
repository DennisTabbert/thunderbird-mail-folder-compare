# MailFolder Compare

## Einstieg

- Zuerst README.md, ROADMAP.md und CHANGELOG.md lesen und den Git-Status (`git status`) prüfen. Das öffentliche Repository liegt auf GitHub unter `DennisTabbert/thunderbird-mail-folder-compare` (Branch `main`).
- Repository-Namen für dieses und zukünftige Projekte immer nach GitHub-Standard in Kleinbuchstaben mit Bindestrichen (`kebab-case`) wählen.
- Knapp auf Deutsch kommunizieren. Kontingent schonen, keine parallelen Agenten. Nur den beauftragten Schritt bearbeiten. Keine Veröffentlichung auf addons.thunderbird.net und kein Push ohne ausdrückliche Zustimmung.
- Stand 1.0.0 (`mailfolder-compare@tabbert.dev`, als offizielles GitHub-Release `v1.0.0` veröffentlicht) umfasst CSV-Export (0.1.0), Ordnervergleich (0.2.0/0.2.1), Ergebnisübersicht (0.3.0), Differenzsynchronisierung (0.4.0/0.4.1), Duplikatsuche mit SHA-256-Prüfung und Papierkorb-Bereinigung (0.5.0), Kontextmenü-Sprachwechsel (0.5.1), eigenes Icon-Set (`src/icons/icon.svg` + PNGs 16–128 px, Tab-Favicons), `homepage_url`/`developer` im Manifest, aktualisierte DE/EN-Kurzbeschreibungen, `docs/ATN.md` sowie 56 automatisierte simulierte Tests (inkl. Manifest-/Icon-/Sicherheitschecks). `dist/MailFolderCompare-1.0.0.xpi` ist gebaut, geprüft und als GitHub-Release `v1.0.0` veröffentlicht; `tabbert.dev` verlinkt mit Status `v1.0.0`. In Thunderbird bestätigt sind Export, Vergleich, Übersicht, IMAP-Kopiertest, Duplikat-Scan, Papierkorb-Bereinigung, englischer Sprachwechsel inkl. Kontextmenü sowie das neue Icon im Add-ons-Manager. `v1.0.0` wurde am 24.12.2026 auf `addons.thunderbird.net` (`https://addons.thunderbird.net/addon/mailfolder-compare/`, wartet auf Freigabe) eingereicht und ist in GitHub *About*, `README.md`/`README.de.md` und `tabbert.dev` verlinkt.

## Entwicklung

- Kostenlose, quelloffene Thunderbird-MailExtension unter MPL 2.0. JavaScript, HTML, CSS und JSON ohne Frameworks oder unnötige Abhängigkeiten. Kleine Module, englische Bezeichner und Kommentare, einfache Lösungen.
- Vor API-Änderungen die offizielle Dokumentation für Release und ESR sowie die lokale Thunderbird-Version prüfen. Stabile öffentliche APIs bevorzugen. Linux, Windows und macOS berücksichtigen.
- Deutsche und englische Texte über _locales, dezente Thunderbird-nahe Oberfläche für helle und dunkle Designs.
- Nur erforderliche Berechtigungen pro Ausbaustufe. Ausschließlich lokale Verarbeitung, keine externen Dienste, Telemetrie, Werbung, Zugangsdaten oder sensiblen Protokolle. Keine realen Maildaten, Profile oder Exporte im Repository. Nur synthetische Testdaten.
- Keine automatische Mailänderung, niemals verschieben oder löschen. Später nur ausgewählte, eindeutig fehlende Nachrichten nach Vorschau und Bestätigung kopieren. Keine IMAP-UID oder lokale Nachrichten-ID als kontenübergreifenden Schlüssel verwenden.
- Kernlogik automatisiert testen. Vor Übergabe Tests ausführen, XPI bei Änderungen in src neu bauen und Inhalt prüfen. Simulierte Tests und echte Thunderbird-Tests getrennt ausweisen.
