# Erklärvideos zu den Übungen

Jede Übung hat ein kurzes Video (30–45 s, Hochformat 720×1280, mit Sprecherin und Untertiteln). Die App zeigt es in der Detailansicht der Übung (`exercises.video_url`).

## Wie ein Video entsteht

```
src/scripts.py   Drehbuch: Szenen + gesprochener Text pro Übung
src/tts.py       Sprache von ElevenLabs (Stimme "Matilda", Modell multilingual v2), mit Cache
src/stage.html   Motion-Graphics-Bühne: zeichnet jedes Bild exakt für Zeitpunkt t
src/render.js    nimmt die Bilder mit Playwright auf und setzt Bild + Ton mit ffmpeg zusammen
src/build.py     holt die Stufen aus der Datenbank und steuert alles
```

Fertige Videos liegen als `videos/<slug>.mp4` im Repo und werden von Vercel ausgeliefert.

## Neues Video für eine neue Übung

1. In `src/scripts.py` einen Eintrag in `VIDEOS` hinzufügen. `exercise` muss genau dem Übungsnamen in der App entsprechen.
2. `python3 videos/src/build.py <slug>` ausführen.
3. In der Datenbank `video_url` setzen: `update exercises set video_url = 'videos/<slug>.mp4' where name = '…';`

## Kontingent

ElevenLabs Free: 10.000 Zeichen pro Monat. Alle 12 Videos zusammen brauchen etwa 3.300 Zeichen. Bereits erzeugte Sätze liegen im Cache (`videos/build/audio`, nicht im Repo) und kosten nichts erneut.
Bibliotheksstimmen (z. B. deutsche Muttersprachler) gehen über die API erst mit einem bezahlten Plan.
