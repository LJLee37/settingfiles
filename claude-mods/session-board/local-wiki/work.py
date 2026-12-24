#!/usr/bin/env python3
"""Task files under work/: list, claim, checkpoint and hand over. See SCHEMA.md."""
import argparse
import fcntl
import json
import os
import random
import re
import subprocess
import sys
import time
from datetime import datetime, timedelta
from pathlib import Path

from common import FM_RE, KST, ROOT, frontmatter, git, now

WORK = ROOT / "work"
LIST = WORK / "목록.md"
OPEN = ("진행중", "기다림", "남음")
STATES = (*OPEN, "완료", "그만둠")
STALE = timedelta(days=1)
# A machine that must not hold the wiki keeps the same task files in a plain folder: same script, no git.
LOCAL = not (ROOT / ".git").exists()


def tasks():
    out = []
    for p in sorted(WORK.glob("*.md")):
        if p != LIST:
            t = p.read_text(encoding="utf-8")
            out.append((p, frontmatter(t) or {}, t))
    return out


def progress(text):
    boxes = re.findall(r"^- \[([ x])\] ", section(text, "단계"), re.M)
    return f"{boxes.count('x')}/{len(boxes)}" if boxes else "-"


def section(text, name):
    m = re.search(rf"^## {name}\n(.*?)(?=^## |\Z)", text, re.M | re.S)
    return m.group(1) if m else ""


def put_section(text, name, content):
    new = f"## {name}\n\n{content.strip()}\n\n"
    pat = rf"^## {name}\n.*?(?=^## |\Z)"
    if not re.search(pat, text, re.M | re.S):
        return text.rstrip("\n") + "\n\n" + new.rstrip("\n") + "\n"
    return re.sub(pat, lambda _: new, text, count=1, flags=re.M | re.S).rstrip("\n") + "\n"


def put_field(text, key, value):
    m = FM_RE.match(text)
    lines = [ln for ln in m.group(1).split("\n") if not ln.startswith(key + ":")]
    lines.append(f"{key}: {value}")
    return "---\n" + "\n".join(lines) + "\n---\n" + text[m.end():]


def field_line(text, label, value):
    """Replace '- label: ...' in the handover section, or add it."""
    sec = section(text, "이어받기").strip("\n")
    line = f"- {label}: {value}"
    pat = rf"^- {label}:.*$"
    sec = re.sub(pat, lambda _: line, sec, flags=re.M) if re.search(pat, sec, re.M) else (sec + "\n" + line)
    return put_section(text, "이어받기", sec)


def find(name):
    name = name.lower()  # `new` makes lower-case file names
    hits = [t for t in tasks() if name in t[0].stem]
    exact = [t for t in hits if t[0].stem == name]
    hits = exact or hits
    if len(hits) != 1:
        raise SystemExit("작업을 하나로 고르지 못했습니다: " + (", ".join(t[0].stem for t in hits) or "없음"))
    return hits[0]


BOX_RE = re.compile(r"^- \[([ x])\] (.*?)(?: \(맡음: (.+?), (\d{4}-\d\d-\d\d \d\d:\d\d)\))?(?: \(기다림: ([^()]+)\))?$", re.M)


def boxes_of(text):
    """Steps as dicts: done, text, who, since, raw line."""
    return [{"done": m[1] == "x", "text": m[2], "who": m[3], "since": m[4], "on": m[5], "raw": m[0]} for m in BOX_RE.finditer(section(text, "단계"))]


def set_box(text, box, done=False, who=None, since=None, on=None):
    line = f"- [{'x' if done else ' '}] {box['text']}" + (f" (맡음: {who}, {since})" if who else "") + (f" (기다림: {on})" if on else "")
    return put_section(text, "단계", section(text, "단계").replace(box["raw"], line, 1))


def link_session(text, actor, drop=()):
    """Keep which session works here in `sessions` as actor#id, so a board or a restart finds its task from the wiki alone."""
    old = (frontmatter(text) or {}).get("sessions") or []
    old = old if isinstance(old, list) else [old]
    still = members(frontmatter(text) or {}, text)  # someone who lost one step may still hold another
    gone = {actor, *(d for d in drop if d not in still)}
    keep = [x for x in old if x.rsplit("#", 1)[0] not in gone]
    sid = os.environ.get("CLAUDE_CODE_SESSION_ID", "")
    if actor and re.fullmatch(r"[A-Za-z0-9_-]+", sid):
        keep.append(f"{actor}#{sid}")
    return put_field(text, "sessions", f"[{', '.join(keep)}]")


