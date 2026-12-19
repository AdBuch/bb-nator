"""Offline installer for a locally reviewed BiVo 2021 performance-goal catalogue.

No network fetch, PDF parsing, or personal data. The input extraction must be
checked against the original PDF by the installer. Never commit either input.
"""
import argparse
import base64
import datetime as dt
import hashlib
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

COMPETENCES = {f"{area}{n}" for area, upper in (("a", 7), ("b", 4), ("c", 4), ("g", 6), ("h", 4))
               for n in range(1, upper + 1)}
MAX_PDF = 100 * 1024 * 1024
MAX_JSON = 8 * 1024 * 1024


def read_bounded(path, limit):
    with Path(path).open("rb") as stream:
        data = stream.read(limit + 1)
    if len(data) > limit:
        raise ValueError("Input exceeds allowed size")
    return data


def unique_keys(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError("Duplicate JSON property")
        obj[key] = value
    return obj


def validate(source_bytes, manifest):
    if not source_bytes.startswith(b"%PDF-"):
        raise ValueError("Original source must be a PDF")
    required = {"version_key", "source_url", "source_sha256", "retrieved_on", "reviewed_goal_ids", "goals"}
    if not isinstance(manifest, dict) or set(manifest) != required:
        raise ValueError("Wrong manifest fields")
    version = manifest["version_key"]
    if not isinstance(version, str) or not re.fullmatch(r"[A-Za-z0-9._-]{1,80}", version):
        raise ValueError("Invalid version key")
    url = manifest["source_url"]
    if not isinstance(url, str) or len(url) > 2048 or any(ord(c) < 33 for c in url):
        raise ValueError("Source URL must be HTTPS")
    parsed = urlsplit(url)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise ValueError("Source URL must be HTTPS without credentials")
    digest = hashlib.sha256(source_bytes).hexdigest()
    if digest != manifest["source_sha256"]:
        raise ValueError("Source PDF does not match the reviewed SHA-256")
    date = manifest["retrieved_on"]
    if not isinstance(date, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", date):
        raise ValueError("Invalid retrieval date")
    if dt.date.fromisoformat(date) > dt.date.today():
        raise ValueError("Retrieval date is in the future")
    goals = manifest["goals"]
    if not isinstance(goals, list) or not 25 <= len(goals) <= 2000:
        raise ValueError("Catalogue must cover all 25 references")
    normalized = []
    seen = set()
    for goal in goals:
        if not isinstance(goal, dict) or set(goal) != {"id", "competence", "text", "k_level", "page", "school_modules", "uek_modules"}:
            raise ValueError("Wrong performance goal fields")
        key, parent = goal["id"], goal["competence"]
        if not isinstance(parent, str) or parent not in COMPETENCES or not isinstance(key, str) or not re.fullmatch(re.escape(parent) + r"\.[1-9]\d{0,2}", key) or key in seen:
            raise ValueError("Invalid, duplicate or mismatched goal ID")
        seen.add(key)
        if not isinstance(goal["text"], str) or not 1 <= len(goal["text"].strip()) <= 10000 or "\x00" in goal["text"]:
            raise ValueError("Goal text missing or invalid")
        if type(goal["k_level"]) is not int or not 1 <= goal["k_level"] <= 6:
            raise ValueError("K-level must be K1–K6 from source")
        if type(goal["page"]) is not int or not 1 <= goal["page"] <= 10000:
            raise ValueError("Source page required")
        copy = dict(goal)
        for field in ("school_modules", "uek_modules"):
            modules = goal[field]
            if not isinstance(modules, list) or len(modules) > 100 or any(not isinstance(m, str) or not re.fullmatch(r"[0-9]{3}", m) for m in modules):
                raise ValueError("Module IDs must be three-digit strings; use [] when absent")
            copy[field] = sorted(set(modules))
        normalized.append(copy)
    if {g["competence"] for g in normalized} != COMPETENCES:
        raise ValueError("Missing competence reference")
    expected = manifest["reviewed_goal_ids"]
    if not isinstance(expected, list) or any(not isinstance(i, str) for i in expected) or len(expected) != len(set(expected)) or set(expected) != seen:
        raise ValueError("Extracted goals do not match reviewed source ID inventory")
    normalized.sort(key=lambda g: (g["competence"][0], int(g["competence"][1:]), int(g["id"].split(".")[1])))
    content = {"version_key": version, "source_url": url, "source_sha256": digest, "goals": normalized}
    content_sha = hashlib.sha256(json.dumps(content, ensure_ascii=True, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    return {**content, "content_sha256": content_sha, "retrieved_on": date}


def installation_sql(catalogue):
    # Only fixed SQL and base64 characters are emitted. Text from the source
    # is always data, even if it contains SQL, backslashes, quotes or newlines.
    payload = base64.b64encode(json.dumps(catalogue, ensure_ascii=True).encode()).decode("ascii")
    return f"""BEGIN;
DO $install$
DECLARE
    doc jsonb := convert_from(decode('{payload}', 'base64'), 'UTF8')::jsonb;
    existing education_catalog.version%ROWTYPE;
BEGIN
    INSERT INTO education_catalog.version(version_key,source_url,source_sha256,content_sha256,retrieved_on,goals)
    VALUES (doc->>'version_key',doc->>'source_url',doc->>'source_sha256',doc->>'content_sha256',
            (doc->>'retrieved_on')::date,doc->'goals')
    ON CONFLICT (version_key) DO NOTHING;
    SELECT * INTO STRICT existing FROM education_catalog.version WHERE version_key=doc->>'version_key';
    IF existing.source_url IS DISTINCT FROM doc->>'source_url'
       OR existing.source_sha256::text IS DISTINCT FROM doc->>'source_sha256'
       OR existing.content_sha256::text IS DISTINCT FROM doc->>'content_sha256'
       OR existing.goals IS DISTINCT FROM doc->'goals' THEN
        RAISE EXCEPTION 'Version already exists with different source or content; choose a new version';
    END IF;
END
$install$;
COMMIT;
"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, help="Original locally approved PDF")
    parser.add_argument("--manifest", required=True, help="Locally reviewed JSON extraction")
    parser.add_argument("--apply", action="store_true", help="Install using psql and standard PG* environment; default validates only")
    args = parser.parse_args()
    try:
        source = read_bounded(args.source, MAX_PDF)
        manifest = json.loads(read_bounded(args.manifest, MAX_JSON), object_pairs_hook=unique_keys)
        catalogue = validate(source, manifest)
        if args.apply:
            # No shell, no credentials in arguments; libpq uses local approved connection settings.
            subprocess.run(["psql", "-X", "--no-password", "-v", "ON_ERROR_STOP=1"],
                           input=installation_sql(catalogue), text=True, check=True)
        print(f"{'Installed' if args.apply else 'Validated'} {catalogue['version_key']}: {len(catalogue['goals'])} goals; SHA-256 {catalogue['source_sha256']}")
    except (ValueError, OSError, subprocess.CalledProcessError) as exc:
        parser.exit(1, f"Import failed: {exc}\n")


if __name__ == "__main__":
    main()
