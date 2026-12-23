# MailFolder Compare

MailFolder Compare soll bei IMAP-Migrationen zeigen, ob unterschiedliche Ordnergrößen durch fehlende Nachrichten oder Duplikate entstehen. Geplant sind ein lokaler CSV-Index, der direkte Ordnervergleich und ein kontrolliertes Nachkopieren.

**Version 0.4.1** vergleicht zwei Ordner direkt in Thunderbird (auch über Kontogrenzen hinweg), zeigt die Ergebnisübersicht mit zeitlicher Verteilung, Suche, Filtern, Sortierung und Ergebnis-CSV und erlaubt das gezielte **Nachkopieren** ausgewählter, eindeutig fehlender Nachrichten. Der lokale CSV-Export eines einzelnen Ordners bleibt verfügbar. Es wird niemals verschoben oder gelöscht.

## Installieren und vergleichen

1. In Thunderbird ab 153 den Add-ons-Manager öffnen. Über das Zahnrad **Add-on aus Datei installieren…** wählen und `dist/MailFolderCompare-0.4.1.xpi` öffnen. Die regulären Berechtigungen bleiben unverändert. `messagesMove` ist optional und wird erst beim ausdrücklich bestätigten Kopieren angefragt.
2. Beide Ordner vollständig synchronisieren. Den Quellordner rechts anklicken und **MailFolder Compare → Ordner vergleichen** wählen.
3. Im Tab die vorausgewählte Quelle prüfen, den Zielordner wählen und **Vergleich starten** anklicken. Beide Listen enthalten Konto und Ordnerpfad. Unterordner werden einzeln verglichen. Virtuelle Ordner und Kontowurzeln sind ausgeschlossen.
4. Oben erscheinen die Kennzahlen (Quelle, Ziel, übereinstimmende Paare, einseitige Funde, unsichere Gruppen, mögliche Duplikatgruppen sowie bei Bedarf zusätzliche Exemplare) und die zeitliche Verteilung der Abweichungen nach Versandjahr (UTC). Ein Klick auf ein Jahr filtert die Ansicht darauf und hebt den Filter beim zweiten Klick wieder auf.
5. Mit Suche (Betreff, Absender oder Message-ID), Kategoriefilter, Jahresfilter und Sortierung (neueste, älteste, größte, Betreff oder Absender) lässt sich das Ergebnis eingrenzen. Der Filter **Alle Abweichungen** blendet Duplikatgruppen bewusst aus, damit keine unvollständigen Gruppen angezeigt werden.
6. Eine Ergebnisgruppe aufklappen, um Betreff, Absender, UTC-Zeit, Größe und Message-ID zu sehen. Bei mehr als 50 Einträgen lädt **Weitere anzeigen** die nächste Gruppe von Einträgen. Die Auswahl lässt sich im selben Tab ändern.
7. Über **Ergebnis als CSV speichern…** wird die aktuell gefilterte Auswahl lokal als UTF-8-CSV (BOM, CRLF, 15 Spalten, wählbares Trennzeichen Semikolon, Komma oder Tabulator) mit Gruppen-IDs von vor der Filterung exportiert. Der Dateivorschlag folgt dem Schema `compare_<Quelle>_<Ziel>_<YYYYMMDD-HHmm>.csv`.

## Fehlende Nachrichten nachkopieren (0.4.x)

1. Nur eindeutig einseitig gefundene Nachrichten (**Nur in der Quelle gefunden** oder **Nur im Ziel gefunden**) besitzen Auswahlkästchen. Übereinstimmende Paare, zusätzliche Exemplare, Duplikate und unsichere Zuordnungen sind ausgeschlossen.
2. Einzelne Nachrichten anhaken oder im Bereich **Fehlende Nachrichten nachkopieren** über **Sichtbare auswählen** alle aktuell sichtbaren Einträge einer Richtung übernehmen.
3. **Vorschau zum Kopieren…** zeigt Richtung, Anzahl, Nachrichtenliste sowie **Paketgröße** (Standard: 10) und **Wiederholungsversuche** (Standard: 2).
4. Erst nach Setzen des Bestätigungskästchens wird **Jetzt kopieren** aktiv. Beim Klick fragt Thunderbird gegebenenfalls einmalig die optionale Berechtigung `messagesMove` an. Bei Ablehnung wird nichts kopiert.
5. Während des Kopierens zeigt ein Fortschrittsbalken den Stand pro Paket; **Abbrechen** stoppt sicher zwischen Paketen bzw. während der Wartezeit vor einer Wiederholung. Scheitert ein Paket dauerhaft, werden dessen Nachrichten einzeln nachversucht, damit fehlerfreie Nachrichten dennoch kopiert werden.
6. Nach erfolgreichem Kopieren vergleicht die Erweiterung beide Ordner automatisch neu. Ändern sich die lokalen Ordnerzahlen durch laufende Synchronisierung, bleibt die Kopierzusammenfassung erhalten und ein erneuter Vergleich wird empfohlen.

