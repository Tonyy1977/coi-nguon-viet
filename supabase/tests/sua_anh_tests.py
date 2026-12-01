"""Kiểm tra migration 0003 + 0005 + 0006: hàng đợi làm rõ ảnh (lượt, việc, máy sửa ảnh, kho ảnh tạm, quyền), hai loại
việc (làm sáng miễn phí không giới hạn, sửa AI 10 lượt), làm sáng đi trước sửa AI, máy báo còn chạy, trả việc vì máy.
Chạy sau setup_db.py (cùng biến PGHOST, PGPORT, PGUSER)."""
import json
import os
import sys
import uuid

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


def as_(uid=None, an_danh=False):
    """Đóng vai người dùng (uid), người dùng ẩn danh, hoặc khách (uid=None)."""
    cur.execute("reset role")
    claims = {"sub": uid, "role": "authenticated", "is_anonymous": an_danh} if uid else {}
    cur.execute(
        "select set_config('request.jwt.claim.sub', %s, true), set_config('request.jwt.claims', %s, true)",
        (uid or "", json.dumps(claims)),
    )
    cur.execute("set local role " + ("authenticated" if uid else "anon"))


def as_may():
    """Máy sửa ảnh: khoá bí mật (service_role)."""
    cur.execute("reset role")
    cur.execute(
        "select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', %s, true)",
        (json.dumps({"role": "service_role"}),),
    )
    cur.execute("set local role service_role")


def as_super():
    cur.execute("reset role")
    cur.execute("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)")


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
        ok(label, loi is None, f"(mong đợi lỗi {loi})")
        return rows
    except Exception as e:  # noqa: BLE001
        cur.execute("rollback to savepoint sp")
        cur.execute("release savepoint sp")
        ok(label, loi is not None and loi in str(e), str(e).splitlines()[0])
        return None


def mot(label, sql, params=None):
    rows = thu(label, sql, params)
    return rows[0][0] if rows else None


def gui_anh(uid, viec):
    """Người dùng gửi ảnh gốc lên kho (như Storage API sau khi qua quyền)."""
    as_(uid)
    thu(f"gửi ảnh {viec[:8]}", "insert into storage.objects (bucket_id, name, owner_id) values ('sua-anh', %s, %s)",
        (f"{uid}/{viec}/goc.jpg", uid))


def tao(uid, viec, anh_tho=None, bao=None, loi=None, loai=None):
    """loai=None: gọi như app bản cũ (3 đối số, mặc định làm sáng)."""
    as_(uid)
    if loai is None:
        return thu(f"tạo việc {viec[:8]}" + (f" ({loi})" if loi else ""),
                   "select id, trang_thai, anh_goc, anh_tho, bao_toi, loai from public.tao_viec_sua_anh(%s, %s, %s)",
                   (viec, anh_tho, bao), loi=loi)
    return thu(f"tạo việc {loai} {viec[:8]}" + (f" ({loi})" if loi else ""),
               "select id, trang_thai, anh_goc, anh_tho, bao_toi, loai from public.tao_viec_sua_anh(%s, %s, %s, %s)",
               (viec, anh_tho, bao, loai), loi=loi)


# máy sửa ảnh có sửa AI trên card: nhận cả hai loại (làm sáng đi trước)
NHAN = "public.nhan_viec_sua_anh('may-khoa', '1.0', array['lam_sang', 'sua_ai'])"
# lúc chỉ nhận sửa AI (vd. để thử riêng việc sửa AI khi có việc làm sáng đang chờ)
NHAN_AI = "public.nhan_viec_sua_anh('may-khoa', '1.0', array['sua_ai'])"


def tinh_hinh(uid):
    as_(uid)
    return mot("tình hình", "select public.tinh_hinh_sua_anh()")


U1 = "00000000-0000-0000-0000-0000000d0001"
U2 = "00000000-0000-0000-0000-0000000d0002"
AN = "00000000-0000-0000-0000-0000000d0003"  # tài khoản ẩn danh
U3 = "00000000-0000-0000-0000-0000000d0004"
V = {k: str(uuid.uuid4()) for k in ("J1", "J2", "J3", "K1", "K2", "K3", "K4", "L1", "M1")}

