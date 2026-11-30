"""Kiểm tra migration 0002: hồ sơ theo màn đầu mới, tôn giáo, view thống kê và hàm cho quản trị viên.
Chạy sau setup_db.py (cùng biến PGHOST, PGPORT, PGUSER)."""
import json
import os
import sys

import psycopg2

conn = psycopg2.connect(
    host=os.environ.get("PGHOST", "/tmp"),
    port=int(os.environ.get("PGPORT", "54329")),
    user=os.environ.get("PGUSER", "pgtest"),
    dbname="chua",
)
conn.autocommit = False
cur = conn.cursor()
passed, failed = 0, []


def as_(uid=None, admin=False):
    cur.execute("reset role")
    claims = {"sub": uid, "role": "authenticated", "app_metadata": {"role": "admin"} if admin else {}} if uid else {}
    cur.execute(
        "select set_config('request.jwt.claim.sub', %s, true), set_config('request.jwt.claims', %s, true)",
        (uid or "", json.dumps(claims)),
    )
    cur.execute("set local role " + ("authenticated" if uid else "anon"))


def as_super():
    cur.execute("reset role")


def ok(label, cond, detail=""):
    global passed
    if cond:
        passed += 1
    else:
        failed.append(label)
        print("FAIL:", label, detail)


def thu(label, sql, params=None, loi=None):
    """Chạy câu lệnh; loi = chuỗi phải có trong lỗi (None = phải chạy được). Trả về các hàng."""
    cur.execute("savepoint sp")
    try:
        cur.execute(sql, params)
        rows = cur.fetchall() if cur.description else None
        cur.execute("release savepoint sp")
        ok(label, loi is None, "(mong đợi lỗi)")
        return rows
    except Exception as e:  # noqa: BLE001
        cur.execute("rollback to savepoint sp")
        cur.execute("release savepoint sp")
        ok(label, loi is not None and loi in str(e), str(e).splitlines()[0])
        return None


def bang():
    """View thống kê (siêu người dùng) -> {(theo, gioi_tinh, nhom_tuoi): dict}."""
    as_super()
    cur.execute("select * from public.thong_ke_ho_so")
    cols = [d[0] for d in cur.description]
    return {(r[0], r[1], r[2]): dict(zip(cols, r)) for r in cur.fetchall()}


U = {i: f"00000000-0000-0000-0000-0000000c0{i:03d}" for i in range(1, 8)}
as_super()
for uid in U.values():
    cur.execute("insert into auth.users (id) values (%s) on conflict do nothing", (uid,))
    cur.execute("insert into public.profiles (id) values (%s) on conflict do nothing", (uid,))
# xoá hồ sơ mẫu khác (nếu có) để số liệu chỉ gồm người thử
cur.execute("delete from public.profiles where id <> all(%s::uuid[])", (list(U.values()),))

# ---------- mặc định ----------
cur.execute("select ton_giao, da_chon_dao from public.profiles where id = %s", (U[1],))
ok("người mới: tôn giáo mặc định Khác, chưa thiết lập", cur.fetchone() == ("khong", False))

# ---------- người dùng tự sửa hồ sơ của mình ----------
as_(U[1])
thu("tự khai giới tính, nhóm tuổi, nhân vật, chọn Phật giáo",
    "update public.profiles set gioi_tinh='nam', nhom_tuoi='25-34', xung_ho='anh', ton_giao='phat', da_chon_dao=true where id=%s", (U[1],))
thu("nhóm tuổi phải là 1 trong 7 nhóm", "update public.profiles set nhom_tuoi='20-30' where id=%s", (U[1],), loi="invalid input value")
thu("pháp danh tối đa 30 ký tự", "update public.profiles set phap_danh=%s where id=%s", ("x" * 31, U[1]), loi="check")
r = thu("sửa hồ sơ người khác: câu lệnh chạy nhưng RLS chặn", "update public.profiles set gioi_tinh='nu' where id=%s returning id", (U[2],))
ok("... không hàng nào của người khác bị đổi", r == [], r)

as_super()
DS = [  # id, giới tính, nhóm tuổi, tôn giáo, đã thiết lập
    (2, "nu", "25-34", "cong", True),
    (3, "nu", "65+", "khong", True),   # tự chọn Khác
    (4, "nam", "35-44", "phat", False),  # dữ liệu cũ: lưu Phật giáo nhưng chưa tự thiết lập -> tính Khác
    (5, "nam", "25-34", "khong", False),  # người mới, chưa thiết lập
]
for i, g, t, d, c in DS:
    cur.execute("update public.profiles set gioi_tinh=%s, nhom_tuoi=%s, ton_giao=%s, da_chon_dao=%s where id=%s", (g, t, d, c, U[i]))
