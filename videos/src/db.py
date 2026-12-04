# Datenbankzugriff über die Supabase-Verwaltungs-API.
# Das Token setzt in der Cloud-Umgebung der Proxy ein ("proxy-injected").

import json, subprocess

PROJECT = "byvcvkmqszmsgfbetwno"


def db_query(sql):
    r = subprocess.run([
        "curl", "-sS", "--fail-with-body", "-X", "POST",
        f"https://api.supabase.com/v1/projects/{PROJECT}/database/query",
        "-H", "Authorization: Bearer proxy-injected",
        "-H", "Content-Type: application/json",
        "--data-binary", json.dumps({"query": sql}),
    ], capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"Datenbankfehler: {r.stdout or r.stderr}")
    return json.loads(r.stdout)


def sql_text(value):
    """Text sicher als SQL-Literal einsetzen."""
    return "'" + str(value).replace("'", "''") + "'"