## Ergebnis verstehen

| Anzeige | Bedeutung |
| --- | --- |
| Übereinstimmende Paare | Message-ID, Absenderadresse, Betreff und Versandzeit bis auf die Sekunde stimmen nach Normalisierung überein. Abweichende Größen sind bei vorhandenem Betreff erlaubt. Sind beide Betreffzeilen leer, müssen die Größen bekannt, positiv und gleich sein. |
| Nur in der Quelle oder nur im Ziel gefunden | Für diese Nachricht wurde auf der Gegenseite kein passender Eintrag gefunden. |
| Zusätzliche Exemplare | Zu einem bereits zugeordneten Paar liegen auf einer Seite weitere Exemplare mit denselben Vergleichsmerkmalen vor. Diese Zeile erscheint nur bei Treffern. |
| Unsichere Zuordnungen | Die Message-ID stimmt bei abweichenden oder unvollständigen Metadaten überein. Oder die Metadaten stimmen überein, aber die ID fehlt oder weicht ab. Die Zahl zählt Gruppen, keine bestätigten Paare. |
| Mögliche Duplikate | Eine Message-ID kommt innerhalb eines Ordners mehrfach vor oder mehrere Nachrichten ohne ID haben dieselben Vergleichsmetadaten. Diese Hinweise überlappen mit den anderen Ergebnissen. |

Beispiel mit drei gleichen Exemplaren in der Quelle und zwei im Ziel. Es gibt zwei Paare, ein zusätzliches Exemplar in der Quelle und je eine Duplikatgruppe pro Ordner. Nachrichten mit gleicher ID und unterschiedlichen Betreffzeilen können verschiedene Mails sein.

Der Vergleich verwendet nur die in Thunderbird sichtbaren lokalen Metadaten. Die Erweiterung liest beim Vergleich keine Nachrichtentexte oder Anhänge und speichert keine Ergebnisse. Lokale Nachrichten-IDs, IMAP-UIDs, Labels und Lesestatus entscheiden nicht über die Zuordnung. Zeitangaben werden als absolute Zeitpunkte verglichen. Gleiche Metadaten beweisen keine identischen Nachrichteninhalte.

Die lokalen Ordnerzahlen werden vor und nach dem Einlesen geprüft. Bei Abweichungen erscheint eine Warnung ohne Teilergebnis. Bei unbekannten Zählerständen ist das Ergebnis vorläufig. Auch stabile Zahlen garantieren keine vollständige Serversynchronisierung. Bei Gmail kann dieselbe Nachricht in mehreren Label-Ordnern vorkommen. Vergleiche deshalb jeweils die entsprechenden Ordner und addiere deren Anzahlen nicht ungeprüft.

## CSV-Export testen

1. Einen einzelnen Testordner unter „Lokale Ordner“ rechts anklicken und **MailFolder Compare → Nachrichtenindex exportieren** wählen. Nur synthetische Testnachrichten verwenden.
2. Konto und Ordner im neuen Tab prüfen. Semikolon ist voreingestellt. Komma oder Tabulator sind ebenfalls möglich. **CSV speichern…** anklicken, Speicherort auswählen und den Tab bis zur Bestätigung geöffnet lassen.
3. Zum Prüfen in LibreOffice Calc als UTF-8 mit dem gewählten Trennzeichen importieren, alle Spalten als Text behandeln und Formelauswertung deaktivieren. Zwölf Spalten und eine Datenzeile pro Nachricht erwarten. Ein leerer Ordner ergibt nur die Kopfzeile.

Der Export erfasst die in Thunderbird verfügbaren Nachrichten ohne Unterordner. Vor einer Migration die Synchronisierung abschließen. Während des Exports den Ordner möglichst unverändert lassen. Kontowurzeln, Mehrfachauswahl und virtuelle Ordner werden abgewiesen. Nach dem Neuladen eines Export-Tabs bitte erneut das Ordnermenü verwenden.

