# Baut alle Übungsvideos:
#   1. Stufen-Titel aus der Datenbank holen
#   2. Sprachaufnahmen erzeugen (ElevenLabs, mit Cache)
#   3. Zeitplan berechnen und jedes Video rendern (render.js)
#
# Aufruf:  python3 videos/src/build.py            -> alle Videos
#          python3 videos/src/build.py decke      -> nur eines (slug)
#
# Für die Datenbank wird die Supabase-Verwaltungs-API benutzt
# (Token setzt in der Cloud-Umgebung der Proxy ein).

import json, subprocess, sys
from pathlib import Path

from scripts import VIDEOS, STAGES_SAY, OUTRO_SAY
from tts import synthesize, duration

ROOT = Path(__file__).resolve().parent.parent          # videos/
OUT_DIR = ROOT                                          # videos/<slug>.mp4
BUILD = ROOT / "build"
PROJECT = "byvcvkmqszmsgfbetwno"

VOICE_OFFSET = 0.35     # Sprache beginnt kurz nach dem Szenenwechsel
TAIL = 0.6              # Pause nach dem Satz
MIN_DURATION = {"title": 3.6, "stages": 6.0, "outro": 4.5}


def db_query(sql):
    r = subprocess.run([
        "curl", "-sS", "-X", "POST",
        f"https://api.supabase.com/v1/projects/{PROJECT}/database/query",
        "-H", "Authorization: Bearer proxy-injected",
        "-H", "Content-Type: application/json",
        "--data-binary", json.dumps({"query": sql}),
    ], capture_output=True, text=True, check=True)
    return json.loads(r.stdout)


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
            sc["say"] = STAGES_SAY[len(titles)]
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
    only = sys.argv[1:]
    stages, ids = load_stages()
    for v in VIDEOS:
        if only and v["slug"] not in only:
            continue
        build_video(v, stages)
    # Zuordnung Übung -> Video (für die Datenbank)
    mapping = {ids[v["exercise"]]: f"videos/{v['slug']}.mp4" for v in VIDEOS}
    (BUILD / "mapping.json").write_text(json.dumps(mapping, indent=1))


if __name__ == "__main__":
    main()
