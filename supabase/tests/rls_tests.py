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

ADMIN = "00000000-0000-0000-0000-00000000aaa1"
OWNER = "00000000-0000-0000-0000-00000000aaa2"
ED2 = "00000000-0000-0000-0000-00000000aaa3"
USER = "00000000-0000-0000-0000-00000000aaa4"
OTHER = "00000000-0000-0000-0000-00000000aaa5"
A1 = "00000000-0000-0000-0000-0000000000a1"  # verified
A2 = "00000000-0000-0000-0000-0000000000a2"  # unclaimed
A3 = "00000000-0000-0000-0000-0000000000a3"  # unclaimed
LIT_GLOBAL = "00000000-0000-0000-0000-0000000000b1"

passed = 0
failed = []


def as_(uid=None, admin=False):
    cur.execute("reset role")
    claims = {}
    if uid:
        claims = {"sub": uid, "role": "authenticated", "app_metadata": {"role": "admin"} if admin else {}}
    cur.execute(
        "select set_config('request.jwt.claim.sub', %s, true), set_config('request.jwt.claims', %s, true)",
        (uid or "", json.dumps(claims)),
    )
    cur.execute("set local role " + ("authenticated" if uid else "anon"))


def as_super():
    cur.execute("reset role")
    cur.execute("select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true)")


def run(label, sql, params=None, expect="ok", rows=None, rowcount=None, err_contains=None):
    global passed
    cur.execute("savepoint sp")
    outcome, err, got_rows, rc = "ok", None, None, None
    try:
        cur.execute(sql, params)
        got_rows = cur.fetchall() if cur.description else None
        rc = cur.rowcount
        cur.execute("release savepoint sp")
    except Exception as e:  # noqa: BLE001
        cur.execute("rollback to savepoint sp")
        cur.execute("release savepoint sp")
        outcome, err = "error", str(e).strip().splitlines()[0]
    ok = outcome == expect
    detail = ""
    if ok and expect == "ok":
        if rows is not None and got_rows != rows:
            ok, detail = False, f"rows={got_rows} (mong đợi {rows})"
        if rowcount is not None and rc != rowcount:
            ok, detail = False, f"rowcount={rc} (mong đợi {rowcount})"
    if ok and expect == "error" and err_contains and err_contains not in (err or ""):
        ok, detail = False, f"lỗi khác mong đợi: {err}"
    if not ok and not detail:
        detail = f"kết quả={outcome}" + (f" ({err})" if err else "")
    if ok:
        passed += 1
    else:
        failed.append((label, detail))
        print("FAIL:", label, "->", detail)


# ---------- Dữ liệu nền (quyền siêu người dùng) ----------
as_super()
for u in (ADMIN, OWNER, ED2, USER, OTHER):
    cur.execute("insert into auth.users (id) values (%s)", (u,))
cur.execute("select count(*) from public.profiles")
assert cur.fetchone()[0] == 5, "trigger không tạo hồ sơ tự động"
cur.execute("insert into public.temple_members values (%s, %s, 'owner')", (A1, OWNER))
cur.execute("insert into public.temple_members values (%s, %s, 'editor')", (A2, ED2))

# ---------- Khách (anon) ----------
as_()
run("anon đọc temples", "select count(*) from public.temples", rows=[(3,)])
run("anon đọc liturgies đã xuất bản", "select count(*) from public.liturgies", rows=[(2,)])
run("anon đọc liturgy_sections", "select count(*) from public.liturgy_sections", rows=[(5,)])
run("anon đọc schedules", "select count(*) from public.schedules", rows=[(4,)])
run("anon đọc posts", "select count(*) from public.posts", rows=[(1,)])
run("anon không thấy hồ sơ ai", "select count(*) from public.profiles", rows=[(0,)])
run("anon không đăng bài", "insert into public.posts (temple_id, title) values (%s, 'x')", (A1,), expect="error")
run("anon không tạo chùa", "insert into public.temples (slug, name) values ('hack', 'Hack')", expect="error")

