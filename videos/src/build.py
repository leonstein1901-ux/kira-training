# Baut alle Übungsvideos:
#   1. Stufen-Titel aus der Datenbank holen
#   2. Sprachaufnahmen erzeugen (ElevenLabs, mit Cache)
#   3. Zeitplan berechnen und jedes Video rendern (render.js)
#
#   4. video_url der Übung in der Datenbank setzen (mit Fingerabdruck, siehe check.py)
#      -> erst NACH dem Push, damit die Adresse nie auf eine fehlende Datei zeigt
#
# Aufruf:  python3 videos/src/build.py            -> alle Videos rendern
#          python3 videos/src/build.py decke      -> nur eines (slug) rendern
#          python3 videos/src/build.py --publish decke  -> nur video_url setzen
#
# Für die Datenbank wird die Supabase-Verwaltungs-API benutzt
# (Token setzt in der Cloud-Umgebung der Proxy ein).

import json, subprocess, sys
from pathlib import Path

from scripts import VIDEOS, stages_say, OUTRO_SAY
from tts import synthesize, duration
from db import db_query, sql_text
from check import fingerprint

ROOT = Path(__file__).resolve().parent.parent          # videos/
OUT_DIR = ROOT                                          # videos/<slug>.mp4
BUILD = ROOT / "build"

VOICE_OFFSET = 0.35     # Sprache beginnt kurz nach dem Szenenwechsel
TAIL = 0.6              # Pause nach dem Satz
MIN_DURATION = {"title": 3.6, "stages": 6.0, "outro": 4.5}



def load_stages():
    rows = db_query("""select e.name, e.id, s.number, s.title from exercises e
                       join stages s on s.exercise_id = e.id order by e.name, s.number""")
    stages, ids = {}, {}
    for r in rows:
        stages.setdefault(r["name"], []).append(r["title"])
        ids[r["name"]] = r["id"]
    return stages, ids


def build_video(v, stages):
    titles = stages[v["exercise"]]
    scenes = []
    for sc in v["scenes"]:
        sc = dict(sc)
        if sc["type"] == "stages":
            sc["stages"] = titles
            sc["say"] = stages_say(len(titles))
        if sc["type"] == "outro":
            sc["say"] = OUTRO_SAY
        if sc["type"] == "title":
            sc["title"] = v["exercise"]
        scenes.append(sc)

    # Sprachaufnahmen (mit Nachbarsätzen für natürliche Betonung)
    t = 0.0
    for i, sc in enumerate(scenes):
        prev = scenes[i - 1]["say"] if i > 0 else None
        nxt = scenes[i + 1]["say"] if i + 1 < len(scenes) else None
        audio = synthesize(sc["say"], prev, nxt)
        d = duration(audio)
        sc["audio"] = str(audio)
        sc["voiceOffset"] = VOICE_OFFSET
        sc["start"] = round(t, 3)
        sc["duration"] = round(max(d + VOICE_OFFSET + TAIL, MIN_DURATION.get(sc["type"], 0)), 3)
        t += sc["duration"]

    data = {"slug": v["slug"], "kicker": v["kicker"], "scenes": scenes, "total": round(t + 0.8, 3)}
    BUILD.mkdir(exist_ok=True)
    json_path = BUILD / f"{v['slug']}.json"
    json_path.write_text(json.dumps(data, ensure_ascii=False, indent=1))

    out = OUT_DIR / f"{v['slug']}.mp4"
    print(f"🎬 {v['slug']} ({data['total']:.1f} s)")
    subprocess.run(["node", str(Path(__file__).parent / "render.js"), str(json_path), str(out)], check=True)
    return out


def main():
    args = sys.argv[1:]
    publish_only = "--publish" in args
    only = [a for a in args if a != "--publish"]
    stages, ids = load_stages()
    unknown = [v["exercise"] for v in VIDEOS if (not only or v["slug"] in only) and v["exercise"] not in stages]
    if unknown:
        sys.exit(f"Diese Übungen gibt es nicht in der Datenbank: {unknown}")
    for v in VIDEOS:
        if only and v["slug"] not in only:
            continue
        if publish_only:
            publish(v, stages, ids)
        else:
            build_video(v, stages)


# video_url setzen – mit Fingerabdruck, damit check.py Änderungen erkennt
def publish(v, stages, ids):
    url = f"videos/{v['slug']}.mp4?v={fingerprint(v['exercise'], stages[v['exercise']])}"
    db_query(f"update exercises set video_url = {sql_text(url)} where id = {sql_text(ids[v['exercise']])}")
    print(f"   -> {v['exercise']}: {url}")


if __name__ == "__main__":
    main()