as_super()
for u in (U1, U2, AN, U3):
    cur.execute("insert into auth.users (id) values (%s) on conflict do nothing", (u,))

# ---------- Kho và lượt mặc định ----------
as_super()
cur.execute("select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'sua-anh'")
ok("bucket sua-anh riêng tư, 10 MB, chỉ JPEG", cur.fetchone() == (False, 10485760, ["image/jpeg"]))

th = tinh_hinh(U1)
ok("người mới: 10 lượt sửa AI, chưa dùng, máy chưa chạy",
   th == {"tong": 10, "da_dung": 0, "dang_cho": 0, "dang_cho_tat_ca": 0, "con_lai": 10, "may_song": False, "ai_song": False}, th)
as_(AN, an_danh=True)
thu("tài khoản ẩn danh không dùng được", "select public.tinh_hinh_sua_anh()", loi="can_ho_so")
as_()
thu("khách không gọi được", "select public.tinh_hinh_sua_anh()", loi="permission denied")

# ---------- Gửi ảnh vào kho: chỉ đúng thư mục của mình ----------
as_(U1)
thu("gửi vào thư mục người khác", "insert into storage.objects (bucket_id, name) values ('sua-anh', %s)",
    (f"{U2}/{V['J1']}/goc.jpg",), loi="row-level security")
thu("tự đặt tên xong.jpg", "insert into storage.objects (bucket_id, name) values ('sua-anh', %s)",
    (f"{U1}/{V['J1']}/xong.jpg",), loi="row-level security")
thu("thư mục việc không phải mã", "insert into storage.objects (bucket_id, name) values ('sua-anh', %s)",
    (f"{U1}/abc/goc.jpg",), loi="row-level security")
thu("gửi thẳng vào gốc", "insert into storage.objects (bucket_id, name) values ('sua-anh', %s)",
    (f"{U1}/goc.jpg",), loi="row-level security")
as_(AN, an_danh=True)
thu("ẩn danh không gửi ảnh được", "insert into storage.objects (bucket_id, name) values ('sua-anh', %s)",
    (f"{AN}/{V['J1']}/goc.jpg",), loi="row-level security")
as_()
thu("khách không gửi ảnh được", "insert into storage.objects (bucket_id, name) values ('sua-anh', %s)",
    (f"{U1}/{V['J1']}/goc.jpg",), loi="row-level security")

# ---------- Tạo việc ----------
tao(U1, V["J1"], loi="chua_co_anh")
gui_anh(U1, V["J1"])
r = tao(U1, V["J1"], anh_tho="a17330001", bao="https://web.push.apple.com/QAbc", loai="sua_ai")
ok("việc mới đang chờ, đúng đường dẫn, giữ id ảnh thờ và địa chỉ báo, loại sửa AI",
   r and r[0][1:] == ("cho", f"{U1}/{V['J1']}/goc.jpg", "a17330001", "https://web.push.apple.com/QAbc", "sua_ai"), r)
r = tao(U1, V["J1"])
ok("gọi lại cùng mã: trả về việc cũ, không tạo thêm", r and str(r[0][0]) == V["J1"], r)
as_(U1)
ok("người dùng thấy đúng 1 việc của mình", mot("đếm việc U1", "select count(*) from public.viec_sua_anh") == 1)
tao(U2, V["J1"], loi="trung_ma")
as_(U2)
ok("người khác không thấy việc của U1", mot("đếm việc U2", "select count(*) from public.viec_sua_anh") == 0)
ok("người khác xem việc của U1: không có", mot("xem việc người khác", "select public.xem_viec_sua_anh(%s)", (V["J1"],)) is None)

as_(U1)
x = mot("xem việc", "select public.xem_viec_sua_anh(%s)", (V["J1"],))
ok("xem việc: đứng thứ 1, máy chưa chạy", x and x["vi_tri"] == 1 and x["trang_thai"] == "cho" and x["may_song"] is False, x)
th = tinh_hinh(U1)
ok("việc sửa AI đang chờ giữ chỗ một lượt", th["dang_cho"] == 1 and th["dang_cho_tat_ca"] == 1 and th["con_lai"] == 9, th)

