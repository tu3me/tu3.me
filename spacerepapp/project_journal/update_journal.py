"""Обновляет commits.js и days.js из истории git.

Запускается из update_journal.bat двойным кликом или вручную:
    python update_journal.py

commits.js — `window.COMMITS = [...]`, все коммиты ветки, новые сверху.
days.js    — `window.DAYS = \\`...\\``, по строке на день: `yyyy-mm-dd саммари`.
Саммари, которые уже есть в days.js, не перезаписываются: строку можно
переписать вручную, и она сохранится. Для новых дней саммари пишется
автоматически по префиксам тем коммитов (то, что до двоеточия).
"""

import json
import os
import re
import subprocess
import sys
from collections import Counter, defaultdict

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


def topic(subject):
    # "Змейка: ..." -> "Змейка"; a subject without a prefix keeps its first two words
    head = subject.split(":", 1)[0] if ":" in subject[:40] else " ".join(subject.split()[:2])
    return head.strip()[:24] or "прочее"


def auto_summary(items):
    topics = Counter(topic(c["subject"]) for c in items)
    text = ", ".join(f"{t} ×{n}" for t, n in topics.most_common(3))
    if len(topics) > 3:
        text += f" и ещё {len(topics) - 3}"
    return text


def read_summaries():
    path = os.path.join(JOURNAL_DIR, "days.js")
    if not os.path.exists(path):
        return {}
    with open(path, encoding="utf-8") as f:
        m = re.search(r"window\.DAYS\s*=\s*`(.*)`;", f.read(), re.S)
    if not m:
        return {}
    # undo the escapes written by write_days: backslash, backtick, dollar
    text = re.sub(r"\\(.)", r"\1", m.group(1))
    summary = {}
    for line in text.splitlines():
        m = re.match(r"^(\d{4}-\d{2}-\d{2})\s+(.*)$", line.strip())
        if m:
            summary[m.group(1)] = m.group(2).strip()
    return summary


def write_commits(commits):
    with open(os.path.join(JOURNAL_DIR, "commits.js"), "w", encoding="utf-8") as f:
        f.write("window.COMMITS = " + json.dumps(commits, ensure_ascii=False, indent=1) + ";\n")


def write_days(summary):
    body = "".join(f"{d} {summary[d]}\n" for d in sorted(summary, reverse=True))
    escaped = body.replace("\\", "\\\\").replace("`", "\\`").replace("$", "\\$")
    with open(os.path.join(JOURNAL_DIR, "days.js"), "w", encoding="utf-8") as f:
        f.write("window.DAYS = `" + escaped + "`;\n")


def main():
    commits = read_commits()

    by_day = defaultdict(list)
    for c in commits:
        by_day[c["date"][:10]].append(c)

    summary = read_summaries()
    added = [d for d in by_day if d not in summary]
    for d in added:
        summary[d] = auto_summary(by_day[d])

    write_commits(commits)
    write_days(summary)

    print(f"Коммитов: {len(commits)}, дней: {len(by_day)}, новых дней: {len(added)}.")
    print(f"Записано: {os.path.join(JOURNAL_DIR, 'commits.js')}")
    print(f"          {os.path.join(JOURNAL_DIR, 'days.js')}")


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
