import os
import re
import sys

import psycopg2
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

HOST = os.environ.get("PGHOST", "/tmp")
PORT = int(os.environ.get("PGPORT", "54329"))
USER = os.environ.get("PGUSER", "pgtest")
MIGRATION = str(ROOT / "migrations" / "0001_init.sql")
# các migration sau 0001 chạy nguyên văn, theo thứ tự tên file
SAU = sorted(p for p in (ROOT / "migrations").glob("*.sql") if p.name != "0001_init.sql")
SEED = str(ROOT / "seed.sql")
STUB = str(Path(__file__).resolve().parent / "stub.sql")


def connect(db):
    c = psycopg2.connect(host=HOST, port=PORT, user=USER, dbname=db)
    c.autocommit = True
    return c


root = connect("postgres")
root.cursor().execute("drop database if exists chua")
root.cursor().execute("create database chua")
root.close()

# Vai trò là đối tượng cấp cụm, xóa trước nếu còn từ lần chạy trước.
adm = connect("postgres")
cur = adm.cursor()
for r in ("anon", "authenticated", "service_role"):
    cur.execute(f"drop role if exists {r}")
adm.close()

db = connect("chua")
cur = db.cursor()

cur.execute(open(STUB).read())

mig = open(MIGRATION).read()
assert "create extension if not exists postgis with schema extensions;" in mig
mig = mig.replace("create extension if not exists postgis with schema extensions;", "-- (postgis bỏ qua khi kiểm tra)")
assert "geography (point, 4326)" in mig
mig = mig.replace("geography (point, 4326)", "text")
assert "using gist (location)" in mig
mig = mig.replace("using gist (location)", "(location)")
mig = "set check_function_bodies = off;\n" + mig

seed = open(SEED).read()
seed, n = re.subn(
    r"st_setsrid\(st_makepoint\((-?[\d.]+), (-?[\d.]+)\), 4326\)::geography",
    r"'POINT(\1 \2)'",
    seed,
)
assert n == 3, n

try:
    cur.execute(mig)
    print("migration: OK")
    for f in SAU:
        cur.execute(open(f).read())
        print(f"{f.name}: OK")
    cur.execute(seed)
    print("seed: OK")
except Exception as e:  # noqa: BLE001
    print("LỖI:", type(e).__name__, e)
    sys.exit(1)

cur.execute("select count(*) from pg_policies where schemaname='public'")
print("policies:", cur.fetchone()[0])
cur.execute("select count(*) from information_schema.tables where table_schema='public'")
print("tables:", cur.fetchone()[0])