# địa chỉ báo lạ thì bỏ, việc vẫn tạo
gui_anh(U1, V["J2"])
r = tao(U1, V["J2"], bao="javascript:alert(1)", loai="sua_ai")
ok("địa chỉ báo không phải https thì bỏ", r and r[0][4] is None, r)
gui_anh(U1, V["J3"])
r = tao(U1, V["J3"], anh_tho="x" * 61, loai="sua_ai")
ok("id ảnh thờ quá dài thì bỏ", r and r[0][3] is None, r)

# ---------- Người dùng không tự sửa được bảng ----------
as_(U1)
thu("không tự thêm việc", "insert into public.viec_sua_anh (id, user_id, anh_goc) values (%s, %s, 'x')",
    (str(uuid.uuid4()), U1), loi="row-level security")
cur.execute("savepoint s1")
cur.execute("update public.viec_sua_anh set trang_thai = 'xong' where id = %s", (V["J1"],))
ok("không tự đổi trạng thái việc", cur.rowcount == 0)
cur.execute("update public.luot_sua_anh set tong = 999 where user_id = %s", (U1,))
ok("không tự cộng lượt", cur.rowcount == 0)
cur.execute("delete from public.viec_sua_anh where id = %s", (V["J1"],))
ok("không tự xoá việc", cur.rowcount == 0)
cur.execute("rollback to savepoint s1")
thu("không đọc thẳng bảng máy sửa ảnh", "select count(*) from public.may_sua_anh")
ok("bảng máy sửa ảnh không lộ hàng nào", mot("đếm máy", "select count(*) from public.may_sua_anh") == 0)
for f, args in (("nhan_viec_sua_anh", "('may')"), ("nhan_viec_sua_anh", "('may', '1', array['sua_ai'])"),
                ("may_dang_chay", "()"), ("xong_viec_sua_anh", f"('{V['J1']}', 'x')"),
                ("loi_viec_sua_anh", f"('{V['J1']}', 'x')"), ("viec_can_don_sua_anh", "()"),
                ("da_don_sua_anh", f"(array['{V['J1']}']::uuid[])"), ("anh_sua_cua", f"('{U2}')"),
                ("luot_cua", f"('{U1}')"), ("bao_song_may_sua_anh", "('may-khoa')"),
                ("loi_viec_sua_anh", f"('{V['J1']}', 'x', true, true)")):
    thu(f"người dùng không gọi được {f}", f"select public.{f}{args}", loi="permission denied")

# ---------- Máy sửa ảnh nhận việc ----------
as_may()
r = thu("máy nhận việc", f"select id, trang_thai, so_lan_thu, may from {NHAN}")
ok("nhận việc cũ nhất (J1), đang sửa, lần thử 1", r and str(r[0][0]) == V["J1"] and r[0][1:] == ("dang_sua", 1, "may-khoa"), r)
th = tinh_hinh(U1)
ok("máy đã báo sống, nhận cả sửa AI", th["may_song"] is True and th["ai_song"] is True, th)
as_(U1)
x = mot("xem việc đang sửa", "select public.xem_viec_sua_anh(%s)", (V["J1"],))
ok("đang sửa thì thứ tự là 0", x["trang_thai"] == "dang_sua" and x["vi_tri"] == 0, x)
x = mot("xem việc J3", "select public.xem_viec_sua_anh(%s)", (V["J3"],))
ok("J3 đứng thứ 2 (sau J2)", x["vi_tri"] == 2, x)
ok("huỷ việc đang sửa: không được", mot("huỷ J1", "select public.huy_viec_sua_anh(%s)", (V["J1"],)) is False)

as_may()
thu("xong với đường dẫn sai", "select public.xong_viec_sua_anh(%s, %s)",
    (V["J1"], f"{U2}/{V['J1']}/xong.jpg"), loi="sai_duong_dan")
