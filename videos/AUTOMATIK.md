# Nächtliche Video-Automatik

Jeden Abend (ca. 22 Uhr) startet eine geplante Claude-Sitzung und arbeitet diese
Anleitung ab. Sie erstellt Videos für neue Übungen und erneuert Videos, deren
Übung sich geändert hat (Name oder Stufen, z. B. nach einer Abstimmung).

## Ablauf

0. **Schreibzugriff holen:** Zuerst das Repository `leonstein1901-ux/kira-training` mit
   Schreibrecht anhängen (Werkzeug `add_repo`, `access: "push"`). Ohne das lehnt GitHub
   den Push mit 403 ab. Klappt das nicht: nichts bauen, mit Hinweis beenden.

1. **Prüfen:** `python3 videos/src/check.py`
   - `"todo": []` → nichts zu tun. **Sofort beenden**, nichts committen.
   - Sonst für jeden Eintrag weiter mit Schritt 2.
   - Archivierte Übungen werden ignoriert.

2. **Drehbuch** in `videos/src/scripts.py` (Liste `VIDEOS`):
   - `status: "fehlt"` und `script_vorhanden: false` → neuen Eintrag schreiben.
     Neuer `slug`: kurz, klein, ASCII, mit Bindestrichen (z. B. `ruhig-warten`), noch nicht vergeben.
   - `status: "veraltet"` → vorhandenen Eintrag anpassen (bei Umbenennung `exercise`
     auf den neuen Namen setzen, `slug` behalten; Texte prüfen, ob sie noch passen).
   - `exercise` muss **exakt** dem Namen in der Datenbank entsprechen.
   - Aufbau wie die bestehenden Einträge: `title` → 1–3 Szenen aus `statement` / `bullets` / `rule`
     → `stages` → `outro`. Video ca. 30–45 s.
   - Inhalt als erfahrene/r Hundetrainer/in: belohnungsbasiert, konkret, sicher.
     Bezug auf Kira (junger Malinois-Typ: zieht an der Leine, bellt viel, geht Menschen an)
     und auf `docs/trainingsplan.md` (Signalwörter, Regeln). Keine Strafe, kein Leinenruck.
     Beschreibung der Übung und Stufen aus der Datenbank berücksichtigen.
   - Gesprochene Sätze kurz und natürlich; insgesamt höchstens ca. 350 Zeichen pro Video
     (ElevenLabs Free: 10.000 Zeichen/Monat).

3. **Bauen:** `python3 videos/src/build.py <slug> [<slug> …]` → erzeugt `videos/<slug>.mp4`.
   **Immer nacheinander bauen, nie mehrere Aufrufe gleichzeitig** (keine Hintergrund-Jobs,
   keine Subagenten) – sonst lehnt ElevenLabs mit 429 ab. Bei kurzem 429 wartet `tts.py`
   selbst und versucht es bis zu 3-mal erneut.

4. **Ein Bild prüfen:** mit ffmpeg ein Standbild aus der Mitte ziehen und ansehen
   (Text lesbar, nichts abgeschnitten).

5. **Veröffentlichen:** nur `videos/<slug>.mp4` und `videos/src/scripts.py` committen und
   auf `main` pushen (Vercel veröffentlicht automatisch).

6. **Erst nach erfolgreichem Push** die Videos in der App freischalten:
   `python3 videos/src/build.py --publish <slug> [<slug> …]`
   Danach `python3 videos/src/check.py` → muss `"todo": []` ergeben.

## Wenn etwas schiefgeht

- **ElevenLabs-Kontingent leer / Fehler 401/402, oder 429 auch nach den Wiederholungen:**
  nichts committen, kein `--publish`, abbrechen. Morgen wird es erneut versucht.
- **Push endgültig abgelehnt (403):** auf keinen Fall `--publish` – sonst zeigt die App
  Videos, die es online nicht gibt. Abbrechen und in der Abschlussmeldung sagen.
- **ffmpeg fehlt:** `apt-get install -y ffmpeg`
- **Push abgelehnt:** `git pull --rebase origin main`, dann erneut pushen.
- Ein Video, das nicht gebaut werden kann, nicht ewig wiederholen: nach dem Abbruch
  einfach enden – die Familie merkt es daran, dass die Übung kein ▶ hat.
