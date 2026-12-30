# Kira Training: Übungspaket „Denkspiele“

Umgesetzt im Zweig `denkspiele`. Vor dem Veröffentlichen `supabase/update_04_denkspiele.sql` im Supabase SQL Editor ausführen.

## Auftrag an Claude Code

Baue die 7 Denkspiele unten als vorgefertigte Übungen in die App ein.

1. Lies zuerst `README.md`, `docs/trainingsplan.md` und `supabase/schema.sql`. Passe die Feldnamen aus dem JSON an das Modell an, nicht umgekehrt: Übungen liegen in `exercises`, Stufen in `stages`. Für Kategorie, `slug`, Material, Aufbau, Dauer und Sicherheitshinweis gibt es dort noch keine Spalten.
2. Übungen bekommen eine Kategorie, falls es noch keine gibt. Neue Kategorie: `Denkspiel`. Bestehende Übungen bleiben unverändert und dürfen ohne Kategorie sein.
3. Lege Spalten und Übungen über eine neue Datei `supabase/update_04_denkspiele.sql` an (und ergänze `schema.sql`), zugeordnet zum Hund Kira. Leon führt sie selbst im Supabase SQL Editor aus, bevor der neue Code auf `main` kommt, denn `main` geht sofort live. Mehrfaches Ausführen darf keine Duplikate erzeugen (Abgleich über `slug`).
4. In der Übungsliste gibt es einen Filter: Alle / Denkspiele.
5. Die Detailansicht zeigt Material, Aufbau, Stufen und Sicherheitshinweis. Der Sicherheitshinweis ist immer sichtbar, nicht eingeklappt.
6. Alles andere läuft wie bei normalen Übungen: Bewertung 1 bis 5, Ablenkungslevel, wer trainiert hat, Notiz, Offline-Speicherung, Vorschlag zum Stufenaufstieg mit Abstimmung.
7. Prüfe, ob es schon eine Übung zur Nasenarbeit gibt, die sich mit der „Leckerli-Suche“ überschneidet, und frag Leon dann, welche bleiben soll.
   **Entschieden (30.12.2026):** Beide bleiben – „Leckerli-Suche“ als Denkspiel für drinnen, „Nasenarbeit & Futtersuche“ für draußen und Begegnungen.
8. Geänderte App-Dateien: `CACHE` in `sw.js` hochzählen.
9. Kein Timer und keine Streaks. Die Dauer ist nur ein Text.

## Fertig, wenn

- [x] alle 7 Denkspiele mit je 3 Stufen in der App stehen
- [x] der Filter funktioniert
- [x] ein Eintrag zu einem Denkspiel gespeichert werden kann, auch offline
- [x] nach zweimaligem Seed immer noch genau 7 Denkspiele da sind
- [x] die Detailansicht auf dem iPhone ohne seitliches Scrollen lesbar ist

## Daten

