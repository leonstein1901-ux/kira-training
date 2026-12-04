# Drehbücher für die Übungs-Erklärvideos.
# Jede Szene: Typ + Bildinhalt + gesprochener Text ("say").
# Die Stufen-Titel kommen automatisch aus der Datenbank.
#
# Szenentypen:
#   title     – Übungsname groß (kicker = Bereich)
#   statement – eine große Kernaussage (big) mit Unterzeile (small)
#   bullets   – 2–3 Punkte mit Symbol
#   rule      – Warn-/Merkkarte ("Wichtig")
#   stages    – Treppe mit allen Stufen (Text aus DB)
#   outro     – Abschluss (wird für alle Videos gleich gesprochen)

NUMBER_WORDS = {2: "zwei", 3: "drei", 4: "vier", 5: "fünf", 6: "sechs", 7: "sieben", 8: "acht", 9: "neun", 10: "zehn"}


def stages_say(count):
    """Gesprochener Satz zur Stufen-Treppe (passt sich der Anzahl an)."""
    if count == 1:
        return "Diese Übung hat eine Stufe – übt sie, bis sie überall sicher klappt."
    word = NUMBER_WORDS.get(count, str(count))
    return f"Ihr steigert euch in {word} Stufen – Schritt für Schritt, von leicht nach schwer."
OUTRO_SAY = "Kurz üben, aufhören, wenn's gut läuft – und danach in Kira Training eintragen."