# U6: chưa qua màn đầu (không giới tính, tuổi) -> không đếm; U7: chỉ có giới tính -> không đếm
cur.execute("update public.profiles set gioi_tinh='nu' where id=%s", (U[7],))

b = bang()
tong = b[("tong", None, None)]
ok("tổng: chỉ người đã khai đủ (5 người)", tong["so_nguoi"] == 5, tong)
ok("tổng: Phật giáo 1, Công giáo 1, Khác 3 (chưa thiết lập tính vào Khác)", (tong["phat_giao"], tong["cong_giao"], tong["khac"]) == (1, 1, 3), tong)
ok("tổng: tỷ lệ 20 / 20 / 60 %", (float(tong["ty_le_phat_giao"]), float(tong["ty_le_cong_giao"]), float(tong["ty_le_khac"])) == (20.0, 20.0, 60.0), tong)
nam = b[("gioi_tinh", "nam", None)]
ok("nam: 3 người, 60% tổng, Phật giáo 1 / Khác 2", (nam["so_nguoi"], float(nam["ty_le_tren_tong"]), nam["phat_giao"], nam["khac"]) == (3, 60.0, 1, 2), nam)
t25 = b[("nhom_tuoi", None, "25-34")]
ok("25–34: 3 người, mỗi đạo 1 (33.3%)", (t25["so_nguoi"], t25["phat_giao"], t25["cong_giao"], t25["khac"], float(t25["ty_le_khac"])) == (3, 1, 1, 1, 33.3), t25)
o = b[("gioi_tinh_va_nhom_tuoi", "nu", "65+")]
ok("ô Nữ x 65+: 1 người, Khác 100%", (o["so_nguoi"], o["khac"], float(o["ty_le_khac"])) == (1, 1, 100.0), o)
ok("không đếm trùng: cộng các giới tính = tổng", sum(v["so_nguoi"] for k, v in b.items() if k[0] == "gioi_tinh") == tong["so_nguoi"])
ok("không đếm trùng: cộng 7 nhóm tuổi = tổng", sum(v["so_nguoi"] for k, v in b.items() if k[0] == "nhom_tuoi") == tong["so_nguoi"])
ok("không đếm trùng: cộng các ô = tổng", sum(v["so_nguoi"] for k, v in b.items() if k[0] == "gioi_tinh_va_nhom_tuoi") == tong["so_nguoi"])
ok("mỗi nhóm: Phật giáo + Công giáo + Khác = số người", all(v["phat_giao"] + v["cong_giao"] + v["khac"] == v["so_nguoi"] for v in b.values()))

# ---------- tự cập nhật khi người dùng đổi lựa chọn ----------
as_(U[5])
thu("người dùng đổi sang Công giáo (đã thiết lập)", "update public.profiles set ton_giao='cong', da_chon_dao=true where id=%s", (U[5],))
as_(U[1])
thu("đổi nhân vật không đụng giới tính, nhóm tuổi", "update public.profiles set xung_ho='chu' where id=%s", (U[1],))
b = bang()
tong = b[("tong", None, None)]
ok("sau khi đổi: Công giáo 2, Khác 2", (tong["phat_giao"], tong["cong_giao"], tong["khac"]) == (1, 2, 2), tong)
ok("đổi nhân vật: nam 25–34 vẫn 2 người", b[("gioi_tinh_va_nhom_tuoi", "nam", "25-34")]["so_nguoi"] == 2)

# ---------- quyền xem ----------
as_()
thu("khách (anon) không đọc được view thống kê", "select * from public.thong_ke_ho_so", loi="permission denied")
thu("khách không gọi được hàm thống kê", "select * from public.thong_ke_ho_so_admin()", loi="permission denied")
as_(U[2])
thu("người dùng thường không đọc được view thống kê", "select * from public.thong_ke_ho_so", loi="permission denied")
thu("người dùng thường gọi hàm thống kê thì bị từ chối", "select * from public.thong_ke_ho_so_admin()", loi="Chỉ quản trị viên")
as_(U[3], admin=True)
rows = thu("quản trị viên xem được thống kê", "select theo, gioi_tinh, nhom_tuoi, so_nguoi from public.thong_ke_ho_so_admin()")
ok("hàng đầu là tổng", bool(rows) and rows[0][0] == "tong" and rows[0][3] == 5, rows[:2] if rows else rows)

conn.rollback()
print(f"\nĐạt: {passed}  Lỗi: {len(failed)}")
sys.exit(1 if failed else 0)