ok("xong: trả về true", mot("xong J1", "select public.xong_viec_sua_anh(%s, %s)", (V["J1"], f"{U1}/{V['J1']}/xong.jpg")) is True)
ok("xong lần nữa: false", mot("xong J1 lần 2", "select public.xong_viec_sua_anh(%s, %s)", (V["J1"], f"{U1}/{V['J1']}/xong.jpg")) is False)
th = tinh_hinh(U1)
ok("giao sửa AI xong trừ đúng 1 lượt", th["da_dung"] == 1 and th["dang_cho"] == 2 and th["con_lai"] == 7, th)
as_(U1)
x = mot("xem việc xong", "select public.xem_viec_sua_anh(%s)", (V["J1"],))
ok("việc xong có ảnh kết quả", x["trang_thai"] == "xong" and x["anh_xong"] == f"{U1}/{V['J1']}/xong.jpg", x)

# ---------- Hết lượt ----------
as_super()
cur.execute("update public.luot_sua_anh set tong = 3 where user_id = %s", (U1,))  # (quản trị viên hạ còn 3 lượt)
gui_anh(U1, V["L1"])
tao(U1, V["L1"], loi="het_luot", loai="sua_ai")  # đã dùng 1 + đang chờ 2 = 3
th = tinh_hinh(U1)
ok("hết lượt: còn 0", th["con_lai"] == 0, th)
as_super()
cur.execute("update public.luot_sua_anh set tong = 10 where user_id = %s", (U1,))

# ---------- Tối đa 3 ảnh chờ ----------
for k in ("K1", "K2", "K3"):
    gui_anh(U2, V[k])
    tao(U2, V[k])
gui_anh(U2, V["K4"])
tao(U2, V["K4"], loi="cho_nhieu")

# ---------- Huỷ ----------
as_(U2)
ok("huỷ việc đang chờ", mot("huỷ K3", "select public.huy_viec_sua_anh(%s)", (V["K3"],)) is True)
ok("huỷ lần nữa: false", mot("huỷ K3 lần 2", "select public.huy_viec_sua_anh(%s)", (V["K3"],)) is False)
as_(U1)
ok("huỷ việc người khác: false", mot("U1 huỷ K2", "select public.huy_viec_sua_anh(%s)", (V["K2"],)) is False)
th = tinh_hinh(U2)
ok("việc huỷ không giữ chỗ nữa; làm sáng không đụng tới lượt", th["dang_cho"] == 0 and th["dang_cho_tat_ca"] == 2 and th["con_lai"] == 10, th)

# ---------- Lỗi và thử lại ----------
# (đang chờ: J2, J3 sửa AI của U1; K1, K2 làm sáng của U2. Máy nhận cả hai loại thì làm sáng đi trước)
as_may()
r = thu("máy nhận cả hai loại", f"select id from {NHAN}")
ok("làm sáng (K1) đi trước sửa AI (J2) dù gửi sau", r and str(r[0][0]) == V["K1"], r)
ok("trả K1 về hàng chờ vì máy", mot("trả K1", "select public.loi_viec_sua_anh(%s, 'máy đang tắt', true, true)", (V["K1"],)) == "cho")
r = thu("nhận J2", f"select id, so_lan_thu from {NHAN_AI}")
ok("nhận J2", r and str(r[0][0]) == V["J2"], r)
ok("lỗi tạm: trả về hàng chờ", mot("lỗi J2 lần 1", "select public.loi_viec_sua_anh(%s, 'mạng chập chờn')", (V["J2"],)) == "cho")
r = thu("nhận lại J2", f"select id, so_lan_thu from {NHAN_AI}")
ok("việc trả lại đứng đầu hàng, lần thử 2", r and str(r[0][0]) == V["J2"] and r[0][1] == 2, r)
ok("lỗi lần 2: vẫn thử lại", mot("lỗi J2 lần 2", "select public.loi_viec_sua_anh(%s, 'x')", (V["J2"],)) == "cho")
thu("nhận J2 lần 3", f"select id from {NHAN_AI}")
ok("lỗi lần 3: thôi, báo lỗi", mot("lỗi J2 lần 3", "select public.loi_viec_sua_anh(%s, 'ảnh hỏng')", (V["J2"],)) == "loi")
r = thu("nhận tiếp", f"select id from {NHAN_AI}")
ok("nhận việc kế (J3)", r and str(r[0][0]) == V["J3"], r)
ok("lỗi không thử lại", mot("lỗi J3", "select public.loi_viec_sua_anh(%s, 'không mở được ảnh', false)", (V["J3"],)) == "loi")
th = tinh_hinh(U1)
ok("lỗi không trừ lượt", th["da_dung"] == 1 and th["dang_cho"] == 0, th)

