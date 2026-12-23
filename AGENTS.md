# MailFolder Compare

## Einstieg

- Zuerst README.md, ROADMAP.md und CHANGELOG.md lesen und den Git-Status (`git status`) prüfen. Das öffentliche Repository liegt auf GitHub unter `DennisTabbert/thunderbird-mail-folder-compare` (Branch `main`).
- Repository-Namen für dieses und zukünftige Projekte immer nach GitHub-Standard in Kleinbuchstaben mit Bindestrichen (`kebab-case`) wählen.
- Knapp auf Deutsch kommunizieren. Kontingent schonen, keine parallelen Agenten. Nur den beauftragten Schritt bearbeiten. Keine Veröffentlichung auf addons.thunderbird.net und kein Push ohne ausdrückliche Zustimmung.
- Stand 0.4.1 (`mailfolder-compare@tabbert.dev`) enthält den lokalen CSV-Export (0.1.0), den direkten Ordnervergleich (0.2.0/0.2.1), die Ergebnisübersicht mit Suche, Filtern, Sortierung und Ergebnis-CSV (0.3.0, `report.mjs`) sowie die Differenzsynchronisierung zum kontrollierten Nachkopieren eindeutig fehlender Nachrichten (0.4.0/0.4.1, `sync.mjs`, optionale Berechtigung `messagesMove`, 43 automatisierte simulierte Tests bestanden, `dist/MailFolderCompare-0.4.1.xpi` gebaut, geprüft und als GitHub-Pre-Release `v0.4.1` vorbereitet/veröffentlicht). In Thunderbird bestätigt sind der erste IMAP-Onlineexport, der Vergleich von 0.2.1, die Übersicht von 0.3.0 (5.011 vs. 5.492 Nachrichten) und der echte IMAP-Kopiertest von 0.4.0 (9 von 9 Nachrichten kopiert). Die kurze Gegenprüfung von 0.4.1 sowie Abbruch, Fehlerfall, Englisch und dunkles Design stehen noch aus. Die Roadmap (inkl. Vorschlag 0.5 Duplikatsuche und Bereinigung) ist kein Auftrag, Folgeversionen zu implementieren. Stand, Prüfungen und offene Punkte für den nächsten Chat aktuell halten.

## Entwicklung

- Kostenlose, quelloffene Thunderbird-MailExtension unter MPL 2.0. JavaScript, HTML, CSS und JSON ohne Frameworks oder unnötige Abhängigkeiten. Kleine Module, englische Bezeichner und Kommentare, einfache Lösungen.
- Vor API-Änderungen die offizielle Dokumentation für Release und ESR sowie die lokale Thunderbird-Version prüfen. Stabile öffentliche APIs bevorzugen. Linux, Windows und macOS berücksichtigen.
- Deutsche und englische Texte über _locales, dezente Thunderbird-nahe Oberfläche für helle und dunkle Designs.
- Nur erforderliche Berechtigungen pro Ausbaustufe. Ausschließlich lokale Verarbeitung, keine externen Dienste, Telemetrie, Werbung, Zugangsdaten oder sensiblen Protokolle. Keine realen Maildaten, Profile oder Exporte im Repository. Nur synthetische Testdaten.
- Keine automatische Mailänderung, niemals verschieben oder löschen. Später nur ausgewählte, eindeutig fehlende Nachrichten nach Vorschau und Bestätigung kopieren. Keine IMAP-UID oder lokale Nachrichten-ID als kontenübergreifenden Schlüssel verwenden.
- Kernlogik automatisiert testen. Vor Übergabe Tests ausführen, XPI bei Änderungen in src neu bauen und Inhalt prüfen. Simulierte Tests und echte Thunderbird-Tests getrennt ausweisen.
