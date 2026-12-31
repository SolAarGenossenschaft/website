# Website der SolAar Genossenschaft

Quelltext von [www.solaar.ch](https://www.solaar.ch). Texte und Bilder lassen
sich direkt auf GitHub ändern, ohne etwas zu installieren. Jede Änderung am
Zweig `main` wird geprüft und danach automatisch veröffentlicht.

**Dieses Repository ist öffentlich.** Keine Passwörter, privaten Adressen oder
Telefonnummern eintragen: Auch gelöschte Inhalte bleiben im Verlauf sichtbar.

## Vorschau

Bis zur Umstellung von www.solaar.ch erscheint jede Änderung am Zweig `main`
auf <https://solaar-web.k8s.oetiker.dev>, von selbst einige Minuten nach dem
Mergen. Suchmaschinen sind dort ausgesperrt. Das Formular funktioniert, seine
Anfragen gehen aber an eine Testadresse und nicht an kontakt@solaar.ch.

## Wo steht was?

| Inhalt | Datei oder Ordner |
|---|---|
| Abschnitte der Startseite | `src/content/home/` |
| Projekte | `src/content/projects/`, Fotos in `src/assets/projekte/` |
| Team | `src/content/team/`, Fotos in `src/assets/team/` |
| Kennzahlen (Mitglieder, Anlagen, MWp) | `src/content/figures.yaml` |
| Adressen im Abschnitt Kontakt | `src/content/contact.yaml` |
| Liste der Dokumente | `src/content/documents.yaml`, PDFs in `public/dokumente/` |
| Impressum, Datenschutz | `src/content/impressum.md`, `src/content/datenschutz.md` |

Viele Dateien beginnen mit einem Block zwischen zwei Zeilen `---`. Dort stehen
Angaben wie Titel oder Reihenfolge, darunter der eigentliche Text. Die Wörter vor
dem Doppelpunkt (`title:`) bleiben, wie sie sind. Enthält ein Titel selbst einen
Doppelpunkt, gehört er in Anführungszeichen: `title: "Neu: Speicher"`.

## Einen Text ändern

1. Die Datei auf GitHub öffnen und oben rechts auf den Stift klicken.
2. Den Text ändern, dann «Commit changes …».
3. Kurz beschreiben, was du geändert hast, «Create a new branch … and start a
   pull request» wählen und bestätigen.
4. Warten, bis die Prüfung `test` grün ist, dann «Merge pull request».

Kurz darauf ist die Änderung auf der Website.

## Ein Projekt hinzufügen

1. Das Foto in `src/assets/projekte/` hochladen («Add file», «Upload files»):
   JPG im Querformat, etwa 1600 Pixel breit, Dateiname klein und ohne Umlaute
   und Leerzeichen, zum Beispiel `olten.jpg`. Fotos vom Handy enthalten oft den
   Standort: vorher entfernen.
   Beim Bestätigen «Create a new branch … and start a pull request» wählen, aber
   noch nicht mergen.
2. Auf der Seite des Repositorys oben links vom Zweig `main` auf den neuen Zweig
   wechseln. So kommen Foto und Text zusammen in denselben Pull Request; ohne
   das Foto wird die Prüfung des Textes rot.
3. In `src/content/projects/` eine Datei `olten.md` anlegen, am einfachsten als
   Kopie einer bestehenden:

   ```markdown
   ---
   title: Aufdachanlage in Olten
   canton: Solothurn
   year: 2027
   kwp: 12.5
   kwh: 10
   images:
     - ../../assets/projekte/olten.jpg
   order: 4
   ---

   Ein bis zwei Sätze zur Anlage.
   ```

   Diesmal direkt in den neuen Zweig speichern («Commit directly to …»).
4. Im Pull Request warten, bis `test` grün ist, dann mergen.

- `canton` ist `Aargau`, `Bern` oder `Solothurn`.
- `year` und `kwh` (Speicher) können fehlen.
- `order` bestimmt die Reihenfolge, die kleinste Zahl steht zuerst.
- Mit `featured: true` erscheint das Projekt auch auf der Startseite. Dort ist
  Platz für drei; bei einem anderen Projekt die Zeile dann entfernen.

## Ein Teamfoto ersetzen oder ergänzen

Das Foto in `src/assets/team/` hochladen. Heisst es gleich wie das alte, ersetzt
es dieses. Sonst in der Datei der Person unter `src/content/team/` die Zeile
`photo: ../../assets/team/vorname-name.jpg` anpassen oder einfügen. Ohne diese
Zeile zeigt die Website die Initialen. Foto und Text gehören wie bei einem
Projekt in denselben Zweig.

## Ein Dokument ersetzen

Das neue PDF in `public/dokumente/` hochladen und in
`src/content/documents.yaml` den Dateinamen hinter `file:` anpassen, beides im
selben Zweig wie bei einem Projekt. Das alte PDF danach löschen.

## Die Prüfung ist rot

Die Website bleibt unverändert, bis alles grün ist. Hinter dem roten Kreuz führt
«Details» zur Meldung. Häufige Ursachen:

- das Foto oder PDF fehlt im selben Zweig,
- ein Dateiname stimmt nicht genau (Gross- und Kleinschreibung zählt),
- ein Doppelpunkt im Titel ohne Anführungszeichen,
- eine Zeile im oberen Block ist falsch eingerückt.

## Eine Änderung rückgängig machen

Den gemergten Pull Request öffnen (unter «Pull requests», «Closed»), unten auf
«Revert» klicken und den neuen Pull Request mergen.

## PLATZHALTER

Was noch niemand bestätigt hat, ist in den Dateien unter `src/content/` mit
`PLATZHALTER` markiert. Ist die Angabe bestätigt, wird die Markierung entfernt.
`pnpm check:launch` listet alle Stellen auf und schlägt fehl, solange es welche
gibt.

## Für Entwickler

Gebaut mit [Astro](https://astro.build) und Svelte. [mise](https://mise.jdx.dev)
installiert Node und pnpm in der richtigen Version:

```sh
mise install
pnpm install
pnpm dev                    # http://localhost:4321
pnpm check && pnpm test     # Typen und Unit-Tests
```

Die Browsertests laufen gegen den Container und einen Mailserver, der nichts
verschickt (braucht [podman](https://podman.io)):

```sh
pnpm exec playwright install chromium
scripts/e2e-stack.sh up     # Website :18080, empfangene Mails :18025
pnpm test:e2e
scripts/e2e-stack.sh down
```

Der Container liest beim Start diese Umgebungsvariablen:

| Variable | Bedeutung | Vorgabe |
|---|---|---|
| `SMTP_HOST`, `SMTP_PORT` | Mailserver | `localhost`, `587` |
| `SMTP_USER`, `SMTP_PASSWORD` | Anmeldung am Mailserver | keine |
| `SMTP_REQUIRE_TLS` | ohne Verschlüsselung nichts senden | `true` |
| `MAIL_FROM` | Absender der Anfragen | `website@solaar.ch` |
| `MAIL_TO` | Empfänger der Anfragen | `kontakt@solaar.ch` |
| `SITE_INDEXABLE` | Suchmaschinen erlauben | `false` |

Sichtbare Änderungen kommen in die Datei `CHANGES`.
