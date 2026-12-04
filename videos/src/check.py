# Welche Übungen brauchen ein (neues) Video?
#
# Jede video_url trägt einen Fingerabdruck von Name + Stufen-Titeln:
#   videos/<slug>.mp4?v=<fingerabdruck>
# Ändert sich die Übung (z. B. per Abstimmung), passt der Abdruck nicht mehr
# -> das Video ist veraltet. Der Zusatz ?v=… sorgt außerdem dafür, dass
# Handys nach einem neuen Video nicht das alte aus dem Speicher zeigen.
#
# Aufruf:  python3 videos/src/check.py      -> Liste als JSON
#          (Ergebnis "todo": [] heißt: alles aktuell)

import hashlib, json, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from db import db_query
from scripts import VIDEOS


def fingerprint(name, stage_titles):
    text = name + "\n" + "\n".join(stage_titles)
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:10]


def load_exercises():
    rows = db_query("""
        select e.id, e.name, e.video_url,
               coalesce(json_agg(s.title order by s.number) filter (where s.number is not null), '[]') as stages
        from exercises e left join stages s on s.exercise_id = e.id
        where not e.archived
        group by e.id order by e.created_at""")
    for r in rows:
        if isinstance(r["stages"], str):
            r["stages"] = json.loads(r["stages"])
    return rows


def status_of(ex):
    fp = fingerprint(ex["name"], ex["stages"])
    url = ex["video_url"] or ""
    if not url:
        return "fehlt", fp
    if not url.endswith(f"?v={fp}"):
        return "veraltet", fp
    return "ok", fp


def main():
    by_name = {v["exercise"]: v["slug"] for v in VIDEOS}
    todo = []
    for ex in load_exercises():
        status, fp = status_of(ex)
        if status == "ok":
            continue
        slug = by_name.get(ex["name"])
        if not slug and ex["video_url"]:
            # umbenannt: Slug aus der alten Video-Adresse
            slug = Path(ex["video_url"].split("?")[0]).stem
        todo.append({
            "status": status,
            "exercise_id": ex["id"],
            "name": ex["name"],
            "stages": ex["stages"],
            "slug": slug,
            "script_vorhanden": ex["name"] in by_name,
        })
    print(json.dumps({"todo": todo}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