# ---------- Người dùng thường ----------
as_(USER)
run("user thấy đúng 1 hồ sơ (của mình)", "select count(*) from public.profiles", rows=[(1,)])
run("user sửa hồ sơ", "update public.profiles set display_name='Phật tử A', avatar='woman_old', avatar_color='lam'", rowcount=1)
run("tên hiển thị > 30 ký tự bị chặn", "update public.profiles set display_name=%s", ("x" * 31,), expect="error", err_contains="check")
run("màu áo ngoài danh sách bị chặn", "update public.profiles set avatar_color='hong'", expect="error", err_contains="check")
run("user không sửa hồ sơ người khác", "update public.profiles set display_name='bad' where id=%s", (OTHER,), rowcount=0)
run("user theo dõi chùa", "insert into public.follows (user_id, temple_id) values (%s, %s)", (USER, A1))
run("user không theo dõi hộ người khác", "insert into public.follows (user_id, temple_id) values (%s, %s)", (OTHER, A1), expect="error", err_contains="row-level security")
run("user thấy follow của mình", "select count(*) from public.follows", rows=[(1,)])
run("user gửi yêu cầu nhận chùa", "insert into public.temple_claims (temple_id, user_id, contact_name) values (%s, %s, 'Ban hộ tự')", (A2, USER))
run("user không gửi claim mạo tên", "insert into public.temple_claims (temple_id, user_id, contact_name) values (%s, %s, 'X')", (A2, OTHER), expect="error", err_contains="row-level security")
run("user gửi báo cáo", "insert into public.reports (reporter_id, target_type, target_id, reason) values (%s, 'temple', %s, 'sai thông tin')", (USER, A1))
run("user không đọc được báo cáo", "select count(*) from public.reports", rows=[(0,)])
run("không phải thành viên thì không đăng bài", "insert into public.posts (temple_id, author_id, title) values (%s, %s, 'x')", (A1, USER), expect="error", err_contains="row-level security")
run("không phải thành viên thì không sửa chùa", "update public.temples set name='Đổi tên' where id=%s", (A1,), rowcount=0)
run("không tự thêm mình làm owner", "insert into public.temple_members values (%s, %s, 'owner')", (A1, USER), expect="error", err_contains="row-level security")
run("user ghi nhận tham dự", "insert into public.attendances (user_id, temple_id, attended_on, seconds) values (%s, %s, '2026-11-18', 600)", (USER, A1))
run("không ghi nhận tham dự hộ người khác", "insert into public.attendances (user_id, temple_id, attended_on) values (%s, %s, '2026-11-18')", (OTHER, A1), expect="error", err_contains="row-level security")
run("user không trùng tham dự cùng ngày", "insert into public.attendances (user_id, temple_id, attended_on) values (%s, %s, '2026-11-18')", (USER, A1), expect="error", err_contains="unique")
as_(OTHER)
run("người khác không đọc tham dự của user", "select count(*) from public.attendances", rows=[(0,)])
run("nhưng xem được số người đã tham dự", "select public.attendance_count(%s, '2026-11-18')", (A1,), rows=[(1,)])
run("người khác không thấy follow của user", "select count(*) from public.follows", rows=[(0,)])
run("người khác không thấy claim của user", "select count(*) from public.temple_claims", rows=[(0,)])

# ---------- Chủ chùa đã xác minh (A1) ----------
as_(OWNER)
run("owner đăng bài", "insert into public.posts (temple_id, author_id, title) values (%s, %s, 'Thông báo')", (A1, OWNER))
run("owner không đăng bài mạo tác giả", "insert into public.posts (temple_id, author_id, title) values (%s, %s, 'x')", (A1, OTHER), expect="error", err_contains="row-level security")
run("bài có 6 ảnh bị chặn", "insert into public.posts (temple_id, author_id, title, images) values (%s, %s, 'x', %s)", (A1, OWNER, ["a", "b", "c", "d", "e", "f"]), expect="error", err_contains="check")
run("bài có 5 ảnh được", "insert into public.posts (temple_id, author_id, title, images) values (%s, %s, 'x', %s)", (A1, OWNER, ["a", "b", "c", "d", "e"]))
run("owner sửa thông tin chùa", "update public.temples set name='Chùa Demo An Lạc (sửa)' where id=%s", (A1,), rowcount=1)
run("owner không tự đổi trạng thái xác minh", "update public.temples set status='pending' where id=%s", (A1,), expect="error", err_contains="only app admins")
run("owner thêm editor", "insert into public.temple_members values (%s, %s, 'editor')", (A1, OTHER))
run("lịch hằng tuần hợp lệ", "insert into public.schedules (temple_id, title, recurrence, weekdays, start_time) values (%s, 'T', 'weekly', %s, '19:00')", (A1, [1, 3]))
run("lịch hằng tuần thiếu thứ bị chặn", "insert into public.schedules (temple_id, title, recurrence, start_time) values (%s, 'T', 'weekly', '19:00')", (A1,), expect="error", err_contains="check")
run("lịch hằng tuần thứ 7 bị chặn", "insert into public.schedules (temple_id, title, recurrence, weekdays, start_time) values (%s, 'T', 'weekly', %s, '19:00')", (A1, [7]), expect="error", err_contains="check")
run("lịch ngày âm hợp lệ", "insert into public.schedules (temple_id, title, recurrence, lunar_days, start_time) values (%s, 'T', 'lunar_day', %s, '10:00')", (A1, [1, 15]))
run("lịch ngày âm 31 bị chặn", "insert into public.schedules (temple_id, title, recurrence, lunar_days, start_time) values (%s, 'T', 'lunar_day', %s, '10:00')", (A1, [31]), expect="error", err_contains="check")
run("lịch ngày âm thiếu ngày bị chặn", "insert into public.schedules (temple_id, title, recurrence, start_time) values (%s, 'T', 'lunar_day', '10:00')", (A1,), expect="error", err_contains="check")
run("lễ hằng năm hợp lệ (15/7)", "insert into public.schedules (temple_id, title, recurrence, lunar_days, lunar_month, start_time) values (%s, 'Vu Lan', 'lunar_annual', %s, 7, '10:00')", (A1, [15]))
run("lễ hằng năm 2 ngày bị chặn", "insert into public.schedules (temple_id, title, recurrence, lunar_days, lunar_month, start_time) values (%s, 'x', 'lunar_annual', %s, 7, '10:00')", (A1, [14, 15]), expect="error", err_contains="check")
run("tháng âm 13 bị chặn", "insert into public.schedules (temple_id, title, recurrence, lunar_days, lunar_month, start_time) values (%s, 'x', 'lunar_annual', %s, 13, '10:00')", (A1, [15]), expect="error", err_contains="check")
run("sự kiện kết thúc trước khi bắt đầu bị chặn", "insert into public.events (temple_id, title, starts_at, ends_at) values (%s, 'x', '2026-12-01 10:00+00', '2026-12-01 09:00+00')", (A1,), expect="error", err_contains="check")
run("sự kiện hợp lệ", "insert into public.events (temple_id, title, starts_at, ends_at) values (%s, 'Khóa tu', '2026-12-01 10:00+00', '2026-12-01 12:00+00')", (A1,))
run("owner tạo buổi tụng", "insert into public.live_sessions (temple_id, title, starts_at, liturgy_id) values (%s, 'Tụng tối', now(), %s)", (A1, LIT_GLOBAL))
run("owner tạo kinh riêng (chưa xuất bản)", "insert into public.liturgies (slug, temple_id, title) values ('kinh-rieng-a1', %s, 'Kinh riêng')", (A1,))
run("owner không tạo kinh chung", "insert into public.liturgies (slug, temple_id, title, is_published) values ('kinh-chung-gia', null, 'Giả', true)", expect="error", err_contains="row-level security")
run("owner thấy kinh riêng chưa xuất bản", "select count(*) from public.liturgies where slug='kinh-rieng-a1'", rows=[(1,)])
run("owner thêm phần vào kinh riêng", "insert into public.liturgy_sections (liturgy_id, position, body) select id, 0, 'nội dung' from public.liturgies where slug='kinh-rieng-a1'")
run("owner không sửa kinh chung", "insert into public.liturgy_sections (liturgy_id, position, body) values (%s, 9, 'x')", (LIT_GLOBAL,), expect="error", err_contains="row-level security")
as_()
run("anon không thấy kinh riêng chưa xuất bản", "select count(*) from public.liturgies where slug='kinh-rieng-a1'", rows=[(0,)])

