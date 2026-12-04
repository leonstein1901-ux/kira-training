# Kira Training

Gemeinsames Trainingstagebuch für Kira – eine Web-App (PWA) fürs iPhone.

## Ordnerstruktur

```
kira-training/
├── index.html             Grundgerüst der Seite (Kopf, Inhalt, Navigation unten)
├── manifest.webmanifest   App-Name, Icons, Farben (für „Zum Home-Bildschirm")
├── sw.js                  Service Worker (später: Offline-Betrieb)
├── css/style.css          Gestaltung, Hell-/Dunkelmodus
├── js/app.js              Einstieg: Navigation zwischen den Seiten
└── icons/                 Platzhalter-Icon (Pfote) in mehreren Größen
```

Später kommen dazu: `js/views/` (eine Datei pro Seite) und `supabase/schema.sql` (Datenbank).

## Lokal starten

Die App braucht einen kleinen Webserver (direktes Öffnen der Datei per Doppelklick
funktioniert wegen der ES-Module und des Service Workers nicht).

Im Ordner `kira-training` eine der beiden Varianten:

```bash
python3 -m http.server 8000
# oder
npx serve -l 8000
```

Dann im Browser öffnen: <http://localhost:8000>

## Auf dem iPhone im WLAN testen (optional)

1. Server wie oben starten.
2. IP-Adresse des Computers herausfinden (Mac: Systemeinstellungen → WLAN → Details).
3. Auf dem iPhone in Safari `http://<IP-Adresse>:8000` öffnen.

Hinweis: Ohne HTTPS läuft der Service Worker auf dem iPhone nicht – das ist erst
nach der Veröffentlichung auf Vercel (Schritt 9) der Fall. Layout und Navigation
lassen sich aber schon so prüfen.
