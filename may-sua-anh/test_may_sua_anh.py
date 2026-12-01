"""Bài thử máy sửa ảnh (không cần mạng, không cần Supabase thật).  Chạy:  python3 -m unittest -v"""
from __future__ import annotations

import io
import json
import threading
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer

from PIL import Image

from bo_sua import AnhHong, BoSuaTam, bang_keo_sang, nap_bo_sua
from may_sua_anh import MaySuaAnh, bao_qua_may_chu_nhac
from supabase_api import LoiApi, LoiMang, SupabaseApi

UID = "11111111-1111-1111-1111-111111111111"


def anh_jpeg(w=90, h=120, mau=(120, 110, 100), tuong_phan=10) -> bytes:
    """Ảnh mờ, tương phản thấp (như ảnh thờ chụp lại bị loá)."""
    im = Image.new("RGB", (w, h), mau)
    for x in range(w):
        for y in range(h // 2):
            im.putpixel((x, y), tuple(c + tuong_phan for c in mau))
    ra = io.BytesIO()
    im.save(ra, "JPEG", quality=90)
    return ra.getvalue()


class ApiGia:
    """Supabase giả: hàng đợi trong bộ nhớ, ghi lại các lần gọi."""

    def __init__(self, viec=None, anh=None):
        self.viec = list(viec or [])
        self.anh = dict(anh or {})
        self.goi = []
        self.xong_tra = True
        self.loi_tai = None
        self.loi_gui = None
        self.can_don = []

    def nhan_viec(self, may, phien_ban=None):
        self.goi.append(("nhan", may))
        self.phien_ban = phien_ban
        return self.viec.pop(0) if self.viec else None

    def tai_ve(self, ten):
        self.goi.append(("tai", ten))
        if self.loi_tai:
            raise self.loi_tai
        if ten not in self.anh:
            raise LoiApi(404, "not found")
        return self.anh[ten]

    def gui_len(self, ten, du_lieu):
        self.goi.append(("gui", ten))
        if self.loi_gui:
            raise self.loi_gui
        self.anh[ten] = du_lieu

    def xong_viec(self, vid, duong):
        self.goi.append(("xong", vid, duong))
        return self.xong_tra

    def loi_viec(self, vid, loi, thu_lai=True):
        self.goi.append(("loi", vid, loi, thu_lai))
        return "cho" if thu_lai else "loi"

    def xoa(self, ten):
        self.goi.append(("xoa", tuple(ten)))
        for t in ten:
            self.anh.pop(t, None)

    def viec_can_don(self, gioi_han=50):
        ds, self.can_don = self.can_don[:gioi_han], self.can_don[gioi_han:]
        return ds

    def da_don(self, ids):
        self.goi.append(("da_don", tuple(ids)))
        return len(ids)


class BoGia(BoSuaTam):
    def __init__(self):
        self.lan_tai = 0
        self.lan_nha = 0

    def tai(self):
        self.lan_tai += 1

    def nha(self):
        self.lan_nha += 1


class DongHo:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


def viec(vid="v1", bao=None, anh_tho="a1"):
    return {"id": vid, "user_id": UID, "anh_goc": f"{UID}/{vid}/goc.jpg", "bao_toi": bao, "anh_tho": anh_tho}


class ThuBoSua(unittest.TestCase):
    def test_lam_ro_giu_co_anh_ra_jpeg(self):
        vao = anh_jpeg()
        ra = BoSuaTam().sua(vao)
        im = Image.open(io.BytesIO(ra))
        self.assertEqual(im.format, "JPEG")
        self.assertEqual(im.size, (90, 120))
        # tương phản tăng: khoảng sáng tối rộng ra
        lo, hi = Image.open(io.BytesIO(vao)).convert("L").getextrema()
        lo2, hi2 = im.convert("L").getextrema()
        self.assertGreater(hi2 - lo2, hi - lo)

    def test_giu_nguyen_mau(self):
        # ảnh ngả nâu, tương phản thấp (như ảnh thờ cũ bị phai): làm xong không được ngả cam / đổi màu
        im = Image.new("RGB", (300, 400), (150, 140, 130))
        for x in range(90, 210):
            for y in range(80, 220):
                im.putpixel((x, y), (165, 150, 140))
        ra = io.BytesIO()
        im.save(ra, "JPEG", quality=90)
        sau = Image.open(io.BytesIO(BoSuaTam().sua(ra.getvalue()))).convert("RGB")
        for diem in [(20, 20), (150, 150)]:
            r0, g0, b0 = im.getpixel(diem)
            r1, g1, b1 = sau.getpixel(diem)
            self.assertLessEqual(abs((r1 - g1) - (r0 - g0)), 6, diem)
            self.assertLessEqual(abs((g1 - b1) - (g0 - b0)), 6, diem)
        # có kéo sáng tối, nhưng không quá 1.8 lần
        lech0 = sum(im.getpixel((150, 150))) - sum(im.getpixel((20, 20)))
        lech1 = sum(sau.getpixel((150, 150))) - sum(sau.getpixel((20, 20)))
        self.assertGreater(lech1, lech0 * 1.4)
        self.assertLess(lech1, lech0 * 2.1)

    def test_bang_keo_sang(self):
        # ảnh đã đủ tương phản thì gần như để nguyên
        self.assertTrue(all(abs(v - i) <= 3 for i, v in enumerate(bang_keo_sang([1] * 256))))
        # ảnh một màu: để nguyên
        h = [0] * 256
        h[100] = 50
        self.assertEqual(bang_keo_sang(h), list(range(256)))
        # ảnh phai, sáng quá (180..220): kéo rộng ra và sẫm lại
        h = [0] * 256
        for v in range(180, 221):
            h[v] = 10
        b = bang_keo_sang(h)
        self.assertEqual(b, sorted(b))
        self.assertLess(b[200], 200)
        self.assertGreater(b[220] - b[180], 40 * 1.7)
        self.assertTrue(all(0 <= v <= 255 for v in b))

    def test_xoay_dung_chieu_theo_exif(self):
        im = Image.new("RGB", (120, 90), (200, 100, 50))
        exif = im.getexif()
        exif[0x0112] = 6  # chụp dọc, lưu ngang
        ra = io.BytesIO()
        im.save(ra, "JPEG", exif=exif)
        self.assertEqual(Image.open(io.BytesIO(BoSuaTam().sua(ra.getvalue()))).size, (90, 120))

    def test_anh_hong(self):
        with self.assertRaises(AnhHong):
            BoSuaTam().sua(b"khong phai anh")

    def test_nap_bo_sua_theo_ten(self):
        self.assertIsInstance(nap_bo_sua("bo_sua:BoSuaTam"), BoSuaTam)
        with self.assertRaises(ValueError):
            nap_bo_sua("bo_sua")


class ThuMaySuaAnh(unittest.TestCase):
    def tao(self, api, bao=None):
        self.dh = DongHo()
        self.bo = BoGia()
        return MaySuaAnh(api, self.bo, "may-thu", bao=bao, nha_sau=600, dong_ho=self.dh)

    def test_lam_mot_viec_tron_ven(self):
        da_bao = []
        api = ApiGia([viec(bao="https://fcm.googleapis.com/fcm/send/x")], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        may = self.tao(api, bao=lambda v: da_bao.append(v["id"]) or True)
        self.assertTrue(may.mot_vong())
        self.assertIn(("xong", "v1", f"{UID}/v1/xong.jpg"), api.goi)
        self.assertEqual(Image.open(io.BytesIO(api.anh[f"{UID}/v1/xong.jpg"])).format, "JPEG")
        self.assertEqual(da_bao, ["v1"])
        self.assertEqual(self.bo.lan_tai, 1)
        self.assertEqual(api.phien_ban, "1.0 tam-1")  # bảng may_sua_anh biết máy đang chạy bộ sửa nào
        self.assertFalse(may.mot_vong())  # hết việc

    def test_khong_dia_chi_bao_thi_khong_bao(self):
        da_bao = []
        api = ApiGia([viec()], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        self.tao(api, bao=lambda v: da_bao.append(v)).mot_vong()
        self.assertEqual(da_bao, [])

    def test_anh_hong_bao_loi_khong_thu_lai(self):
        api = ApiGia([viec()], {f"{UID}/v1/goc.jpg": b"hong"})
        self.tao(api).mot_vong()
        loi = [g for g in api.goi if g[0] == "loi"]
        self.assertEqual(len(loi), 1)
        self.assertFalse(loi[0][3])
        self.assertNotIn("gui", [g[0] for g in api.goi])

    def test_mat_anh_goc(self):
        api = ApiGia([viec()], {})
        self.tao(api).mot_vong()
        self.assertEqual([g for g in api.goi if g[0] == "loi"][0][3], False)

    def test_mat_mang_khi_tai_thi_thu_lai(self):
        api = ApiGia([viec()], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        api.loi_tai = LoiMang("timeout")
        self.tao(api).mot_vong()
        self.assertEqual([g for g in api.goi if g[0] == "loi"][0][3], True)

    def test_bo_sua_loi_la_thi_thu_lai(self):
        class BoLoi(BoGia):
            def sua(self, du_lieu):
                raise RuntimeError("CUDA out of memory")

        api = ApiGia([viec()], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        may = MaySuaAnh(api, BoLoi(), "may-thu", dong_ho=DongHo())
        may.mot_vong()
        self.assertEqual([g for g in api.goi if g[0] == "loi"][0][3], True)

    def test_gui_ket_qua_loi_thi_thu_lai(self):
        api = ApiGia([viec()], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        api.loi_gui = LoiApi(500, "x")
        self.tao(api).mot_vong()
        self.assertEqual([g for g in api.goi if g[0] == "loi"][0][3], True)
        self.assertNotIn("xong", [g[0] for g in api.goi])

    def test_viec_khong_con_thi_xoa_anh_vua_gui(self):
        api = ApiGia([viec()], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        api.xong_tra = False
        self.assertEqual(self.tao(api).lam(viec()), "mat")
        self.assertIn(("xoa", (f"{UID}/v1/xong.jpg",)), api.goi)
        self.assertNotIn(f"{UID}/v1/xong.jpg", api.anh)

    def test_ranh_lau_thi_nha_mo_hinh_co_viec_thi_nap_lai(self):
        api = ApiGia([viec("v1")], {f"{UID}/v1/goc.jpg": anh_jpeg(), f"{UID}/v2/goc.jpg": anh_jpeg()})
        may = self.tao(api)
        may.mot_vong()
        self.assertEqual((self.bo.lan_tai, self.bo.lan_nha), (1, 0))
        self.dh.t += 300
        may.mot_vong()
        self.assertEqual(self.bo.lan_nha, 0)  # mới rảnh 5 phút
        self.assertEqual(may.nhip_hien_tai(), 5)
        self.dh.t += 301
        may.mot_vong()
        self.assertEqual(self.bo.lan_nha, 1)  # rảnh hơn 10 phút: nhả
        self.assertEqual(may.nhip_hien_tai(), 15)
        may.mot_vong()
        self.assertEqual(self.bo.lan_nha, 1)  # không nhả hai lần
        api.viec.append(viec("v2"))
        may.mot_vong()
        self.assertEqual(self.bo.lan_tai, 2)  # có việc: nạp lại

    def test_don_kho(self):
        api = ApiGia()
        api.can_don = [
            {"id": "a", "anh_goc": "u/a/goc.jpg", "anh_xong": "u/a/xong.jpg"},
            {"id": "b", "anh_goc": "u/b/goc.jpg", "anh_xong": None},
        ]
        may = self.tao(api)
        self.assertEqual(may.don_kho(), 2)
        self.assertIn(("xoa", ("u/a/goc.jpg", "u/a/xong.jpg", "u/b/goc.jpg")), api.goi)
        self.assertIn(("da_don", ("a", "b")), api.goi)

    def test_don_kho_moi_10_phut(self):
        api = ApiGia()
        may = self.tao(api)
        api.can_don = [{"id": "a", "anh_goc": "x", "anh_xong": None}]
        may.mot_vong()
        self.assertIn(("da_don", ("a",)), api.goi)
        api.can_don = [{"id": "b", "anh_goc": "y", "anh_xong": None}]
        self.dh.t += 60
        may.mot_vong()
        self.assertNotIn(("da_don", ("b",)), api.goi)
        self.dh.t += 600
        may.mot_vong()
        self.assertIn(("da_don", ("b",)), api.goi)

    def test_dung_khi_co_hieu(self):
        api = ApiGia()
        may = self.tao(api)
        dung = threading.Event()
        dung.set()
        may.chay(dung)  # không treo


class MayChuGia(BaseHTTPRequestHandler):
    """Máy chủ HTTP giả để thử đúng địa chỉ, đầu thư, thân thư SupabaseApi gửi đi."""

    nhan = []

    def _ghi(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else b""
        MayChuGia.nhan.append((self.command, self.path, {k.lower(): v for k, v in self.headers.items()}, body))
        if self.path.startswith("/rest/v1/rpc/nhan_viec_sua_anh"):
            tra = json.dumps([{"id": "v1"}]).encode()
        elif self.path.startswith("/rest/v1/rpc/xong_viec_sua_anh"):
            tra = b"true"
        elif self.path.startswith("/storage/v1/object/sua-anh/") and self.command == "GET":
            tra = b"ANH"
        elif self.path == "/rest/v1/rpc/loi":
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b'{"message":"het_luot"}')
            return
        else:
            tra = b"{}"
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(tra)))
        self.end_headers()
        self.wfile.write(tra)

    do_GET = do_POST = do_DELETE = _ghi

    def log_message(self, *a):
        pass


class ThuSupabaseApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.srv = HTTPServer(("127.0.0.1", 0), MayChuGia)
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.srv.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()

    def setUp(self):
        MayChuGia.nhan.clear()

    def test_goi_ham_va_kho(self):
        api = SupabaseApi(self.url, "sb_secret_abc")
        self.assertEqual(api.nhan_viec("may-1", "1.0"), {"id": "v1"})
        m, p, h, b = MayChuGia.nhan[-1]
        self.assertEqual((m, p), ("POST", "/rest/v1/rpc/nhan_viec_sua_anh"))
        self.assertEqual(h["apikey"], "sb_secret_abc")
        self.assertEqual(h["authorization"], "Bearer sb_secret_abc")  # giống hệt apikey: Supabase nhận
        self.assertEqual(json.loads(b), {"p_may": "may-1", "p_phien_ban": "1.0"})
        self.assertTrue(api.xong_viec("v1", f"{UID}/v1/xong.jpg"))
        self.assertEqual(api.tai_ve(f"{UID}/v1/goc.jpg"), b"ANH")
        self.assertEqual(MayChuGia.nhan[-1][1], f"/storage/v1/object/sua-anh/{UID}/v1/goc.jpg")
        api.gui_len(f"{UID}/v1/xong.jpg", b"JPEG")
        m, p, h, b = MayChuGia.nhan[-1]
        self.assertEqual((m, p, b), ("POST", f"/storage/v1/object/sua-anh/{UID}/v1/xong.jpg", b"JPEG"))
        self.assertEqual(h["x-upsert"], "true")
        self.assertEqual(h["content-type"], "image/jpeg")
        api.xoa(["a/b/goc.jpg", "a/b/xong.jpg"])
        m, p, h, b = MayChuGia.nhan[-1]
        self.assertEqual((m, p), ("DELETE", "/storage/v1/object/sua-anh"))
        self.assertEqual(json.loads(b), {"prefixes": ["a/b/goc.jpg", "a/b/xong.jpg"]})

    def test_loi_http_va_mat_mang(self):
        api = SupabaseApi(self.url, "k")
        with self.assertRaises(LoiApi) as cm:
            api.rpc("loi")
        self.assertEqual(cm.exception.ma, 400)
        with self.assertRaises(LoiMang):
            SupabaseApi("http://127.0.0.1:9", "k", cho_giay=2).rpc("x")

    def test_bao_qua_may_chu_nhac(self):
        bao = bao_qua_may_chu_nhac(self.url, "khoa-may")
        self.assertTrue(bao({"bao_toi": "https://web.push.apple.com/Q1", "anh_tho": "a 1"}))
        m, p, h, b = MayChuGia.nhan[-1]
        self.assertEqual((m, p), ("POST", "/api/nhac/bao"))
        self.assertEqual(h["authorization"], "Bearer khoa-may")
        d = json.loads(b)
        self.assertEqual(d["endpoint"], "https://web.push.apple.com/Q1")
        self.assertEqual(d["url"], "/ban-tho?lamRo=a%201")
        self.assertFalse(bao_qua_may_chu_nhac("http://127.0.0.1:9", "k", cho_giay=2)({"bao_toi": "https://x", "anh_tho": None}))


if __name__ == "__main__":
    unittest.main()