# ---------- Máy tắt giữa chừng: trả lại hàng chờ ----------
as_may()
r = thu("nhận K1", f"select id, so_lan_thu from {NHAN}")
ok("nhận K1 (lần trả vì máy không tính: vẫn là lần thử 1)", r and str(r[0][0]) == V["K1"] and r[0][1] == 1, r)
as_super()
cur.execute("update public.viec_sua_anh set nhan_luc = now() - interval '20 minutes' where id = %s", (V["K1"],))
as_may()
r = thu("máy bật lại", f"select id, so_lan_thu from {NHAN}")
ok("việc nhận quá 15 phút được trả lại và nhận lại (lần 2)", r and str(r[0][0]) == V["K1"] and r[0][1] == 2, r)
as_super()
cur.execute("update public.viec_sua_anh set nhan_luc = now() - interval '20 minutes', so_lan_thu = 3 where id = %s", (V["K1"],))
as_may()
thu("máy bật lại lần nữa", f"select id from {NHAN}")
as_super()
cur.execute("select trang_thai, loi from public.viec_sua_anh where id = %s", (V["K1"],))
ok("treo quá 3 lần: báo lỗi", cur.fetchone()[0] == "loi")

# ---------- Chờ quá 7 ngày ----------
as_super()
cur.execute("select trang_thai from public.viec_sua_anh where id = %s", (V["K2"],))
k2 = cur.fetchone()[0]
if k2 == "dang_sua":  # lần nhận trên đã lấy K2
    cur.execute("update public.viec_sua_anh set trang_thai = 'cho', nhan_luc = null where id = %s", (V["K2"],))
cur.execute("update public.viec_sua_anh set tao_luc = now() - interval '8 days' where id = %s", (V["K2"],))
as_may()
thu("máy hỏi việc", f"select id from {NHAN}")
as_super()
cur.execute("select trang_thai from public.viec_sua_anh where id = %s", (V["K2"],))
ok("chờ quá 7 ngày: báo lỗi", cur.fetchone()[0] == "loi")

# ---------- Lấy ảnh về, dọn kho ----------
as_(U1)
ok("chưa xong thì không đánh dấu đã lấy", mot("đã lấy J3", "select public.da_lay_anh_sua(%s)", (V["J3"],)) is False)
ok("đánh dấu đã lấy J1", mot("đã lấy J1", "select public.da_lay_anh_sua(%s)", (V["J1"],)) is True)
as_may()
don = {str(r[0]) for r in thu("việc cần dọn", "select id from public.viec_can_don_sua_anh()")}
ok("J1 (đã lấy) cần dọn", V["J1"] in don, don)
ok("lỗi / huỷ chưa quá 1 giờ thì chưa dọn", not ({V["J2"], V["J3"], V["K3"]} & don), don)
as_super()
cur.execute("update public.viec_sua_anh set xong_luc = now() - interval '2 hours' where id = any(%s::uuid[])",
            ([V["J2"], V["K3"]],))
as_may()
don = {str(r[0]) for r in thu("việc cần dọn sau 2 giờ", "select id from public.viec_can_don_sua_anh()")}
ok("lỗi / huỷ quá 1 giờ thì dọn", {V["J2"], V["K3"]} <= don, don)
ok("đánh dấu đã dọn", mot("đã dọn", "select public.da_don_sua_anh(%s::uuid[])", ([V["J1"], V["J2"]],)) == 2)
don = {str(r[0]) for r in thu("việc cần dọn lần sau", "select id from public.viec_can_don_sua_anh()")}
ok("đã dọn thì thôi", V["J1"] not in don and V["J2"] not in don and V["K3"] in don, don)

# ---------- Báo khi xong ----------
gui_anh(U3, V["M1"])
tao(U3, V["M1"])
as_(U3)
ok("gắn địa chỉ báo https", mot("báo M1", "select public.bao_khi_xong_sua_anh(%s, %s)",
                                (V["M1"], "https://fcm.googleapis.com/fcm/send/abc")) is True)
