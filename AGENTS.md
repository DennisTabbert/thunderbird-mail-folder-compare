# MailFolder Compare

## Einstieg

- Zuerst README.md, ROADMAP.md und CHANGELOG.md lesen und den Git-Status (`git status`) prüfen. Das öffentliche Repository liegt auf GitHub unter `DennisTabbert/thunderbird-mail-folder-compare` (Branch `main`).
- Repository-Namen für dieses und zukünftige Projekte immer nach GitHub-Standard in Kleinbuchstaben mit Bindestrichen (`kebab-case`) wählen.
- Knapp auf Deutsch kommunizieren. Kontingent schonen, keine parallelen Agenten. Nur den beauftragten Schritt bearbeiten. Keine Veröffentlichung auf addons.thunderbird.net und kein Push ohne ausdrückliche Zustimmung.
- Stand 0.5.0 (`mailfolder-compare@tabbert.dev`, als GitHub Pre-Release `v0.5.0` veröffentlicht) enthält CSV-Export (0.1.0), Ordnervergleich (0.2.0/0.2.1), Ergebnisübersicht (0.3.0, `report.mjs`), Differenzsynchronisierung (0.4.0/0.4.1, `sync.mjs`), Duplikatsuche und Bereinigung direkt in den Konto-Papierkorb (0.5.0, `duplicates.mjs`, automatischer SHA-256-Inhalts-/Anhangsabgleich für Kandidaten, 3 Sicherheitsstufen, `findTrashFolder` über `specialUse: ["trash"]` mit `messages.move`, mind. 1 Original bleibt immer erhalten, niemals endgültig löschen, weiterhin nur optionale Berechtigung `messagesMove`, 54 automatisierte simulierte Tests bestanden, `dist/MailFolderCompare-0.5.0.xpi` gebaut und geprüft) sowie zweisprachige GitHub-Dokumentation (`README.md` EN, `README.de.md` DE). In Thunderbird bestätigt sind Export, Vergleich (0.2.1), Übersicht (0.3.0), IMAP-Kopiertest (0.4.0) sowie Duplikat-Scan und Papierkorb-Bereinigung (0.5.0). Noch offen: Gegenprüfung 0.4.1, Abbruch-/Fehlerfälle, englische Oberfläche, dunkles Design und spätere `1.0`-Vorbereitung. Stand, Prüfungen und offene Punkte für den nächsten Chat aktuell halten.

## Entwicklung

- Kostenlose, quelloffene Thunderbird-MailExtension unter MPL 2.0. JavaScript, HTML, CSS und JSON ohne Frameworks oder unnötige Abhängigkeiten. Kleine Module, englische Bezeichner und Kommentare, einfache Lösungen.
- Vor API-Änderungen die offizielle Dokumentation für Release und ESR sowie die lokale Thunderbird-Version prüfen. Stabile öffentliche APIs bevorzugen. Linux, Windows und macOS berücksichtigen.
- Deutsche und englische Texte über _locales, dezente Thunderbird-nahe Oberfläche für helle und dunkle Designs.
- Nur erforderliche Berechtigungen pro Ausbaustufe. Ausschließlich lokale Verarbeitung, keine externen Dienste, Telemetrie, Werbung, Zugangsdaten oder sensiblen Protokolle. Keine realen Maildaten, Profile oder Exporte im Repository. Nur synthetische Testdaten.
- Keine automatische Mailänderung, niemals verschieben oder löschen. Später nur ausgewählte, eindeutig fehlende Nachrichten nach Vorschau und Bestätigung kopieren. Keine IMAP-UID oder lokale Nachrichten-ID als kontenübergreifenden Schlüssel verwenden.
- Kernlogik automatisiert testen. Vor Übergabe Tests ausführen, XPI bei Änderungen in src neu bauen und Inhalt prüfen. Simulierte Tests und echte Thunderbird-Tests getrennt ausweisen.
