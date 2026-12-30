-- Update 4: Denkspiele.
--
-- Einmal komplett im Supabase "SQL Editor" ausführen.
-- Mehrfach ausführen schadet nicht: Schon vorhandene Denkspiele (erkannt am
-- slug) bleiben unverändert, auch wenn die Familie sie geändert, archiviert
-- oder eine Stufe hochgesetzt hat.

begin;

alter table exercises add column if not exists category text;   -- z. B. 'Denkspiel', sonst leer
alter table exercises add column if not exists slug     text;   -- fester Kurzname vorgefertigter Übungen
alter table exercises add column if not exists details  jsonb;  -- {duration, material[], setup[], safety}

create unique index if not exists exercises_dog_slug on exercises (dog_id, slug);

do $do$
declare
  v_dog  uuid;
  v_game jsonb;
  v_id   uuid;
  v_games constant jsonb := $json$
[
  {
    "slug": "flaschendrehen",
    "name": "Flaschendrehen",
    "details": {
      "duration": "ca. 5 Minuten",
      "material": [
        "3 trockene Plastikflaschen (1 bis 1,5 Liter)",
        "stabile Schnur",
        "2 schwere Stühle",
        "Leckerlis"
      ],
      "setup": [
        "Deckel, Deckelring und Etikett entfernen, Flaschen ganz trocknen lassen.",
        "Ein Loch mittig in den Boden stechen. Die Schnur durch Boden und Flaschenhals fädeln, sodass die Flasche quer liegt.",
        "Seitlich ein Loch schneiden, etwas größer als die Leckerlis. Scharfe Kanten abkleben.",
        "Schnur waagrecht und straff auf Nasenhöhe spannen.",
        "Leckerlis durch das seitliche Loch einfüllen."
      ],
      "safety": "Nur unter Aufsicht. Kaputte oder angekaute Flaschen sofort wegwerfen. Stühle dürfen nicht umkippen. Schnur danach abbauen."
    },
    "stages": [
      {
        "title": "Eine Flasche",
        "description": "Jedes Anstupsen loben. Am Anfang mit der Hand mithelfen, damit etwas herausfällt."
      },
      {
        "title": "Drei Flaschen, alle gefüllt",
        "description": "Kira dreht die Flaschen ohne Hilfe."
      },
      {
        "title": "Nur eine Flasche gefüllt",
        "description": "Kira muss erschnüffeln, welche Flasche die richtige ist."
      }
    ]
  },
  {
    "slug": "schnueffelkarton",
    "name": "Schnüffelkarton",
    "details": {
      "duration": "5 bis 10 Minuten",
      "material": [
        "Karton",
        "Zeitungspapier oder leere Klorollen",
        "Leckerlis"
      ],
      "setup": [
        "Klammern und Klebeband vom Karton entfernen.",
        "Papier locker zusammenknüllen oder Klorollen hochkant hineinstellen.",
        "Leckerlis dazwischen verteilen."
      ],
      "safety": "Zerfetzen ist in Ordnung, Fressen nicht. Verschluckt Kira Papier, Spiel beenden."
    },
    "stages": [
      {
        "title": "Wenig Papier",
        "description": "Leckerlis liegen fast sichtbar obenauf."
      },
      {
        "title": "Voller Karton",
        "description": "Leckerlis liegen tief zwischen dem Papier."
      },
      {
        "title": "Drei Kartons",
        "description": "Nur in einem Karton ist etwas versteckt."
      }
    ]
  },
  {
    "slug": "muffinblech",
    "name": "Muffinblech",
    "details": {
      "duration": "ca. 5 Minuten",
      "material": [
        "Muffinblech",
        "Bälle, die in die Mulden passen",
        "Leckerlis"
      ],
      "setup": [
        "Blech auf eine rutschfeste Unterlage stellen.",
        "Leckerlis in die Mulden legen.",
        "Bälle darauflegen."
      ],
      "safety": "Bälle müssen so groß sein, dass Kira sie nicht verschlucken kann. Bälle nach dem Spiel wegräumen."
    },
    "stages": [
      {
        "title": "Zwei Bälle",
        "description": "Überall liegen Leckerlis, nur zwei Mulden sind abgedeckt."
      },
      {
        "title": "Alle Mulden abgedeckt",
        "description": "Unter jedem Ball liegt ein Leckerli."
      },
      {
        "title": "Nur drei Treffer",
        "description": "Alle Mulden sind abgedeckt, nur drei sind gefüllt."
      }
    ]
  },
  {
    "slug": "handtuchrolle",
    "name": "Handtuchrolle",
    "details": {
      "duration": "ca. 5 Minuten",
      "material": [
        "altes Handtuch",
        "Leckerlis"
      ],
      "setup": [
        "Handtuch flach hinlegen.",
        "Leckerlis darauf verteilen.",
        "Handtuch aufrollen."
      ],
      "safety": "Kein Handtuch mit losen Fäden. Beißt Kira Stücke heraus, Spiel beenden."
    },
    "stages": [
      {
        "title": "Locker gerollt",
        "description": "Handtuch nur halb aufrollen, das erste Leckerli bleibt sichtbar."
      },
      {
        "title": "Eng gerollt",
        "description": "Handtuch ganz und fest aufrollen."
      },
      {
        "title": "Mit lockerem Knoten",
        "description": "Die fertige Rolle einmal locker verknoten."
      }
    ]
  },
  {
    "slug": "huetchenspiel",
    "name": "Hütchenspiel",
    "details": {
      "duration": "ca. 5 Minuten",
      "material": [
        "3 stabile, undurchsichtige Becher",
        "Leckerlis"
      ],
      "setup": [
        "Becher umgedreht nebeneinanderstellen.",
        "Vor Kiras Augen ein Leckerli unter einen Becher legen.",
        "Becher hochheben, sobald sie den richtigen anstupst."
      ],
      "safety": "Keine Becher aus Glas, Keramik oder dünnem Plastik."
    },
    "stages": [
      {
        "title": "Ein Becher",
        "description": "Kira lernt: Anstupsen öffnet den Becher."
      },
      {
        "title": "Drei Becher",
        "description": "Kira sieht zu, die Becher bleiben stehen."
      },
      {
        "title": "Becher verschieben",
        "description": "Becher langsam vertauschen, dann suchen lassen."
      }
    ]
  },
  {
    "slug": "leckerli-suche",
    "name": "Leckerli-Suche",
    "details": {
      "duration": "5 bis 10 Minuten",
      "material": [
        "Leckerlis"
      ],
      "setup": [
        "Kira warten lassen oder kurz festhalten lassen.",
        "Leckerlis verstecken.",
        "Mit „Such!“ freigeben."
      ],
      "safety": "Leckerlis mitzählen, damit keins liegen bleibt. Nicht in der Nähe von Kabeln, Putzmitteln oder Menschenessen verstecken."
    },
    "stages": [
      {
        "title": "Sichtbar",
        "description": "Kira sieht beim Auslegen zu."
      },
      {
        "title": "Ein Zimmer",
        "description": "Kira wartet draußen, Leckerlis liegen am Boden versteckt."
      },
      {
        "title": "Mehrere Zimmer",
        "description": "Verstecke auch etwas erhöht, bis Nasenhöhe."
      }
    ]
  },
  {
    "slug": "spielzeug-namen",
    "name": "Spielzeug beim Namen",
    "details": {
      "duration": "ca. 5 Minuten",
      "material": [
        "2 bis 3 gut unterscheidbare Spielzeuge",
        "Leckerlis"
      ],
      "setup": [
        "Ein Spielzeug auswählen und ihm einen festen Namen geben.",
        "Alle in der Familie benutzen denselben Namen."
      ],
      "safety": "Bei einem Fehler nicht schimpfen, einfach neu versuchen. Spielzeug muss zu groß zum Verschlucken sein."
    },
    "stages": [
      {
        "title": "Ein Spielzeug",
        "description": "Namen sagen und belohnen, wenn Kira es anstupst oder bringt."
      },
      {
        "title": "Zwei Spielzeuge",
        "description": "Das bekannte Spielzeug liegt neben einem fremden."
      },
      {
        "title": "Zwei Namen",
        "description": "Kira unterscheidet zwei benannte Spielzeuge."
      }
    ]
  }
]
$json$;
begin
  if not exists (select 1 from dogs where name = 'Kira') then
    raise exception 'Kein Hund namens Kira gefunden – zuerst setup_family.sql ausführen';
  end if;

  for v_dog in select id from dogs where name = 'Kira' loop
    for v_game in select * from jsonb_array_elements(v_games) loop
      v_id := null;
      insert into exercises (dog_id, name, category, slug, details)
      values (v_dog, v_game->>'name', 'Denkspiel', v_game->>'slug', v_game->'details')
      on conflict (dog_id, slug) do nothing
      returning id into v_id;

      -- Stufen nur für neu angelegte Denkspiele
      if v_id is not null then
        perform insert_stages(v_id, v_game->'stages');
      end if;
    end loop;
  end loop;
end $do$;

commit;

-- Kontrolle: sollte 7 anzeigen
select count(*) as denkspiele from exercises where category = 'Denkspiel';