ok("địa chỉ không phải https: bỏ", mot("báo http", "select public.bao_khi_xong_sua_anh(%s, %s)",
                                       (V["M1"], "http://x.com")) is False)
as_(U1)
ok("việc đã xong: không gắn nữa", mot("báo J1", "select public.bao_khi_xong_sua_anh(%s, %s)",
                                      (V["J1"], "https://fcm.googleapis.com/x")) is False)

# ---------- Ảnh của một người (để xoá tài khoản) ----------
as_(U1)
ok("người dùng chỉ thấy ảnh của mình trong kho", mot("đếm ảnh U1", "select count(*) from storage.objects") == 4)
as_(U2)
ok("U2 không thấy ảnh của U1", mot("đếm ảnh U2", "select count(*) from storage.objects where name like %s", (U1 + "/%",)) == 0)
as_may()
names = [r[0] for r in thu("ảnh của U1", "select * from public.anh_sua_cua(%s)", (U1,))]
ok("anh_sua_cua trả đúng 4 ảnh của U1", len(names) == 4 and all(n.startswith(U1 + "/") for n in names), names)

# ---------- Xoá tài khoản ----------
as_super()
cur.execute("delete from storage.objects where name like %s", (U2 + "/%",))  # (Storage API xoá trước)
cur.execute("delete from auth.users where id = %s", (U2,))
cur.execute("select count(*) from public.viec_sua_anh where user_id = %s", (U2,))
ok("xoá tài khoản: việc xoá theo", cur.fetchone()[0] == 0)
cur.execute("select count(*) from public.luot_sua_anh where user_id = %s", (U2,))
ok("xoá tài khoản: lượt xoá theo", cur.fetchone()[0] == 0)

# ---------- Hai loại việc (0005, 0006): làm sáng miễn phí không giới hạn, sửa AI 10 lượt ----------
U5 = "00000000-0000-0000-0000-0000000d0005"
W = {k: str(uuid.uuid4()) for k in ("S1", "S2", "A1", "A2", "A3", "X1")}
as_super()
cur.execute("insert into auth.users (id) values (%s) on conflict do nothing", (U5,))
# hàng chờ trống, chưa có máy nào chạy
cur.execute("update public.viec_sua_anh set trang_thai = 'huy' where trang_thai in ('cho', 'dang_sua')")
cur.execute("delete from public.may_sua_anh")

gui_anh(U5, W["X1"])
tao(U5, W["X1"], loai="lam_moi", loi="sai_loai")
tao(U5, W["X1"], loai="", loi="sai_loai")
gui_anh(U5, W["S1"])
r = tao(U5, W["S1"], loai="sua_ai")
ok("tạo việc sửa AI", r and r[0][5] == "sua_ai", r)
gui_anh(U5, W["A1"])
r = tao(U5, W["A1"], loai="lam_sang")
ok("tạo việc làm sáng", r and r[0][5] == "lam_sang", r)
gui_anh(U5, W["A2"])
r = tao(U5, W["A2"])
ok("app bản cũ (không gửi loại): làm sáng", r and r[0][5] == "lam_sang", r)
th = tinh_hinh(U5)
ok("chỉ việc sửa AI giữ chỗ lượt; đếm đủ 3 việc chờ",
   th["dang_cho"] == 1 and th["dang_cho_tat_ca"] == 3 and th["con_lai"] == 9 and th["ai_song"] is False, th)
gui_anh(U5, W["A3"])
tao(U5, W["A3"], loai="lam_sang", loi="cho_nhieu")

as_(U5)
x = mot("xem S1", "select public.xem_viec_sua_anh(%s)", (W["S1"],))
ok("xem việc có loại; chưa máy nào nhận sửa AI", x["loai"] == "sua_ai" and x["may_song"] is False, x)
ok("máy sửa AI không chạy: việc làm sáng không đếm việc sửa AI đứng trước",
   mot("vị trí A1", "select public.xem_viec_sua_anh(%s) ->> 'vi_tri'", (W["A1"],)) == "1")