```json
[
  {
    "slug": "flaschendrehen",
    "name": "Flaschendrehen",
    "kategorie": "Denkspiel",
    "dauer": "ca. 5 Minuten",
    "material": ["3 trockene Plastikflaschen (1 bis 1,5 Liter)", "stabile Schnur", "2 schwere Stühle", "Leckerlis"],
    "aufbau": [
      "Deckel, Deckelring und Etikett entfernen, Flaschen ganz trocknen lassen.",
      "Ein Loch mittig in den Boden stechen. Die Schnur durch Boden und Flaschenhals fädeln, sodass die Flasche quer liegt.",
      "Seitlich ein Loch schneiden, etwas größer als die Leckerlis. Scharfe Kanten abkleben.",
      "Schnur waagrecht und straff auf Nasenhöhe spannen.",
      "Leckerlis durch das seitliche Loch einfüllen."
    ],
    "stufen": [
      {"stufe": 1, "titel": "Eine Flasche", "beschreibung": "Jedes Anstupsen loben. Am Anfang mit der Hand mithelfen, damit etwas herausfällt."},
      {"stufe": 2, "titel": "Drei Flaschen, alle gefüllt", "beschreibung": "Kira dreht die Flaschen ohne Hilfe."},
      {"stufe": 3, "titel": "Nur eine Flasche gefüllt", "beschreibung": "Kira muss erschnüffeln, welche Flasche die richtige ist."}
    ],
    "sicherheit": "Nur unter Aufsicht. Kaputte oder angekaute Flaschen sofort wegwerfen. Stühle dürfen nicht umkippen. Schnur danach abbauen."
  },
  {
    "slug": "schnueffelkarton",
    "name": "Schnüffelkarton",
    "kategorie": "Denkspiel",
    "dauer": "5 bis 10 Minuten",
    "material": ["Karton", "Zeitungspapier oder leere Klorollen", "Leckerlis"],
    "aufbau": [
      "Klammern und Klebeband vom Karton entfernen.",
      "Papier locker zusammenknüllen oder Klorollen hochkant hineinstellen.",
      "Leckerlis dazwischen verteilen."
    ],
    "stufen": [
      {"stufe": 1, "titel": "Wenig Papier", "beschreibung": "Leckerlis liegen fast sichtbar obenauf."},
      {"stufe": 2, "titel": "Voller Karton", "beschreibung": "Leckerlis liegen tief zwischen dem Papier."},
      {"stufe": 3, "titel": "Drei Kartons", "beschreibung": "Nur in einem Karton ist etwas versteckt."}
    ],
    "sicherheit": "Zerfetzen ist in Ordnung, Fressen nicht. Verschluckt Kira Papier, Spiel beenden."
  },
  {
    "slug": "muffinblech",
    "name": "Muffinblech",
    "kategorie": "Denkspiel",
    "dauer": "ca. 5 Minuten",
    "material": ["Muffinblech", "Bälle, die in die Mulden passen", "Leckerlis"],
    "aufbau": ["Blech auf eine rutschfeste Unterlage stellen.", "Leckerlis in die Mulden legen.", "Bälle darauflegen."],
    "stufen": [
      {"stufe": 1, "titel": "Zwei Bälle", "beschreibung": "Überall liegen Leckerlis, nur zwei Mulden sind abgedeckt."},
      {"stufe": 2, "titel": "Alle Mulden abgedeckt", "beschreibung": "Unter jedem Ball liegt ein Leckerli."},
      {"stufe": 3, "titel": "Nur drei Treffer", "beschreibung": "Alle Mulden sind abgedeckt, nur drei sind gefüllt."}
    ],
    "sicherheit": "Bälle müssen so groß sein, dass Kira sie nicht verschlucken kann. Bälle nach dem Spiel wegräumen."
  },
  {
    "slug": "handtuchrolle",
    "name": "Handtuchrolle",
    "kategorie": "Denkspiel",
    "dauer": "ca. 5 Minuten",
    "material": ["altes Handtuch", "Leckerlis"],
    "aufbau": ["Handtuch flach hinlegen.", "Leckerlis darauf verteilen.", "Handtuch aufrollen."],
    "stufen": [
      {"stufe": 1, "titel": "Locker gerollt", "beschreibung": "Handtuch nur halb aufrollen, das erste Leckerli bleibt sichtbar."},
      {"stufe": 2, "titel": "Eng gerollt", "beschreibung": "Handtuch ganz und fest aufrollen."},
      {"stufe": 3, "titel": "Mit lockerem Knoten", "beschreibung": "Die fertige Rolle einmal locker verknoten."}
    ],
    "sicherheit": "Kein Handtuch mit losen Fäden. Beißt Kira Stücke heraus, Spiel beenden."
  },
  {
    "slug": "huetchenspiel",
    "name": "Hütchenspiel",
    "kategorie": "Denkspiel",
    "dauer": "ca. 5 Minuten",
    "material": ["3 stabile, undurchsichtige Becher", "Leckerlis"],
    "aufbau": ["Becher umgedreht nebeneinanderstellen.", "Vor Kiras Augen ein Leckerli unter einen Becher legen.", "Becher hochheben, sobald sie den richtigen anstupst."],
    "stufen": [
      {"stufe": 1, "titel": "Ein Becher", "beschreibung": "Kira lernt: Anstupsen öffnet den Becher."},
      {"stufe": 2, "titel": "Drei Becher", "beschreibung": "Kira sieht zu, die Becher bleiben stehen."},
      {"stufe": 3, "titel": "Becher verschieben", "beschreibung": "Becher langsam vertauschen, dann suchen lassen."}
    ],
    "sicherheit": "Keine Becher aus Glas, Keramik oder dünnem Plastik."
  },
  {
    "slug": "leckerli-suche",
    "name": "Leckerli-Suche",
    "kategorie": "Denkspiel",
    "dauer": "5 bis 10 Minuten",
    "material": ["Leckerlis"],
    "aufbau": ["Kira warten lassen oder kurz festhalten lassen.", "Leckerlis verstecken.", "Mit „Such!“ freigeben."],
    "stufen": [
      {"stufe": 1, "titel": "Sichtbar", "beschreibung": "Kira sieht beim Auslegen zu."},
      {"stufe": 2, "titel": "Ein Zimmer", "beschreibung": "Kira wartet draußen, Leckerlis liegen am Boden versteckt."},
      {"stufe": 3, "titel": "Mehrere Zimmer", "beschreibung": "Verstecke auch etwas erhöht, bis Nasenhöhe."}
    ],
    "sicherheit": "Leckerlis mitzählen, damit keins liegen bleibt. Nicht in der Nähe von Kabeln, Putzmitteln oder Menschenessen verstecken."
  },
  {
    "slug": "spielzeug-namen",
    "name": "Spielzeug beim Namen",
    "kategorie": "Denkspiel",
    "dauer": "ca. 5 Minuten",
    "material": ["2 bis 3 gut unterscheidbare Spielzeuge", "Leckerlis"],
    "aufbau": ["Ein Spielzeug auswählen und ihm einen festen Namen geben.", "Alle in der Familie benutzen denselben Namen."],
    "stufen": [
      {"stufe": 1, "titel": "Ein Spielzeug", "beschreibung": "Namen sagen und belohnen, wenn Kira es anstupst oder bringt."},
      {"stufe": 2, "titel": "Zwei Spielzeuge", "beschreibung": "Das bekannte Spielzeug liegt neben einem fremden."},
      {"stufe": 3, "titel": "Zwei Namen", "beschreibung": "Kira unterscheidet zwei benannte Spielzeuge."}
    ],
    "sicherheit": "Bei einem Fehler nicht schimpfen, einfach neu versuchen. Spielzeug muss zu groß zum Verschlucken sein."
  }
]
```
