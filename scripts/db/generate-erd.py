#!/usr/bin/env python3
"""Sinh ERD (Mermaid) và schema.sql từ CSDL thật đã chạy Flyway.

Chạy ở thư mục gốc repo, sau khi backend đã migrate xong:
    set -a; . ./.env; set +a; python3 scripts/db/generate-erd.py

Đọc kết nối từ biến môi trường RMS_MYSQL_* (giống backend), không ghi mật khẩu ra file nào.
Kết quả:
    database/ER-diagram.mmd   sơ đồ Mermaid (GitHub tự vẽ), quan hệ lấy từ khoá ngoại thật
    database/schema.sql       CREATE TABLE hiện tại (mysqldump --no-data) để đọc nhanh
"""
import os
import re
import subprocess
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "database"
DB = os.environ["RMS_MYSQL_DATABASE"]
CONN = [f"-h{os.environ.get('RMS_MYSQL_HOST', '127.0.0.1')}", f"-P{os.environ.get('RMS_MYSQL_PORT', '3306')}",
        f"-u{os.environ['RMS_MYSQL_USER']}"]
ENV = {**os.environ, "MYSQL_PWD": os.environ["RMS_MYSQL_PASSWORD"]}
SKIP = "flyway_schema_history"


def query(sql):
    out = subprocess.run(["mysql", *CONN, DB, "-N", "-B", "-e", sql], env=ENV, check=True,
                         capture_output=True, text=True).stdout
    return [line.split("\t") for line in out.splitlines() if line]


columns = query(f"""
    SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_KEY
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> '{SKIP}'
    ORDER BY TABLE_NAME, ORDINAL_POSITION""")
fks = query("""
    SELECT k.TABLE_NAME, k.COLUMN_NAME, k.REFERENCED_TABLE_NAME, r.DELETE_RULE
    FROM information_schema.KEY_COLUMN_USAGE k
    JOIN information_schema.REFERENTIAL_CONSTRAINTS r
      ON r.CONSTRAINT_NAME = k.CONSTRAINT_NAME AND r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
    WHERE k.TABLE_SCHEMA = DATABASE() AND k.REFERENCED_TABLE_NAME IS NOT NULL
    ORDER BY k.TABLE_NAME, k.COLUMN_NAME""")
# Cột có UNIQUE riêng (một cột) → quan hệ khoá ngoại qua cột đó là 1-1.
unique_single = {(t, c) for t, _, c, non_unique in query(f"""
    SELECT TABLE_NAME, INDEX_NAME, GROUP_CONCAT(COLUMN_NAME), MAX(NON_UNIQUE)
    FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME <> '{SKIP}'
    GROUP BY TABLE_NAME, INDEX_NAME""") if non_unique == "0" and "," not in c}

fk_cols = {(t, c) for t, c, _, _ in fks}
by_table = defaultdict(list)
for table, column, ctype, nullable, key in columns:
    by_table[table].append((column, ctype, nullable, key))

lines = ["erDiagram"]
for table, cname, parent, rule in fks:
    nullable = next(n for c, _, n, _ in by_table[table] if c == cname) == "YES"
    parent_side = "|o" if nullable else "||"
    child_side = "o|" if (table, cname) in unique_single else "o{"
    label = f"{cname} ({rule.lower().replace(' ', '_')})" if rule != "RESTRICT" and rule != "NO ACTION" else cname
    lines.append(f'    {parent} {parent_side}--{child_side} {table} : "{label}"')

for table in sorted(by_table):
    lines.append(f"    {table} {{")
    for column, ctype, nullable, key in by_table[table]:
        base = ctype.split("(")[0].replace(" unsigned", "")
        marks = []
        if key == "PRI":
            marks.append("PK")
        if (table, column) in fk_cols:
            marks.append("FK")
        if key == "UNI" or (table, column) in unique_single and key != "PRI":
            marks.append("UK")
        note = ' "nullable"' if nullable == "YES" else ""
        lines.append(f"        {base} {column}{' ' + ','.join(marks) if marks else ''}{note}")
    lines.append("    }")

OUT.mkdir(exist_ok=True)
(OUT / "ER-diagram.mmd").write_text("\n".join(lines) + "\n", encoding="utf-8")

dump = subprocess.run(["mysqldump", *CONN, "--no-data", "--skip-comments", "--skip-add-drop-table",
                       "--no-tablespaces", "--ignore-table", f"{DB}.{SKIP}", DB],
                      env=ENV, check=True, capture_output=True, text=True).stdout
header = ("-- Schema RMS sau khi chạy Flyway V1..V19 (sinh bởi scripts/db/generate-erd.py, chỉ để đọc).\n"
          "-- Nguồn gốc thật là backend/src/main/resources/db/migration — sửa schema bằng migration mới.\n\n")
body = "\n".join(re.sub(r" AUTO_INCREMENT=\d+", "", l) for l in dump.splitlines()
                 if not l.startswith("/*!") and not l.startswith("SET "))
(OUT / "schema.sql").write_text(header + body.strip() + "\n", encoding="utf-8")
print(f"{len(by_table)} tables, {len(columns)} columns, {len(fks)} foreign keys")