def members(fm, text):
    return [fm.get("owner", "없음"), *sorted({b["who"] for b in boxes_of(text) if b["who"] and not b["done"]} - {fm.get("owner")})]


def is_stale(fm):
    try:
        return now() - datetime.strptime(fm["updated"], "%Y-%m-%d %H:%M").replace(tzinfo=KST) > STALE
    except (KeyError, ValueError):
        return True


def render():
    rows = {s: [] for s in STATES}
    for p, fm, text in tasks():
        rows.setdefault(fm.get("status", "남음"), []).append((fm.get("priority", "보통"), p, fm, text))
    order = {"높음": 0, "보통": 1, "낮음": 2}
    out = ["# 작업 목록", "", "`scripts/work.py` 가 작업 파일에서 만듭니다. 손으로 고치지 않습니다.", ""]
    for s in STATES:
        items = sorted(rows[s], key=lambda r: (order.get(r[0], 1), r[1].stem))
        if s in ("완료", "그만둠"):
            items = sorted(items, key=lambda r: r[2].get("updated", ""), reverse=True)[:20]
        if not items:
            continue
        out += [f"## {s} ({len(rows[s])})", "", "| 작업 | 담당 | 진행도 | 기다리는 곳 | 필요한 것 | 갱신 |", "|---|---|---|---|---|---|"]
        for _, p, fm, text in items:
            needs = fm.get("needs") or []
            cells = [f"[[{p.stem}\\|{fm.get('title', p.stem)}]]", ", ".join(members(fm, text)), progress(text),
                     fm.get("waiting_on") or "", ", ".join(needs) if isinstance(needs, list) else needs, fm.get("updated", "")]
            out.append("| " + " | ".join(re.sub(r"(?<!\\)\|", "/", c) for c in cells) + " |")
        out.append("")
    return "\n".join(out).rstrip("\n") + "\n"


lock = None


def hold_lock(seconds):
    """One process at a time per clone (worktrees included): overlapping pulls corrupt each other's FETCH_HEAD. Held until the process ends."""
    global lock
    if lock:  # a retry after a lost push race; opening it again would wait for ourselves
        return True
    where = WORK / ".lock" if LOCAL else Path(git("rev-parse", "--path-format=absolute", "--git-common-dir").stdout.strip()) / "work.lock"
    f = open(where, "w")
    end = time.monotonic() + seconds
    while True:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
            lock = f
            return True
        except BlockingIOError:
            if time.monotonic() >= end:
                return False
            time.sleep(0.1)


def remote_tasks(fetch):
    """The task files on the last fetched remote as (stem, text), without touching the working tree, and whether the fetch worked."""
    ok = True
    if fetch and hold_lock(0):  # busy means another session is fetching right now, so what it brings will do
        env = {**os.environ, "GIT_TERMINAL_PROMPT": "0", "GIT_ASKPASS": "true", "SSH_ASKPASS_REQUIRE": "never", "GIT_SSH_COMMAND": "ssh -o BatchMode=yes"}
        try:
            ok = subprocess.run(["git", "-C", str(ROOT), "fetch", "-q", "--no-write-fetch-head", "origin", "master"], capture_output=True, env=env, timeout=20).returncode == 0
        except subprocess.TimeoutExpired:
            ok = False
    ref = "origin/master" if git("rev-parse", "-q", "--verify", "origin/master", check=False).returncode == 0 else "HEAD"
    names = [f for f in git("ls-tree", "-z", "--name-only", ref, "work/").stdout.split("\0") if f.endswith(".md") and f != "work/목록.md"]
    return [(f[5:-3], git("show", f"{ref}:{f}").stdout) for f in names], ok


