"""Разовый импорт снимков проекта до git в archive.js.

Снимки сделаны до того, как появился git, и больше не меняются, поэтому архив читается один раз:
archive.js уже лежит в репозитории. update_journal.py (он идёт при каждом деплое) этот файл не трогает.
Запускать только если в папку ARCHIVE добавили новые снимки и их нужно дописать:
    python import_archive.py

Папка ARCHIVE лежит рядом с репозиторием. Каждая папка, которая начинается с «antigravity» или
«SpacedRepApp VScode» и содержит gemini-code-*.html, — это серия снимков. Дата — время изменения
файла (или дата, написанная в имени файла). Остаток имени папки — пояснение, что правилось.
Содержимое снимков не читается, только размер и дата.
"""

import json
import os
import re
import sys
from datetime import datetime

JOURNAL_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_DIR = os.path.dirname(JOURNAL_DIR)
ARCHIVE_DIR = os.path.join(os.path.dirname(REPO_DIR), "ARCHIVE")

ARCHIVE_FOLDER_RE = re.compile(
    r"^(?P<source>antigravity|SpacedRepApp VScode)(?P<copy> - Copy)?\s*(?:\(\d+\)|\d+)?\s*-?\s*(?P<note>.*)$")
ARCHIVE_FILE_RE = re.compile(r"^gemini-code-.*\.html$")
DATE_IN_NAME_RE = re.compile(r"(\d{4})[-._](\d{2})[-._](\d{2})")


def read_archive():
    entries = []
    if not os.path.isdir(ARCHIVE_DIR):
        return entries
    for folder in os.listdir(ARCHIVE_DIR):
        m = ARCHIVE_FOLDER_RE.match(folder)
        path = os.path.join(ARCHIVE_DIR, folder)
        if not m or not os.path.isdir(path):
            continue
        source = "antigravity" if m.group("source") == "antigravity" else "VScode"
        note = m.group("note").strip()
        if not note and m.group("copy"):
            note = "копия"
        for name in os.listdir(path):
            if not ARCHIVE_FILE_RE.match(name):
                continue
            full = os.path.join(path, name)
            when = datetime.fromtimestamp(os.path.getmtime(full)).astimezone()
            by_name = DATE_IN_NAME_RE.search(name)
            if by_name:
                try:
                    when = when.replace(year=int(by_name.group(1)), month=int(by_name.group(2)),
                                        day=int(by_name.group(3)))
                except ValueError:
                    pass
            entries.append({
                "date": when.isoformat(timespec="minutes"),
                "source": source,
                "folder": folder,
                "note": note,
                "size": os.path.getsize(full),
            })
    entries.sort(key=lambda e: e["date"])
    return entries


def main():
    entries = read_archive()
    with open(os.path.join(JOURNAL_DIR, "archive.js"), "w", encoding="utf-8") as f:
        f.write("window.ARCHIVE = " + json.dumps(entries, ensure_ascii=False, indent=1) + ";\n")
    print(f"Снимков: {len(entries)}. Записано: {os.path.join(JOURNAL_DIR, 'archive.js')}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
