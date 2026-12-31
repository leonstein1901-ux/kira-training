# Erzeugt die Sprachaufnahmen mit ElevenLabs.
# Jeder Text wird nur einmal erzeugt (Cache nach Inhalt) – spart Zeichen-Kontingent.
#
# Der API-Key steht NICHT hier: In der Cloud-Umgebung setzt der Proxy ihn ein.
# Lokal: Umgebungsvariable ELEVENLABS_API_KEY setzen.

import hashlib, json, os, subprocess, sys, time
from pathlib import Path

VOICE_ID = "XrExE9yKIg1WjnnlVkGX"     # "Matilda" – Standardstimme (Bibliotheksstimmen gehen im Free-Plan nicht per API)
MODEL_ID = "eleven_multilingual_v2"
AUDIO_DIR = Path(__file__).resolve().parent.parent / "build" / "audio"


def audio_path(text):
    key = hashlib.sha1(f"{VOICE_ID}|{MODEL_ID}|{text}".encode()).hexdigest()[:16]
    return AUDIO_DIR / f"{key}.mp3"


def synthesize(text, previous_text=None, next_text=None):
    out = audio_path(text)
    if out.exists():
        return out
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)
    body = {
        "text": text,
        "model_id": MODEL_ID,
        "voice_settings": {"stability": 0.55, "similarity_boost": 0.8, "style": 0.15, "use_speaker_boost": True},
    }
    if previous_text: body["previous_text"] = previous_text
    if next_text: body["next_text"] = next_text
    tmp = out.with_suffix(".part")
    # Bei "zu viele Anfragen" (429) kurz warten und erneut versuchen.
    # Darum Videos auch immer nacheinander bauen, nie mehrere gleichzeitig.
    for wait in [0, 10, 30, 60]:
        if wait:
            print(f"  ⏳ ElevenLabs ausgelastet (429) – warte {wait} s …", file=sys.stderr)
            time.sleep(wait)
        result = _request(body, tmp)
        if result.stdout.strip() != "429":
            break
    if result.stdout.strip() != "200":
        msg = tmp.read_text(errors="ignore")[:300] if tmp.exists() else result.stderr
        tmp.unlink(missing_ok=True)
        raise RuntimeError(f"ElevenLabs-Fehler {result.stdout}: {msg}")
    tmp.rename(out)
    print(f"  🎙️  {len(text):4d} Zeichen: {text[:60]}…", file=sys.stderr)
    return out


def _request(body, tmp):
    return subprocess.run([
        "curl", "-sS", "-X", "POST",
        f"https://api.elevenlabs.io/v1/text-to-speech/{VOICE_ID}?output_format=mp3_44100_128",
        "-H", f"xi-api-key: {os.environ.get('ELEVENLABS_API_KEY', 'proxy-injected')}",
        "-H", "Content-Type: application/json",
        "--data-binary", json.dumps(body),
        "-o", str(tmp), "-w", "%{http_code}",
    ], capture_output=True, text=True)


def duration(path):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                        "-of", "default=nw=1:nk=1", str(path)], capture_output=True, text=True)
    return float(r.stdout.strip())
