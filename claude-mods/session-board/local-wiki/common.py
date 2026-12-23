"""Shared helpers for the wiki scripts. Standard library only."""
import os
import re
import subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KST = timezone(timedelta(hours=9))
FM_RE = re.compile(r"\A---\n(.*?)\n---\n", re.S)


def now():
    return datetime.now(KST)


def git(*args, check=True):
    # Hermes sets these in its .env so its commits carry its own name (one node has no global git identity).
    who = [x for k in ("name", "email") if (v := os.environ.get(f"WIKI_GIT_{k.upper()}")) for x in ("-c", f"user.{k}={v}")]
    r = subprocess.run(["git", *who, "-c", "core.quotepath=false", "-C", str(ROOT), *args], capture_output=True, text=True)
    if check and r.returncode:
        raise SystemExit(f"git {' '.join(args)}: {r.stderr.strip() or r.stdout.strip()}")
    return r


def _scalar(v):
    v = v.strip()
    if len(v) > 1 and v[0] == v[-1] and v[0] in "\"'":
        return v[1:-1]
    return v


def frontmatter(text):
    """Parse the small YAML subset the wiki uses: scalars, [a, b] and dash lists. None if absent."""
    m = FM_RE.match(text)
    if not m:
        return None
    out, key = {}, None
    for line in m.group(1).split("\n"):
        item = re.match(r"\s*-\s+(.*)$", line)
        if item and key:
            if not isinstance(out[key], list):
                out[key] = []
            out[key].append(_scalar(item.group(1)))
            continue
        kv = re.match(r"([^\s:#][^:]*):(?:\s+(.*))?$", line)
        if kv:
            key, v = kv.group(1).strip(), (kv.group(2) or "").strip()
            if v.startswith("[") and v.endswith("]"):
                out[key] = [_scalar(x) for x in v[1:-1].split(",") if x.strip()]
            else:
                out[key] = _scalar(v)
    return out


def body(text):
    m = FM_RE.match(text)
    return text[m.end():] if m else text