VIDEOS = [
{
 "slug": "markerwort", "exercise": "Markerwort & Aufmerksamkeit", "kicker": "Grundlagen",
 "scenes": [
  {"type": "title", "say": "Markerwort und Aufmerksamkeit. Die Basis für jedes Training mit Kira."},
  {"type": "statement", "big": "„Yes!“", "small": "= richtig, Belohnung kommt",
   "say": "Ein kurzes Wort sagt Kira punktgenau: Das war richtig – die Belohnung kommt."},
  {"type": "rule", "text": "Nach jedem „Yes!“ kommt IMMER eine Belohnung.",
   "say": "Die wichtigste Regel: Nach jedem Yes kommt immer eine Belohnung."},
  {"type": "bullets", "items": [("🗣️", "Namen nur einmal sagen"), ("🚫", "Nie zum Schimpfen"), ("👀", "Jeden Blick belohnen")],
   "say": "Ihren Namen sagst du nur einmal, nie zum Schimpfen. Und jeden freiwilligen Blick zu dir belohnst du."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "sitz-platz-bleib", "exercise": "Sitz/Platz-Bleib", "kicker": "Grundlagen",
 "scenes": [
  {"type": "title", "say": "Sitz und Platz – und bleiben, bis du sie auflöst."},
  {"type": "bullets", "items": [("⏱️", "Dauer"), ("📏", "Distanz"), ("🎾", "Ablenkung")],
   "say": "Es gibt drei Stellschrauben: Dauer, Distanz und Ablenkung."},
  {"type": "rule", "text": "Immer nur EINE Stellschraube schwerer machen.",
   "say": "Mach immer nur eine davon schwerer – die anderen beiden bleiben leicht."},
  {"type": "statement", "big": "Zurückgehen", "small": "statt abrufen – dann „Frei“",
   "say": "Geh immer zu Kira zurück und löse mit Frei auf, statt sie aus dem Bleib zu rufen."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "rueckruf", "exercise": "Rückruf „Hier“ + Pfeife", "kicker": "Grundlagen",
 "scenes": [
  {"type": "title", "say": "Der Rückruf. Kira soll sofort und gern zu dir kommen."},
  {"type": "statement", "big": "Pfiff = Jackpot", "small": "Eine Woche lang aufladen",
   "say": "Lade die Pfeife eine Woche lang auf: Pfiff, und sofort gibt es etwas richtig Gutes."},
  {"type": "bullets", "items": [("🪢", "Schleppleine am Geschirr"), ("🎉", "Kommen lohnt sich immer"), ("🏃", "Danach: „Lauf!“")],
   "say": "Draußen erst an der Schleppleine. Kommen muss sich immer lohnen – danach darf sie weiter schnüffeln."},
  {"type": "rule", "text": "Nur rufen, wenn du es durchsetzen kannst.",
   "say": "Und: Ruf nur, wenn du es auch durchsetzen kannst."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "lass-es", "exercise": "„Lass es“ (Impulskontrolle)", "kicker": "Grundlagen",
 "scenes": [
  {"type": "title", "say": "Lass es. Hier lernt Kira, sich selbst zu bremsen."},
  {"type": "statement", "big": "Abwenden lohnt sich", "small": "Faust zu – Kira weicht zurück – „Yes!“",
   "say": "Das Prinzip: Wendet sie sich von etwas ab, bekommt sie etwas Besseres aus deiner Hand."},
  {"type": "rule", "text": "Nie das geben, wovon sie sich abwenden sollte.",
   "say": "Sie bekommt nie das, wovon sie sich abwenden sollte – immer etwas aus deiner Hand."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "decke", "exercise": "Decke & Entspannung", "kicker": "Ruhe",
 "scenes": [
  {"type": "title", "say": "Decke und Entspannung. Der Aus-Knopf für Kira."},
  {"type": "statement", "big": "Ruhe ist trainierbar", "small": "wie Sitz und Platz",
   "say": "Ein Malinois muss Ruhe genauso lernen wie Sitz und Platz."},
  {"type": "bullets", "items": [("🧘", "Ruhig sprechen"), ("🐢", "Langsam füttern"), ("🛏️", "Futter auf die Decke")],
   "say": "Sprich ruhig, füttere langsam, und leg das Futter direkt auf die Decke."},
  {"type": "statement", "big": "Kopf auf den Pfoten", "small": "Seufzen · Hüfte abgekippt",
   "say": "Belohnt wird echte Entspannung: Kopf auf den Pfoten, Seufzen, Hüfte zur Seite."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "zerrspiel", "exercise": "Zerrspiel mit „Aus“", "kicker": "Grundlagen",
 "scenes": [
  {"type": "title", "say": "Zerrspiel mit Aus. Spielen – mit klaren Regeln."},
  {"type": "bullets", "items": [("▶️", "„Nimm's“ = Start"), ("⏹️", "„Aus“ = loslassen"), ("⏳", "Max. 2–3 Minuten")],
   "say": "Nimm's startet das Spiel, Aus heißt loslassen. Und nie länger als zwei, drei Minuten am Stück."},
  {"type": "statement", "big": "Loslassen → weiterspielen", "small": "„Aus“ beendet nicht den Spaß",
   "say": "Der Trick: Nach dem Aus geht das Spiel sofort weiter. So lässt Kira gern los."},
  {"type": "rule", "text": "Zähne an der Haut = Spielpause.",
   "say": "Zähne an der Haut heißt: Pause für ein, zwei Minuten."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "lockere-leine", "exercise": "Lockere Leine", "kicker": "Leine",
 "scenes": [
  {"type": "title", "say": "Lockere Leine. Neben dir lohnt es sich – Ziehen bringt nichts."},
  {"type": "statement", "big": "An der Hosennaht", "small": "Belohnung immer auf Kiras Seite – nie vorne",
   "say": "Belohnt wird immer an deiner Hosennaht, auf Nasenhöhe. Nie vorne."},
  {"type": "statement", "big": "Zug = Stopp", "small": "Kein Ruck · kein Reden · warten",
   "say": "Spannt sich die Leine, bleibst du stehen wie ein Baum. Ohne Ruck. Wird sie locker, geht es weiter."},
  {"type": "bullets", "items": [("🦺", "Y-Brustgeschirr"), ("📏", "Feste Leine, 2–3 m"), ("⏱️", "3–5 Minuten üben")],
   "say": "Dazu ein gutes Brustgeschirr, eine feste Leine und kurze Einheiten."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "bei-fuss", "exercise": "Bei Fuß", "kicker": "Leine",
 "scenes": [
  {"type": "title", "say": "Bei Fuß. Die kurze, präzise Position an deiner linken Seite."},
  {"type": "statement", "big": "Kurz & präzise", "small": "10–30 Sekunden, dann „Frei“",
   "say": "Fuß ist nicht der ganze Spaziergang: zehn bis dreißig Sekunden, dann löst du mit Frei auf."},
  {"type": "bullets", "items": [("🚧", "Engstellen"), ("🚦", "Straße überqueren"), ("🚶", "An Menschen vorbei")],
   "say": "Du brauchst es für Engstellen, an der Straße und um an Menschen vorbeizugehen."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "notfallwende", "exercise": "Richtungswechsel & Notfallwende", "kicker": "Leine",
 "scenes": [
  {"type": "title", "say": "Richtungswechsel und Notfallwende. Dein Notausgang bei Begegnungen."},
  {"type": "statement", "big": "„Kehrt!“", "small": "fröhlich umdrehen – weg – Jackpot",
   "say": "Fröhlich Kehrt sagen, umdrehen, zügig weg – und Kira bekommt einen Jackpot."},
  {"type": "rule", "text": "Auch OHNE Grund üben – sonst wird es ein Warnsignal.",
   "say": "Übe die Wende oft auch ohne Grund. Sonst bedeutet sie bald: Gefahr."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "begegnungen", "exercise": "Begegnungen: „Schau mal“", "kicker": "Begegnungen",
 "scenes": [
  {"type": "title", "say": "Begegnungen. Damit Kira nicht mehr alles anbellt."},
  {"type": "statement", "big": "Hund = gute Sache", "small": "Hinschauen → „Yes!“ → Futter",
   "say": "Kira lernt: Ein Hund oder Mensch bedeutet etwas Gutes. Sie schaut hin – Yes – Futter."},
  {"type": "rule", "text": "Unter der Reizschwelle bleiben! Bellt sie, ist es zu nah.",
   "say": "Die goldene Regel: Bleib unter der Reizschwelle. Frisst sie nicht mehr oder bellt, geh weiter weg."},
  {"type": "bullets", "items": [("📏", "Anfangs 30–50 m Abstand"), ("🏃", "Jogger & Räder: mehr Abstand"), ("📝", "Notiz: Meter ohne Reaktion")],
   "say": "Starte mit viel Abstand, bei Joggern und Radfahrern noch mehr. Und notiere, ab wie vielen Metern es klappt."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "maulkorb", "exercise": "Maulkorbtraining", "kicker": "Sicherheit",
 "scenes": [
  {"type": "title", "say": "Maulkorbtraining. Ein Sicherheitsnetz – keine Strafe."},
  {"type": "statement", "big": "Maulkorb = Leberwurst", "small": "Nase rein – freiwillig",
   "say": "Der Maulkorb wird zur Leberwurst-Schale: Kira steckt die Nase freiwillig hinein."},
  {"type": "bullets", "items": [("🫁", "Hecheln & trinken möglich"), ("🙅", "Nie überstülpen"), ("↩️", "Kratzt sie: Stufe zurück")],
   "say": "Sie muss darin hecheln und trinken können. Nie überstülpen – und kratzt sie, geh eine Stufe zurück."},
  {"type": "stages"}, {"type": "outro"},
 ]},
{
 "slug": "nasenarbeit", "exercise": "Nasenarbeit & Futtersuche", "kicker": "Auslastung",
 "scenes": [
  {"type": "title", "say": "Nasenarbeit. Die beste Auslastung für Kiras Kopf."},
  {"type": "statement", "big": "Schnüffeln beruhigt", "small": "statt endlos Ballwerfen",
   "say": "Schnüffeln macht Hunde nachweislich ausgeglichener – ganz anders als endloses Ballwerfen."},
  {"type": "statement", "big": "„Such!“", "small": "später auch bei Begegnungen",
   "say": "Und das Such wird später zur Strategie, wenn draußen ein Hund auftaucht."},
  {"type": "stages"}, {"type": "outro"},
 ]},
]