def board(session, fetch):
    """What the session board shows, as JSON with the task file's own parts."""
    files, ok = ([(p.stem, text) for p, _, text in tasks()], True) if LOCAL else remote_tasks(fetch)
    out = []
    for stem, text in files:
        fm = frontmatter(text) or {}
        ids = fm.get("sessions") or []
        ids = [x.rsplit("#", 1) for x in (ids if isinstance(ids, list) else [ids]) if "#" in x]
        if fm.get("status") not in OPEN and not ids:
            continue
        hand = dict(re.findall(r"^- ([^:\n]+): (.*)$", section(text, "이어받기"), re.M))
        out.append({"name": stem, "title": fm.get("title", stem), "status": fm.get("status", "남음"), "owner": fm.get("owner", "없음"),
                    "waitingOn": fm.get("waiting_on") or "", "updated": fm.get("updated", ""), "sessions": [i for _, i in ids],
                    "actor": next((a for a, i in ids if i == session), ""), "goal": section(text, "목표").strip(), "doneWhen": section(text, "완료 기준").strip(),
                    "steps": [{"done": b["done"], "text": b["text"], "who": b["who"] or "", "on": b["on"] or ""} for b in boxes_of(text)],
                    "handover": [{"label": k, "text": v} for k, v in hand.items()],
                    "evidence": re.findall(r"^- (.*)$", section(text, "근거"), re.M)})
    print(json.dumps({"version": 1, "isLocal": LOCAL, "isFetched": ok, "tasks": out}, ensure_ascii=False))


class Raced(Exception):
    """Another session changed the same task first; the command can simply run again on the new text."""


RETRY = [0]


def pull(mine=None):
    """Rebase onto the remote. If my just-made commit of `mine` loses a race, undo it and keep my text aside."""
    r = git("pull", "--rebase", "-q", check=False)
    if r.returncode == 0:
        return
    git("rebase", "--abort", check=False)
    if mine is None:
        raise SystemExit("받기 실패. 저장소 상태를 먼저 확인하세요:\n" + r.stderr.strip()[:400])
    kept = ROOT / git("rev-parse", "--git-path", f"work-lost-{now():%Y%m%d-%H%M%S}.md").stdout.strip()
    kept.write_text(mine.read_text(encoding="utf-8"), encoding="utf-8")
    git("reset", "-q", "--keep", "HEAD~1")
    git("pull", "--rebase", "-q")
    if RETRY[0]:
        kept.unlink()
        raise Raced
    owner = (frontmatter(mine.read_text(encoding="utf-8")) or {}).get("owner", "없음") if mine.exists() else "없음"
    raise SystemExit(f"다른 주체가 먼저 고쳤습니다(지금 담당 {owner}). 내 변경은 넣지 않고 {kept} 에 남겼습니다. 새 내용을 읽고 다시 하세요.")


def publish(path, message):
    """Commit one task file plus the generated list, and push. The list is rebuilt after each pull."""
    git("add", "--", str(path))
    git("commit", "-q", "-m", message, "--", str(path))
    for _ in range(3):
        pull(path)
        LIST.write_text(render(), encoding="utf-8")
        git("add", "--", str(LIST))
        git("commit", "-q", "--amend", "--no-edit")
        if git("push", "-q", check=False).returncode == 0:
            return
        # Someone pushed first: take the list out of my commit so that only task files can conflict.
        if git("cat-file", "-e", "HEAD~1:work/목록.md", check=False).returncode == 0:
            git("checkout", "-q", "HEAD~1", "--", "work/목록.md")
        else:
            git("rm", "-q", "-f", "--", "work/목록.md")
        git("commit", "-q", "--amend", "--no-edit")
    raise SystemExit("push 가 세 번 거절됐습니다. 커밋은 로컬에 남아 있습니다.")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("list")
    sub.add_parser("render")
    b = sub.add_parser("board", help="세션 보드가 읽는 JSON")
    b.add_argument("--session", default="")
    b.add_argument("--fetch", action="store_true")
    sub.add_parser("show").add_argument("name")
    for c in ("new", "take", "claim", "add", "step", "note", "wait", "done", "drop", "release"):
        s = sub.add_parser(c)
        s.add_argument("name")
        if c in ("claim", "step"):
            s.add_argument("number", type=int)
        if c == "wait":
            s.add_argument("number", type=int, nargs="?", help="이 단계만 기다림. 없으면 작업 전체")
        if c in ("note", "add"):
            s.add_argument("text")
        s.add_argument("--as", dest="actor", required=True)
        s.add_argument("--local", action="store_true", help="파일만 고치고 커밋하지 않음")
        s.add_argument("--now", dest="state_now", help="이어받기: 지금 상태")
        s.add_argument("--next", help="이어받기: 다음 한 걸음")
        s.add_argument("--where", help="이어받기: 작업 위치")
        s.add_argument("--care", help="이어받기: 조심할 것")
        s.add_argument("--takeover", metavar="까닭", help="take, claim: 다른 담당에게서 가져오는 까닭")
        s.add_argument("--on", help="wait: 기다리는 곳")
        s.add_argument("--evidence", help="done: 근거")
        s.add_argument("--goal", default="")
        s.add_argument("--done-when", default="")
        s.add_argument("--step", action="append", default=[], dest="steps")
        s.add_argument("--needs", action="append", default=[])
        s.add_argument("--priority", choices=("높음", "보통", "낮음"), default="보통")
    a = ap.parse_args()
    if re.search(r"[,#()\[\]\n]", getattr(a, "actor", "")):
        raise SystemExit("--as 이름에는 쉼표, #, 괄호를 쓰지 않습니다.")
    if re.search(r"[()\n]", getattr(a, "on", None) or ""):
        raise SystemExit("--on 에는 괄호를 쓰지 않습니다.")
    # Several sessions share one task, so a lost race is normal: re-read the file and apply the same command again.
    # The ownership checks run on the new text, so a step that someone else just took is still refused.
    for RETRY[0] in (4, 3, 2, 1, 0):
        try:
            return run(a)
        except Raced:
            time.sleep(random.uniform(0.2, 1.5))


