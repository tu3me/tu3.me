"""Обновляет commits.js и tokens.js из истории git и транскриптов.

Запускается из update_journal.bat двойным кликом или вручную:
    python update_journal.py

commits.js — `window.COMMITS = [...]`, все коммиты ветки, новые сверху.
tokens.js  — `window.TOKENS = {...}`, по дню: входные и выходные токены.

days.js (саммари дней) этот скрипт не трогает: его пишет человек. Дня без
строки в days.js в журнале показывается «???».
"""

import json
import os
import re
import subprocess
import sys
from collections import defaultdict
from datetime import datetime

JOURNAL_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_DIR = os.path.dirname(JOURNAL_DIR)

GIT_FORMAT = "%x1e%H%x1f%h%x1f%aI%x1f%an%x1f%s%x1f%b%x1f%P"
STAT_RE = re.compile(r"(\d+) files? changed(?:, (\d+) insertions?\(\+\))?(?:, (\d+) deletions?\(-\))?")


def read_commits():
    raw = subprocess.run(
        ["git", "-C", REPO_DIR, "log", f"--format={GIT_FORMAT}", "--shortstat"],
        capture_output=True, text=True, encoding="utf-8", check=True,
    ).stdout

    commits = []
    for chunk in raw.split("\x1e"):
        if not chunk.strip():
            continue
        head, _, tail = chunk.partition("\n")
        parts = head.split("\x1f")
        parts += [""] * (7 - len(parts))
        full, short, date, author, subject, body, parents = parts[:7]
        files = ins = dels = 0
        m = STAT_RE.search(tail)
        if m:
            files = int(m.group(1))
            ins = int(m.group(2) or 0)
            dels = int(m.group(3) or 0)
        commits.append({
            "hash": full,
            "short": short,
            "date": date,
            "author": author,
            "subject": subject,
            "body": body.strip(),
            "parents": parents.split(),
            "files": files,
            "insertions": ins,
            "deletions": dels,
        })
    return commits


def write_commits(commits):
    with open(os.path.join(JOURNAL_DIR, "commits.js"), "w", encoding="utf-8") as f:
        f.write("window.COMMITS = " + json.dumps(commits, ensure_ascii=False, indent=1) + ";\n")


def transcripts_dir():
    # Claude Code keeps one folder per working directory: the path with every
    # character other than a letter or digit turned into "-".
    encoded = re.sub(r"[^A-Za-z0-9]", "-", REPO_DIR)
    return os.path.join(os.path.expanduser("~"), ".claude", "projects", encoded)


def read_tokens():
    # Per local day: "input" is every input token (fresh, cache writes and cache
    # reads), "output" is the output tokens. Each assistant message is written to
    # the transcript once per content block, so it is counted by its message id.
    folder = transcripts_dir()
    days = {}
    if not os.path.isdir(folder):
        return days
    seen = set()
    for root, _, names in os.walk(folder):
        for name in names:
            if not name.endswith(".jsonl"):
                continue
            with open(os.path.join(root, name), encoding="utf-8", errors="ignore") as f:
                for line in f:
                    if '"usage"' not in line:
                        continue
                    try:
                        rec = json.loads(line)
                    except ValueError:
                        continue
                    msg = rec.get("message") or {}
                    usage = msg.get("usage")
                    stamp = rec.get("timestamp")
                    mid = msg.get("id")
                    if not usage or not stamp or not mid or mid in seen:
                        continue
                    seen.add(mid)
                    day = datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone().strftime("%Y-%m-%d")
                    d = days.setdefault(day, {"input": 0, "output": 0})
                    d["input"] += (usage.get("input_tokens", 0)
                                   + usage.get("cache_creation_input_tokens", 0)
                                   + usage.get("cache_read_input_tokens", 0))
                    d["output"] += usage.get("output_tokens", 0)
    return days


def write_tokens(days):
    with open(os.path.join(JOURNAL_DIR, "tokens.js"), "w", encoding="utf-8") as f:
        f.write("window.TOKENS = " + json.dumps(days, ensure_ascii=False, indent=1, sort_keys=True) + ";\n")


def main():
    commits = read_commits()

    by_day = defaultdict(list)
    for c in commits:
        by_day[c["date"][:10]].append(c)

    write_commits(commits)
    write_tokens(read_tokens())

    print(f"Коммитов: {len(commits)}, дней: {len(by_day)}.")
    print(f"Записано: {os.path.join(JOURNAL_DIR, 'commits.js')}")
    print(f"          {os.path.join(JOURNAL_DIR, 'tokens.js')}")


if __name__ == "__main__":
    # the console may be cp1252 when output goes to a pipe; the messages are Russian
    sys.stdout.reconfigure(encoding="utf-8")
    try:
        main()
    except subprocess.CalledProcessError as err:
        print("git завершился с ошибкой:", err.stderr or err)
        sys.exit(1)
    except FileNotFoundError as err:
        print("Не найден git или папка:", err)
        sys.exit(1)
