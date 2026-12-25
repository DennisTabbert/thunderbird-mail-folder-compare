# MailFolder Compare

## Einstieg

- Zuerst README.md, ROADMAP.md und CHANGELOG.md lesen und den Git-Status (`git status`) prüfen. Das öffentliche Repository liegt auf GitHub unter `DennisTabbert/thunderbird-mail-folder-compare` (Branch `main`).
- Repository-Namen für dieses und zukünftige Projekte immer nach GitHub-Standard in Kleinbuchstaben mit Bindestrichen (`kebab-case`) wählen.
- Knapp auf Deutsch kommunizieren. Kontingent schonen, keine parallelen Agenten. Nur den beauftragten Schritt bearbeiten. Keine Veröffentlichung auf addons.thunderbird.net und kein Push ohne ausdrückliche Zustimmung.
- Stand 1.1.0 (`mailfolder-compare@tabbert.dev`, als offizielles GitHub-Release `v1.1.0` veröffentlicht) baut auf `1.0.0` auf (CSV-Export, Ordnervergleich, Ergebnisübersicht, Differenzsynchronisierung, Duplikatsuche mit SHA-256-Prüfung und Papierkorb-Bereinigung, Kontextmenü-Sprachwechsel, Icon-Set `16–128 px` + SVG, `homepage_url`/`developer`, `docs/ATN.md`) und ergänzt die Textkorrektur „unten unter“ in `syncHint`, die optionale Einzel-/Sammelauswahl unsicherer Duplikate inkl. Warnhinweis, **Unsicher**-Badge, angepasstem Bestätigungstext und Keeper-Schutz sowie den Zeilenumbruch `.group > .hint` in der Duplikatansicht. `dist/MailFolderCompare-1.1.0.xpi` ist gebaut, geprüft und als GitHub-Release `v1.1.0` veröffentlicht; `tabbert.dev` verlinkt mit Status `v1.1.0`. In Thunderbird bestätigt sind Export, Vergleich, Übersicht, IMAP-Kopiertest, Duplikat-Scan, Papierkorb-Bereinigung, englischer Sprachwechsel inkl. Kontextmenü, das neue Icon im Add-ons-Manager sowie am 25.12.2026 die `1.1.0`-Änderungen. Auf `addons.thunderbird.net` (`https://addons.thunderbird.net/addon/mailfolder-compare/`) wurde `v1.0.0` am 24.12.2026 eingereicht (wartet auf Freigabe); `dist/MailFolderCompare-1.1.0.xpi` liegt bereit zum manuellen Nachreichen auf ATN.

## Entwicklung

- Kostenlose, quelloffene Thunderbird-MailExtension unter MPL 2.0. JavaScript, HTML, CSS und JSON ohne Frameworks oder unnötige Abhängigkeiten. Kleine Module, englische Bezeichner und Kommentare, einfache Lösungen.
- Vor API-Änderungen die offizielle Dokumentation für Release und ESR sowie die lokale Thunderbird-Version prüfen. Stabile öffentliche APIs bevorzugen. Linux, Windows und macOS berücksichtigen.
- Deutsche und englische Texte über _locales, dezente Thunderbird-nahe Oberfläche für helle und dunkle Designs.
- Nur erforderliche Berechtigungen pro Ausbaustufe. Ausschließlich lokale Verarbeitung, keine externen Dienste, Telemetrie, Werbung, Zugangsdaten oder sensiblen Protokolle. Keine realen Maildaten, Profile oder Exporte im Repository. Nur synthetische Testdaten.
- Keine automatische Mailänderung, niemals verschieben oder löschen. Später nur ausgewählte, eindeutig fehlende Nachrichten nach Vorschau und Bestätigung kopieren. Keine IMAP-UID oder lokale Nachrichten-ID als kontenübergreifenden Schlüssel verwenden.
- Kernlogik automatisiert testen. Vor Übergabe Tests ausführen, XPI bei Änderungen in src neu bauen und Inhalt prüfen. Simulierte Tests und echte Thunderbird-Tests getrennt ausweisen.