def run(a):
    if a.cmd == "list":
        for p, fm, text in tasks():
            if fm.get("status") in OPEN:
                old = " (오래 갱신 없음)" if fm.get("status") == "진행중" and is_stale(fm) else ""
                print(f"{fm['status']}\t{progress(text)}\t{fm.get('owner', '없음')}\t{p.stem}{old}")
        return
    if a.cmd == "board":
        return board(a.session, a.fetch)
    if a.cmd == "render":
        LIST.write_text(render(), encoding="utf-8")
        return
    if a.cmd == "show":
        print(find(a.name)[2])
        return

    if LOCAL:
        a.local = True
        WORK.mkdir(exist_ok=True)
    if not hold_lock(90):
        raise SystemExit("같은 clone 에서 다른 세션이 90초 넘게 쓰고 있습니다. 적지 못했으니 잠시 뒤 같은 명령을 다시 주세요.")
    if not a.local:
        dirty = git("status", "--porcelain", "--untracked-files=no").stdout.strip()
        if dirty:
            raise SystemExit("커밋하지 않은 변경이 있습니다. 다른 주체의 것이면 건드리지 말고 알리세요:\n" + dirty)
        pull()
    stamp = now().strftime("%Y-%m-%d %H:%M")
    WORK.mkdir(exist_ok=True)

    if a.cmd == "new":
        slug = re.sub(r"-+", "-", re.sub(r"[^a-z0-9가-힣]+", "-", a.name.lower())).strip("-")
        path = WORK / f"{stamp[:10]}-{slug}.md"
        if path.exists():
            raise SystemExit(f"이미 있습니다: {path.name}")
        steps = "\n".join(f"- [ ] {s}" for s in a.steps) or "- [ ] 단계 나누기"
        text = (f"---\ntitle: {a.name}\nstatus: 남음\nowner: 없음\npriority: {a.priority}\nneeds: [{', '.join(a.needs)}]\n"
                f"waiting_on:\ncreated: {stamp[:10]}\nupdated: {stamp}\n---\n\n# {a.name}\n\n## 목표\n\n{a.goal or '확인 필요'}\n\n"
                f"## 완료 기준\n\n{a.done_when or '확인 필요'}\n\n## 단계\n\n{steps}\n\n## 이어받기\n\n- 지금 상태: 시작 전\n"
                f"- 다음 한 걸음: {a.steps[0] if a.steps else '단계 나누기'}\n- 작업 위치: 없음\n- 조심할 것: 없음\n\n## 근거\n\n## 기록\n")
        act = "만듦"
    else:
        path, fm, text = find(a.name)
        owner = fm.get("owner", "없음")
        mine = owner == a.actor
        if a.cmd == "take":
            if not mine and owner != "없음" and fm.get("status") in ("진행중", "기다림"):
                if not a.takeover:
                    raise SystemExit(f"{owner} 이(가) 맡고 있습니다(갱신 {fm.get('updated')}). 가져오려면 --takeover 와 까닭을 주세요.")
                act = f"{owner} 에게서 이어받음: {a.takeover}"
            else:
                act = "맡음"
            text = put_field(put_field(put_field(text, "owner", a.actor), "status", "진행중"), "waiting_on", "")
            text = link_session(text, a.actor, drop=() if mine else (owner,))
        elif a.cmd in ("claim", "step") or (a.cmd == "wait" and a.number):
            bs = boxes_of(text)
            if not 1 <= a.number <= len(bs):
                raise SystemExit(f"단계는 1부터 {len(bs)}까지입니다.")
            b = bs[a.number - 1]
            if b["done"]:
                raise SystemExit(f"이미 끝난 단계입니다: {b['text']}")
            if a.cmd == "wait" and not a.on:
                raise SystemExit("--on 으로 기다리는 곳을 적으세요.")
            holder = b["who"] or (owner if a.cmd != "claim" else None)
            if holder and holder != a.actor and not (a.cmd == "claim" and a.takeover):
                raise SystemExit(f"단계 {a.number} 은(는) {holder} 이(가) 맡고 있습니다. " + ("가져오려면 --takeover 와 까닭을 주세요." if a.cmd == "claim" else "먼저 claim 하세요."))
            if a.cmd == "claim":
                text = set_box(text, b, who=a.actor, since=stamp)
                if owner == "없음":
                    text = put_field(text, "owner", a.actor)
                if fm.get("status") == "남음":
                    text = put_field(text, "status", "진행중")
                text = link_session(text, a.actor, drop=(b["who"],) if b["who"] else ())
                act = f"단계 {a.number} 맡음" + (f"({b['who']} 에게서, {a.takeover})" if b["who"] and b["who"] != a.actor else "") + f": {b['text']}"
            elif a.cmd == "wait":
                text = set_box(text, b, who=b["who"], since=b["since"], on=a.on)
                act = f"단계 {a.number} 기다림({a.on}): {b['text']}"
            else:
                text = set_box(text, b, done=True)
                act = f"단계 {a.number} 끝: {b['text']}"
        elif a.cmd == "add":
            text = put_section(text, "단계", section(text, "단계").strip() + f"\n- [ ] {a.text}")
            act = f"단계 더함: {a.text}"
        else:
            if not mine and a.cmd != "note":
                raise SystemExit(f"담당이 {owner} 입니다. 먼저 take 하세요(다른 주체가 이어받았을 수 있습니다).")
            if a.cmd == "note":
                act = a.text
            elif a.cmd == "wait":
                if not a.on:
                    raise SystemExit("--on 으로 기다리는 곳을 적으세요.")
                text, act = put_field(put_field(text, "status", "기다림"), "waiting_on", a.on), f"기다림: {a.on}"
            elif a.cmd == "done" and (held := [b for b in boxes_of(text) if b["who"] and not b["done"] and b["who"] != a.actor]):
                raise SystemExit("다른 세션이 하고 있는 단계가 있습니다: " + ", ".join(f"{b['text']}({b['who']})" for b in held))
            elif a.cmd == "release":
                text, act = put_field(put_field(text, "status", "남음"), "owner", "없음"), "내려놓음"
                os.environ.pop("CLAUDE_CODE_SESSION_ID", None)
                text = link_session(text, a.actor)
            else:
                if a.cmd == "done" and not a.evidence:
                    raise SystemExit("--evidence 로 근거를 적으세요.")
                state = "완료" if a.cmd == "done" else "그만둠"
                text, act = put_field(put_field(text, "status", state), "waiting_on", ""), state
        if a.evidence:
            text = put_section(text, "근거", section(text, "근거").strip() + f"\n- {a.evidence}")
        text = put_field(text, "updated", stamp)
    boxes = boxes_of(text)
    left = [b["text"] for b in boxes if not b["done"] and not b["who"]] or [f"{b['text']}({b['who']} 이 하는 중)" for b in boxes if not b["done"]]
    if a.cmd == "step":
        a.next = a.next or (left[0] if left else "완료 기준 확인")
        a.state_now = a.state_now or f"단계 {len(boxes) - len(left)}/{len(boxes)} 끝, 마지막: {boxes[a.number - 1]['text']}"
    elif a.cmd in ("done", "drop"):
        a.next, a.state_now = a.next or "없음", a.state_now or act
    for label, v in (("지금 상태", a.state_now), ("다음 한 걸음", a.next), ("작업 위치", a.where), ("조심할 것", a.care)):
        if v:
            text = field_line(text, label, v)
    text = put_section(text, "기록", section(text, "기록").strip() + f"\n- {stamp} {a.actor}: {act}")
    path.write_text(text, encoding="utf-8")
    if a.local:
        LIST.write_text(render(), encoding="utf-8")
    else:
        publish(path, f"work: {path.stem} {act.splitlines()[0][:60]}")
    print(path.relative_to(ROOT), "|", act)


if __name__ == "__main__":
    sys.exit(main())