## CSV und Datenschutz

- UTF-8 mit BOM, CRLF und festen englischen Spaltennamen. Der Dateivorschlag folgt dem Schema `<Konto>_<Ordner>_<YYYYMMDD-HHmm>.csv` in lokaler Zeit. Unzulässige Zeichen und überlange Namen werden nur im Dateivorschlag angepasst.
- `account`, `folder`, `message_id`, `subject`, `from`, `to` und `cc` verwenden die von Thunderbird bereitgestellten Werte. Mehrere Adressen sind durch Komma und Leerzeichen getrennt. Fehlende Werte bleiben leer. Duplikate bleiben erhalten. Potenziell als Formel interpretierbare Werte erhalten ein führendes Apostroph.
- `date_utc` enthält den Versandzeitpunkt in ISO 8601 mit UTC-Kennung Z. Der ursprüngliche Zeitzonenversatz ist im gelieferten Datum nicht enthalten. `size_bytes` ist die Nachrichtengröße. `read` und `flagged` verwenden true oder false.
- `has_attachments` enthält true, false oder unknown. Die Anhangsprüfung kann Thunderbird zum Nachladen veranlassen. Deshalb erfolgt sie bei IMAP nur bei erkanntem Offline-Modus. Für die Prüfung den Ordner vorab vollständig synchronisieren, Thunderbird offline schalten und den Export öffnen. Lokale Ordner und POP3 werden direkt geprüft. Bei reinen Kopfzeilen, Lesefehlern oder übersprungener Prüfung bleibt der Status unknown.
- Die CSV enthält personenbezogene Metadaten wie Betreff und Adressen. Bewahre sie geschützt und außerhalb des Projekts auf. Das Add-on exportiert weder Bcc noch Nachrichtentexte oder Anhangsdateien. Es verändert keine Nachrichten, speichert keine Zugangsdaten und verwendet keine externen Dienste.
- `menus` erstellt den Menüeintrag, `accountsRead` ermittelt Konto und Ordner, `messagesRead` ermöglicht die Metadaten- und Anhangsprüfung. `downloads` öffnet den Speicherdialog und prüft den Abschluss des eigenen Downloads. `messagesMove` ist nur als optionale Berechtigung (`optional_permissions`) für `messages.copy` beim ausdrücklich bestätigten Nachkopieren hinterlegt. Das Add-on ruft weder `messages.move` noch `messages.delete` auf. Die CSV entsteht lokal im Tab. Das Add-on speichert keine Exporthistorie. Thunderbird kann den Download in seiner eigenen Chronik vermerken.

Zum vorübergehenden Laden über die Add-on-Debugging-Seite „Temporäres Add-on laden…“ wählen und `src/manifest.json` öffnen. Nur eine Variante gleichzeitig laden.

## Entwicklung

- `src/` enthält Manifest V3, Hintergrundskript, Vergleich, Exportseite, CSV-Logik und Übersetzungen.
- `tests/` enthält simulierte API-Tests mit Node.js. Die Erweiterung selbst benötigt keine Laufzeit außerhalb von Thunderbird.
- `dist/` enthält lokale XPI-Pakete und wird von Git ignoriert.

Im Projektstamm unter Linux mit Node.js 24 und Python 3 ausführen. Die ZIP-Datei muss das Manifest direkt auf oberster Ebene enthalten.

```sh
node --test --test-isolation=none tests/*.test.mjs
mkdir -p dist
(cd src && python3 -m zipfile -c ../dist/MailFolderCompare-0.4.1.xpi manifest.json background.js export.html export.js csv.mjs index.mjs compare.html compare.css compare.js compare.mjs report.mjs sync.mjs _locales)
python3 -m zipfile -t dist/MailFolderCompare-0.4.1.xpi
```

**Hinweis bei Update von früheren Entwicklungsständen:** Ab dieser GitHub-Vorabversion lautet die dauerhafte Add-on-ID `mailfolder-compare@tabbert.dev`. Wer zuvor eine interne Build-Version mit `mailfolder-compare@addons.invalid` installiert hatte, sollte diese einmalig in Thunderbird entfernen, bevor die neue XPI-Datei installiert wird.

[Entwicklungsstand und Planung](ROADMAP.md) · [Änderungen](CHANGELOG.md) · [Entwicklungsrichtlinien](AGENTS.md) · [MPL 2.0](LICENSE)