as_super()
cur.execute("insert into public.may_sua_anh (id, song_luc, nhan_loai) values ('may-ai', now(), '{lam_sang,sua_ai}')")
as_(U5)
ok("máy sửa AI đang chạy: việc làm sáng vẫn chỉ đếm việc làm sáng (làm sáng đi trước)",
   mot("vị trí A1 khi có máy AI", "select public.xem_viec_sua_anh(%s) ->> 'vi_tri'", (W["A1"],)) == "1")
ok("việc làm sáng gửi sau đứng thứ 2 trong hàng làm sáng",
   mot("vị trí A2", "select public.xem_viec_sua_anh(%s) ->> 'vi_tri'", (W["A2"],)) == "2")
ok("việc sửa AI chỉ đếm việc sửa AI",
   mot("vị trí S1", "select public.xem_viec_sua_anh(%s) ->> 'vi_tri'", (W["S1"],)) == "1")
as_super()
cur.execute("delete from public.may_sua_anh")

# máy bản cũ (không gửi loại): chỉ nhận làm sáng, bỏ qua việc sửa AI dù đứng trước
as_may()
r = thu("máy bản cũ hỏi việc", "select id, loai from public.nhan_viec_sua_anh('may-cu', '1.0')")
ok("máy bản cũ nhận A1 (làm sáng), bỏ qua S1 (sửa AI)", r and str(r[0][0]) == W["A1"] and r[0][1] == "lam_sang", r)
th = tinh_hinh(U5)
ok("có máy làm sáng, chưa có máy sửa AI", th["may_song"] is True and th["ai_song"] is False, th)
as_(U5)
x = mot("xem S1 khi chỉ có máy làm sáng", "select public.xem_viec_sua_anh(%s)", (W["S1"],))
ok("việc sửa AI: máy đang nghỉ (chỉ có máy làm sáng)", x["may_song"] is False, x)
as_may()
ok("làm sáng xong", mot("xong A1", "select public.xong_viec_sua_anh(%s, %s)", (W["A1"], f"{U5}/{W['A1']}/xong.jpg")) is True)
th = tinh_hinh(U5)
ok("làm sáng xong không trừ lượt", th["da_dung"] == 0 and th["con_lai"] == 9 and th["dang_cho_tat_ca"] == 2, th)

as_may()
r = thu("máy nhận cả hai loại hỏi việc", f"select id, loai from {NHAN}")
ok("làm sáng A2 đi trước sửa AI S1 (gửi trước)", r and str(r[0][0]) == W["A2"] and r[0][1] == "lam_sang", r)
ok("làm sáng A2 xong", mot("xong A2", "select public.xong_viec_sua_anh(%s, %s)", (W["A2"], f"{U5}/{W['A2']}/xong.jpg")) is True)
r = thu("máy nhận cả hai loại hỏi tiếp", f"select id, loai, so_lan_thu from {NHAN}")
ok("hết làm sáng thì tới sửa AI S1", r and str(r[0][0]) == W["S1"] and r[0][1] == "sua_ai" and r[0][2] == 1, r)