# ---------- Editor của chùa chưa xác minh (A2) ----------
as_(ED2)
run("editor chùa chưa xác minh không đăng bài", "insert into public.posts (temple_id, author_id, title) values (%s, %s, 'x')", (A2, ED2), expect="error", err_contains="row-level security")
run("nhưng sửa được lịch", "insert into public.schedules (temple_id, title, recurrence, start_time) values (%s, 'Hằng ngày', 'daily', '20:00')", (A2,))
run("và sửa được thông tin chùa", "update public.temples set description='Mô tả mới' where id=%s", (A2,), rowcount=1)
run("editor không tự xác minh chùa", "update public.temples set status='verified' where id=%s", (A2,), expect="error", err_contains="only app admins")

# ---------- Quản trị app ----------
as_(ADMIN, admin=True)
run("admin xác minh chùa A2", "update public.temples set status='verified' where id=%s", (A2,), rowcount=1)
run("admin đọc báo cáo", "select count(*) from public.reports", rows=[(1,)])
run("admin duyệt claim", "update public.temple_claims set status='approved' where user_id=%s", (USER,), rowcount=1)
run("admin tạo chùa mới", "insert into public.temples (slug, name) values ('chua-moi', 'Chùa mới')")
run("admin từ chối chùa A3", "update public.temples set status='rejected' where id=%s", (A3,), rowcount=1)
as_(ED2)
run("sau khi xác minh, editor A2 đăng được bài", "insert into public.posts (temple_id, author_id, title) values (%s, %s, 'Bài đầu')", (A2, ED2))
as_()
run("chùa bị từ chối bị ẩn với khách", "select count(*) from public.temples", rows=[(3,)])  # A1, A2, chua-moi

# ---------- Ngữ cảnh không có người dùng (SQL editor / service role) ----------
as_super()
run("SQL editor đổi được trạng thái", "update public.temples set status='pending' where id=%s", (A3,), rowcount=1)

# ---------- Xóa tài khoản: dữ liệu cá nhân bị xóa theo ----------
run("xóa tài khoản user", "delete from auth.users where id=%s", (USER,), rowcount=1)
run("hồ sơ bị xóa theo", "select count(*) from public.profiles where id=%s", (USER,), rows=[(0,)])
run("follow bị xóa theo", "select count(*) from public.follows where user_id=%s", (USER,), rows=[(0,)])
run("tham dự bị xóa theo", "select count(*) from public.attendances where user_id=%s", (USER,), rows=[(0,)])
run("báo cáo còn lại nhưng ẩn danh người gửi", "select count(*) from public.reports where reporter_id is null", rows=[(1,)])

conn.rollback()
print(f"\nĐạt: {passed}  Lỗi: {len(failed)}")
sys.exit(1 if failed else 0)
