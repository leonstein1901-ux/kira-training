# Kira Training

Gemeinsames Trainingstagebuch der Familie für Kira – eine Web-App (PWA) fürs iPhone.

**App:** <https://kira-training.vercel.app> · **Anleitung für die Familie:** <https://kira-training.vercel.app/anleitung.html>

## Was die App kann

- **Eintragen** – Schnell-Eintrag in unter 10 Sekunden (Übung, Bewertung 1–5, Ablenkung)
- **Tagebuch** – alle Einträge der Familie, filterbar; eigene ändern/löschen
- **Übungen** – Übungen mit Stufen und Erklärvideo; Änderungen per Familienabstimmung
- **Denkspiele** – 7 fertige Spiele für drinnen mit Material, Aufbau und Sicherheitshinweis (Filter unter „Übungen“)
- **Fortschritt** – Trainings pro Person (30 Tage), Wochen-Durchschnitt pro Übung
- **Offline** – Einträge werden auf dem Gerät gespeichert und später hochgeladen

## Ordnerstruktur

```
kira-training/
├── index.html              Grundgerüst (Kopf, Inhalt, Navigation unten)
├── anleitung.html          Installationsanleitung für die Familie (ohne Familien-Code!)
├── manifest.webmanifest    App-Name, Icons, Farben (für „Zum Home-Bildschirm“)
├── sw.js                   Service Worker: App startet auch offline
├── css/style.css           Gestaltung, Hell-/Dunkelmodus
├── js/
│   ├── app.js              Einstieg: Navigation, Offline-Hinweis, Abstimmungs-Badge
│   ├── config.js           Supabase-Adresse + öffentlicher Schlüssel
│   ├── supabase.js         Verbindung zur Datenbank
│   ├── auth.js             Anmeldung (anonym + Familien-Code + Name)
│   ├── data.js             alle Datenbankzugriffe, Offline-Warteschlange, Sync
│   ├── store.js            Speicher auf dem Gerät (IndexedDB)
│   ├── stage-hint.js       Regel für „bereit für die nächste Stufe?“
│   ├── utils.js            kleine Helfer
│   ├── vendor/             supabase-js und Chart.js (lokal gebündelt)
│   └── views/              eine Datei pro Seite
├── supabase/               Datenbank: schema.sql + Updates + Vorlage für die Familie
├── videos/                 Erklärvideos + wie man neue erstellt (siehe videos/README.md)
└── docs/trainingsplan.md   Trainingsplan für Kira (Regeln, Signalwörter, Bewertung)
```

## Veröffentlichen

Die App liegt auf **Vercel** und ist mit diesem GitHub-Repository verbunden:
jeder Push auf `main` wird nach ca. einer Minute automatisch veröffentlicht.
Es gibt keinen Build-Schritt – Vercel liefert die Dateien einfach aus.

Nach Änderungen an Dateien, die offline verfügbar sein sollen: in `sw.js`
die Datei in `APP_FILES` eintragen und `CACHE` hochzählen (z. B. `kira-app-v8`).

## Lokal starten

```bash
python3 -m http.server 8000
```

Dann <http://localhost:8000> öffnen. (Direktes Öffnen der Datei geht wegen der
ES-Module und des Service Workers nicht.) Die lokale Version nutzt dieselbe
Datenbank wie die echte App.

## Datenbank

Supabase. Das komplette Schema steht in `supabase/schema.sql`
(Tabellen, Zugriffsregeln, Funktionen für Anmeldung und Abstimmungen).
Der Familien-Code steht absichtlich nirgends im Repository.