# trả việc về hàng chờ vì máy (card bận, máy đang tắt): không tính lần thử, kể cả đã thử 3 lần
as_super()
cur.execute("update public.may_sua_anh set song_luc = now() - interval '10 minutes' where id = 'may-khoa'")
as_may()
ok("đang sửa lâu: máy báo còn chạy", mot("báo sống", "select public.bao_song_may_sua_anh('may-khoa')") is True)
ok("máy lạ: không có gì để báo", mot("báo sống máy lạ", "select public.bao_song_may_sua_anh('may-khong-co')") is False)
as_super()
cur.execute("select song_luc > now() - interval '1 minute', nhan_loai from public.may_sua_anh where id = 'may-khoa'")
ok("báo còn chạy chỉ đổi giờ, giữ loại việc đang nhận", cur.fetchone() == (True, "{lam_sang,sua_ai}"))
cur.execute("select count(*) from public.may_sua_anh where id = 'may-khong-co'")
ok("báo còn chạy không tạo máy mới", cur.fetchone()[0] == 0)
th = tinh_hinh(U5)
ok("app thấy máy sửa AI còn chạy", th["ai_song"] is True, th)
as_may()
ok("trả S1 vì máy: về hàng chờ", mot("trả S1", "select public.loi_viec_sua_anh(%s, 'card bận', true, true)", (W["S1"],)) == "cho")
as_super()
cur.execute("select trang_thai, so_lan_thu, nhan_luc, may from public.viec_sua_anh where id = %s", (W["S1"],))
ok("không tính lần thử, bỏ máy đang giữ", cur.fetchone() == ("cho", 0, None, None))
cur.execute("update public.viec_sua_anh set so_lan_thu = 2 where id = %s", (W["S1"],))
as_may()
r = thu("nhận S1 lần 3", f"select id, so_lan_thu from {NHAN}")
ok("nhận S1 lần thử 3", r and str(r[0][0]) == W["S1"] and r[0][1] == 3, r)
ok("lần thử 3 mà trả vì máy: vẫn về hàng chờ", mot("trả S1 lần 3", "select public.loi_viec_sua_anh(%s, 'máy đang tắt', true, true)", (W["S1"],)) == "cho")
r = thu("nhận S1 lại", f"select id, so_lan_thu from {NHAN}")
ok("nhận S1 lại, vẫn lần thử 3", r and str(r[0][0]) == W["S1"] and r[0][1] == 3, r)
ok("không thử lại thì không tính gì nữa: báo lỗi", mot("S1 không thử lại", "select public.loi_viec_sua_anh(%s, 'x', false, true)", (W["S1"],)) == "loi")
ok("việc không còn đang sửa: không đổi gì", mot("trả S1 lần nữa", "select public.loi_viec_sua_anh(%s, 'x', true, true)", (W["S1"],)) is None)
as_super()
cur.execute("update public.viec_sua_anh set trang_thai = 'dang_sua', so_lan_thu = 1, loi = null, xong_luc = null, may = 'may-khoa', nhan_luc = now() where id = %s", (W["S1"],))
th = tinh_hinh(U5)
ok("có máy sửa AI", th["ai_song"] is True, th)
as_may()
ok("sửa AI xong", mot("xong S1", "select public.xong_viec_sua_anh(%s, %s)", (W["S1"], f"{U5}/{W['S1']}/xong.jpg")) is True)
th = tinh_hinh(U5)
ok("sửa AI xong trừ 1 lượt", th["da_dung"] == 1 and th["con_lai"] == 9 and th["dang_cho"] == 0, th)

as_may()
thu("loại việc lạ: báo lỗi", "select id from public.nhan_viec_sua_anh('may', '1', array['ve_tranh'])", loi="invalid input value")
r = thu("máy không nhận loại nào", "select id from public.nhan_viec_sua_anh('may-dung', '1', array[]::text[])")
ok("máy không nhận loại nào: không lấy việc", r == [], r)
as_super()
cur.execute("select nhan_loai from public.may_sua_anh where id = 'may-dung'")
ok("ghi lại loại máy nhận", cur.fetchone()[0] == "{}")
cur.execute("select nhan_loai from public.may_sua_anh where id = 'may-khoa'")
ok("máy có sửa AI: nhận cả hai loại", cur.fetchone()[0] == "{lam_sang,sua_ai}")

# hết lượt sửa AI vẫn làm sáng được, không giới hạn số lần
as_super()
cur.execute("update public.luot_sua_anh set da_dung = 10 where user_id = %s", (U5,))
gui_anh(U5, W["S2"])
tao(U5, W["S2"], loai="sua_ai", loi="het_luot")
r = tao(U5, W["A3"], loai="lam_sang")  # A3 gửi ảnh từ trước
ok("hết lượt sửa AI vẫn làm sáng được", r and r[0][1] == "cho" and r[0][5] == "lam_sang", r)
as_super()
cur.execute("select column_default from information_schema.columns where table_name = 'luot_sua_anh' and column_name = 'tong'")
ok("lượt mặc định là 10", cur.fetchone()[0] == "10")

conn.rollback()
print(f"\nĐạt: {passed}  Lỗi: {len(failed)}")
sys.exit(1 if failed else 0)
