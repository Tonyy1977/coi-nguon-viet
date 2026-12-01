"""Bài thử máy sửa ảnh (không cần mạng, không cần Supabase thật).  Chạy:  python3 -m unittest -v"""
from __future__ import annotations

import io
import json
import os
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

from PIL import Image

from bo_qwen import (CACH_SO, LENH_CU, LENH_DEN_TRANG, LENH_DEP_DEN_TRANG, LENH_DEP_MAU, LENH_MAU, LENH_TRANH, LENH_TRANH_DEN_TRANG, BoQwen, co_anh_ra,
                     do_lech_mau, doc_card, ghep_luoi, la_den_trang, la_het_bo_nho, so_sanh, thieu_mo_hinh)
from bo_sua import AnhHong, BoSuaTam, TamNghi, bang_keo_sang, nap_bo_sua
from may_sua_anh import MaySuaAnh, bao_qua_may_chu_nhac, tao_bo_ai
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

    def nhan_viec(self, may, phien_ban=None, loai=None):
        """Như máy chủ thật: việc cũ nhất trong các loại máy nhận (không gửi loại thì chỉ làm sáng)."""
        self.goi.append(("nhan", may))
        self.phien_ban = phien_ban
        self.loai = loai
        nhan = loai if loai is not None else ["lam_sang"]
        for i, v in enumerate(self.viec):
            if v.get("loai", "lam_sang") in nhan:
                return self.viec.pop(i)
        return None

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

    def loi_viec(self, vid, loi, thu_lai=True, khong_tinh=False):
        self.goi.append(("loi", vid, loi, thu_lai, khong_tinh))
        return "cho" if thu_lai else "loi"

    def bao_song(self, may):
        self.goi.append(("song", may))
        if getattr(self, "loi_song", None):
            raise self.loi_song
        return True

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


def viec(vid="v1", bao=None, anh_tho="a1", loai="lam_sang"):
    return {"id": vid, "user_id": UID, "anh_goc": f"{UID}/{vid}/goc.jpg", "bao_toi": bao, "anh_tho": anh_tho, "loai": loai}


class BoAiGia:
    """Bộ sửa AI giả: trả ảnh đỏ cho dễ nhận ra."""

    ten = "ai-gia"

    def __init__(self, san=True, loi=None):
        self.san = san
        self.loi = loi
        self.lan_sua = 0
        self.lan_tai = 0

    def san_sang(self):
        return self.san

    def vi_sao_nghi(self):
        return "" if self.san else "thử tạm nghỉ"

    def tai(self):
        self.lan_tai += 1

    def nha(self):
        pass

    def sua(self, du_lieu):
        self.lan_sua += 1
        if self.loi:
            raise self.loi
        ra = io.BytesIO()
        Image.new("RGB", (90, 120), (200, 0, 0)).save(ra, "JPEG")
        return ra.getvalue()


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
        self.assertEqual(api.phien_ban, "1.3 tam-1")  # bảng may_sua_anh biết máy đang chạy bộ sửa nào
        self.assertEqual(api.loai, ["lam_sang"])  # không có bộ AI: chỉ nhận làm sáng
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

    # ---------- hai loại việc ----------
    def test_co_bo_ai_nhan_ca_hai_loai_chia_dung_bo(self):
        anh = {f"{UID}/v1/goc.jpg": anh_jpeg(), f"{UID}/v2/goc.jpg": anh_jpeg()}
        api = ApiGia([viec("v1", loai="sua_ai"), viec("v2", loai="lam_sang")], anh)
        ai = BoAiGia()
        may = MaySuaAnh(api, BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=ai)
        self.assertTrue(may.mot_vong())
        self.assertEqual(api.loai, ["lam_sang", "sua_ai"])
        self.assertEqual(api.phien_ban, "1.3 tam-1+ai-gia")
        self.assertEqual(ai.lan_sua, 1)
        self.assertEqual(Image.open(io.BytesIO(api.anh[f"{UID}/v1/xong.jpg"])).getpixel((45, 60))[0] > 150, True)
        self.assertTrue(may.mot_vong())
        self.assertEqual(ai.lan_sua, 1)  # việc làm sáng không đi qua bộ AI
        self.assertIn(("xong", "v2", f"{UID}/v2/xong.jpg"), api.goi)

    def test_bo_ai_tam_nghi_thi_chi_nhan_lam_sang(self):
        api = ApiGia([viec("v1", loai="sua_ai")], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        may = MaySuaAnh(api, BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=BoAiGia(san=False))
        self.assertFalse(may.mot_vong())
        self.assertEqual(api.loai, ["lam_sang"])
        self.assertEqual(len(api.viec), 1)  # việc sửa AI vẫn nằm chờ

    def test_khong_co_bo_ai_khong_lay_viec_sua_ai(self):
        api = ApiGia([viec("v1", loai="sua_ai")], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        self.assertFalse(self.tao(api).mot_vong())
        self.assertEqual(len(api.viec), 1)

    def test_bo_ai_khong_co_san_sang_thi_luon_nhan(self):
        api = ApiGia([viec("v1", loai="sua_ai")], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        may = MaySuaAnh(api, BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=BoSuaTam())
        self.assertTrue(may.mot_vong())
        self.assertEqual(api.loai, ["lam_sang", "sua_ai"])
        self.assertIn(("xong", "v1", f"{UID}/v1/xong.jpg"), api.goi)

    def test_tam_nghi_tra_viec_ve_hang_cho_khong_tinh_lan_thu(self):
        api = ApiGia([viec("v1", loai="sua_ai")], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        may = MaySuaAnh(api, BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=BoAiGia(loi=TamNghi("card hết bộ nhớ")))
        may.mot_vong()
        loi = [g for g in api.goi if g[0] == "loi"]
        self.assertEqual(len(loi), 1)
        self.assertTrue(loi[0][3])  # thử lại
        self.assertTrue(loi[0][4])  # vì máy, không phải vì ảnh: không tính lần thử
        self.assertNotIn("xong", [g[0] for g in api.goi])

    def test_tao_bo_ai_theo_env(self):
        self.assertIsInstance(tao_bo_ai({}), BoQwen)  # mặc định: Qwen trên card (tự báo chưa sẵn sàng nếu chưa cài)
        self.assertIsNone(tao_bo_ai({"BO_AI": "tat"}))
        self.assertIsNone(tao_bo_ai({"BO_AI": "Tắt"}))
        with self.assertLogs("may-sua-anh", "WARNING") as cm:
            self.assertIsInstance(tao_bo_ai({"BO_AI": "bo_sua:BoSuaTam", "RUNWARE_API_KEY": "k"}), BoSuaTam)
        self.assertIn("RUNWARE_API_KEY", cm.output[0])  # Runware đã bỏ: nhắc xoá khoá cũ
        with self.assertLogs("may-sua-anh", "ERROR"):
            self.assertIsNone(tao_bo_ai({"BO_AI": "khong_co_file:Lop"}))  # cấu hình sai: vẫn làm sáng

    def test_ly_do_nghi_khong_ghi_lap(self):
        class BoNghi(BoAiGia):
            ly_do = "card đang bận: còn trống 10.1 GB"

            def vi_sao_nghi(self):
                return self.ly_do

        ai = BoNghi(san=False)
        dh = DongHo()
        may = MaySuaAnh(ApiGia(), BoGia(), "may-thu", dong_ho=dh, bo_ai=ai)
        with self.assertLogs("may-sua-anh", "WARNING") as cm:
            may.loai_nhan()
            ai.ly_do = "card đang bận: còn trống 9.8 GB"  # chỉ số GB đổi: không ghi lại
            may.loai_nhan()
            ai.ly_do = "chưa tải mô hình: chạy  hf download x"  # đổi lý do: ghi
            may.loai_nhan()
            dh.t += 1800  # còn nghỉ: nửa giờ nhắc lại
            may.loai_nhan()
        self.assertEqual(len(cm.output), 3, cm.output)

    # ---------- việc lâu: báo máy còn chạy, máy tắt thì thôi ----------
    def test_viec_lau_van_bao_may_con_chay(self):
        class BoCham(BoAiGia):
            def sua(self, du_lieu):
                time.sleep(0.35)
                return super().sua(du_lieu)

        api = ApiGia([viec("v1", loai="sua_ai")], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        may = MaySuaAnh(api, BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=BoCham(), nhip_song=0.1)
        self.assertTrue(may.mot_vong())
        song = [g for g in api.goi if g[0] == "song"]
        self.assertGreaterEqual(len(song), 2)
        self.assertEqual(song[0], ("song", "may-thu"))
        self.assertIn(("xong", "v1", f"{UID}/v1/xong.jpg"), api.goi)
        time.sleep(0.25)
        self.assertEqual(len([g for g in api.goi if g[0] == "song"]), len(song))  # xong việc thì thôi báo

    def test_bao_song_loi_thi_viec_van_xong(self):
        class BoCham(BoAiGia):
            def sua(self, du_lieu):
                time.sleep(0.25)
                return super().sua(du_lieu)

        api = ApiGia([viec("v1", loai="sua_ai")], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        api.loi_song = LoiApi(404, "Could not find the function")  # máy chủ chưa chạy 0006
        may = MaySuaAnh(api, BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=BoCham(), nhip_song=0.05)
        may.mot_vong()
        self.assertIn(("xong", "v1", f"{UID}/v1/xong.jpg"), api.goi)

    def test_viec_nhanh_khong_bao_them(self):
        api = ApiGia([viec()], {f"{UID}/v1/goc.jpg": anh_jpeg()})
        self.tao(api).mot_vong()
        self.assertNotIn("song", [g[0] for g in api.goi])

    def test_may_chay_dua_hieu_dung_cho_bo_ai(self):
        ai = BoQwen(env={}, nap_pipe=lambda bo: None)
        may = MaySuaAnh(ApiGia(), BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=ai)
        dung = threading.Event()
        dung.set()
        may.chay(dung)
        self.assertIs(ai.dung, dung)


# ---------- Sửa ảnh AI trên card (bo_qwen.py), với mô hình giả ----------
class OutOfMemoryError(RuntimeError):
    """Như torch.cuda.OutOfMemoryError (bo_qwen nhận ra theo tên, không cần torch)."""


class PipeGia:
    """Giả QwenImageEditPlusPipeline: ghi lại đối số, gọi callback mỗi bước như diffusers, trả ảnh xanh đúng cỡ xin."""

    def __init__(self, loi=None, dong_ho=None, giay_moi_buoc=0.0, guidance_embeds=False):
        self.loi = loi
        self.dong_ho = dong_ho
        self.giay_moi_buoc = giay_moi_buoc
        self.goi = []
        self.transformer = type("T", (), {"config": type("C", (), {"guidance_embeds": guidance_embeds})()})()

    def __call__(self, **kw):
        self.goi.append(kw)
        if self.loi:
            raise self.loi
        for i in range(kw["num_inference_steps"]):
            if self.dong_ho is not None:
                self.dong_ho.t += self.giay_moi_buoc
            ra = kw["callback_on_step_end"](self, i, 1000 - i, {"latents": "L"})
            assert ra == {"latents": "L"}
        anh = Image.new("RGB", (kw["width"], kw["height"]), (10, 200, 10))
        return type("Ra", (), {"images": [anh]})()


class ThuBoQwen(unittest.TestCase):
    def setUp(self):
        self.dh = DongHo()
        self.card = (46.5, 48.0)
        self.ram = 120.0
        self.thieu_tv = []
        self.thieu_mh = ""
        self.pipe = PipeGia(dong_ho=self.dh)
        self.lan_nap = 0
        self.loi_nap = None

    def nap(self, bo):
        self.lan_nap += 1
        if self.loi_nap:
            raise self.loi_nap
        return self.pipe

    def bo(self, **env):
        return BoQwen(env=env, nap_pipe=self.nap, doc_card=lambda so: self.card, doc_ram=lambda: self.ram,
                      thieu_thu_vien=lambda: self.thieu_tv, thieu_mo_hinh=lambda m: self.thieu_mh,
                      tao_seed=lambda s: ("seed", s), dong_ho=self.dh)

    def test_co_anh_ra(self):
        self.assertEqual(co_anh_ra(900, 1200), (896, 1184))    # ảnh thờ 3:4 app gửi lên (như diffusers tự tính)
        self.assertEqual(co_anh_ra(1200, 900), (1184, 896))
        self.assertEqual(co_anh_ra(500, 500), (1024, 1024))
        self.assertEqual(co_anh_ra(300, 1200), (512, 2048))
        for w, h in ((901, 1203), (640, 480), (3000, 4000), (37, 50), (100, 5000)):
            a, b = co_anh_ra(w, h)
            self.assertTrue(a % 32 == 0 and b % 32 == 0 and 256 <= a <= 2048 and 256 <= b <= 2048, (w, h, a, b))
        with self.assertRaises(ValueError):
            co_anh_ra(0, 10)

    def test_cau_hinh(self):
        bo = self.bo()
        self.assertEqual((bo.mo_hinh, bo.cach, bo.buoc, bo.cfg, bo.so_card, bo.can_gb, bo.toi_da_giay),
                         ("Qwen/Qwen-Image-Edit-2511", "fp8", 30, 4.0, 0, 40.0, 600.0))
        self.assertEqual(bo.ten, "qwen-image-edit-2511-fp8")  # hiện trong bảng may_sua_anh
        bo = self.bo(QWEN_CACH="BF16", QWEN_BUOC="40", QWEN_CFG="3.5", QWEN_CARD="1", QWEN_TOI_DA_PHUT="15",
                     QWEN_MO_HINH="/data/mo-hinh/Qwen-Image-Edit-2511/")
        self.assertEqual((bo.cach, bo.buoc, bo.cfg, bo.so_card, bo.can_gb, bo.toi_da_giay), ("bf16", 40, 3.5, 1, 44.0, 900.0))
        self.assertEqual(bo.ten, "qwen-image-edit-2511-bf16")
        self.assertEqual(self.bo(QWEN_CAN_GB="30").can_gb, 30.0)
        for sai in ({"QWEN_CACH": "int4"}, {"QWEN_BUOC": "0"}, {"QWEN_CFG": "50"}, {"QWEN_BUOC": "ba"}):
            with self.assertRaises(ValueError, msg=sai):
                self.bo(**sai)

    def test_san_sang_theo_dieu_kien(self):
        bo = self.bo()
        self.assertTrue(bo.san_sang())
        self.assertEqual(self.lan_nap, 0)  # chỉ xem, chưa nạp
        cases = [
            ("thieu_tv", ["torch", "diffusers"], "chưa cài torch, diffusers: pip install -r requirements-ai.txt"),
            ("thieu_mh", "chưa tải mô hình: chạy  hf download Qwen/Qwen-Image-Edit-2511", "chưa tải mô hình"),
            ("card", None, "nvidia-smi"),
            ("card", (10.2, 48.0), "card đang bận: còn trống 10.2 / 48 GB, cần 40 GB"),
            ("ram", 12.0, "RAM máy còn trống 12 GB, cần khoảng 18 GB"),
        ]
        for ten, gia_tri, chu in cases:
            self.setUp()
            setattr(self, ten, gia_tri)
            bo = self.bo()
            self.assertFalse(bo.san_sang(), ten)
            self.assertIn(chu, bo.vi_sao_nghi(), ten)
        self.setUp()
        self.ram = 40.0
        bo = self.bo(QWEN_CACH="bf16")
        self.assertIn("hay dùng QWEN_CACH=fp8", bo.vi_sao_nghi())  # bf16 cần dư khoảng 58 GB RAM

    def test_nho_ket_qua_30_giay(self):
        bo = self.bo()
        self.card = (5.0, 48.0)
        self.assertIn("card đang bận", bo.vi_sao_nghi())
        self.card = (46.0, 48.0)
        self.dh.t += 10
        self.assertFalse(bo.san_sang())  # chưa tới 30 giây: chưa xem lại
        self.dh.t += 25
        self.assertTrue(bo.san_sang())

    def test_da_nap_thi_khong_xem_card(self):
        bo = self.bo()
        bo.tai()
        self.card = (3.0, 48.0)  # mô hình của chính mình đang giữ card
        self.dh.t += 60
        self.assertTrue(bo.san_sang())
        bo.tai()
        self.assertEqual(self.lan_nap, 1)  # nạp rồi thì thôi

    def test_sua_goi_dung_mo_hinh_tra_dung_co(self):
        bo = self.bo()
        ra = bo.sua(anh_jpeg(900, 1200))
        im = Image.open(io.BytesIO(ra))
        self.assertEqual((im.format, im.size), ("JPEG", (900, 1200)))  # trả đúng cỡ ảnh gốc
        self.assertGreater(im.getpixel((450, 600))[1], 150)            # là ảnh mô hình vẽ
        self.assertEqual(self.lan_nap, 1)                               # chưa nạp thì tự nạp
        kw = self.pipe.goi[0]
        self.assertEqual(len(kw["image"]), 1)
        self.assertEqual((kw["image"][0].mode, kw["image"][0].size), ("RGB", (900, 1200)))
        # ảnh thử là ảnh một tông màu: đen trắng, giữ đen trắng
        self.assertEqual((kw["prompt"], kw["negative_prompt"]), (LENH_DEN_TRANG, LENH_TRANH_DEN_TRANG))
        self.assertEqual((kw["true_cfg_scale"], kw["num_inference_steps"], kw["width"], kw["height"]), (4.0, 30, 896, 1184))
        self.assertEqual((kw["num_images_per_prompt"], kw["generator"], kw["output_type"]), (1, ("seed", 0), "pil"))
        self.assertNotIn("guidance_scale", kw)  # mô hình không chưng cất guidance: không gửi (diffusers chỉ cảnh báo)

    def test_lenh_moi_bao_xoa_dom_khong_con_dan_giu_nguyen_moi_thu(self):
        # lệnh cũ dặn "không thêm bớt gì" nên mô hình để nguyên đốm trắng trên mặt (ảnh Khoa thử 30/11/2026)
        self.assertIn("Do not add or remove anything", LENH_CU)
        for lenh in (LENH_DEN_TRANG, LENH_MAU, LENH_DEP_DEN_TRANG, LENH_DEP_MAU):
            self.assertNotIn("Do not add or remove", lenh)
            self.assertNotIn("exactly the same", lenh)
            for chu in ("dust", "white specks", "scratches", "stains"):
                self.assertIn(chu, lenh)
        self.assertIn("keep it black and white", LENH_DEN_TRANG)
        self.assertIn("keep the original colors", LENH_MAU)
        for chu in ("dust", "white specks", "scratches", "noise", "different person"):
            self.assertIn(chu, LENH_TRANH)  # true CFG đẩy ảnh ra xa các thứ trong lệnh tránh
        self.assertNotIn("colorized", LENH_TRANH)
        self.assertIn("colorized", LENH_TRANH_DEN_TRANG)

    def test_anh_mau_thi_giu_mau(self):
        self.bo().sua(anh_mau(900, 1200))
        kw = self.pipe.goi[0]
        self.assertEqual((kw["prompt"], kw["negative_prompt"]), (LENH_MAU, LENH_TRANH))

    def test_lenh_rieng_qua_env(self):
        self.bo(QWEN_LENH="Restore the old photo.", QWEN_LENH_TRANH="blurry").sua(anh_jpeg())
        kw = self.pipe.goi[0]
        self.assertEqual((kw["prompt"], kw["negative_prompt"]), ("Restore the old photo.", "blurry"))

    def test_guidance_embeds(self):
        self.pipe = PipeGia(guidance_embeds=True)
        self.bo().sua(anh_jpeg())
        self.assertEqual(self.pipe.goi[0]["guidance_scale"], 1.0)

    def test_xoay_dung_chieu_theo_exif(self):
        im = Image.new("RGB", (120, 90), (200, 100, 50))
        exif = im.getexif()
        exif[0x0112] = 6
        ra = io.BytesIO()
        im.save(ra, "JPEG", exif=exif)
        self.assertEqual(Image.open(io.BytesIO(self.bo().sua(ra.getvalue()))).size, (90, 120))
        self.assertEqual(self.pipe.goi[0]["image"][0].size, (90, 120))

    def test_anh_hong_anh_nho(self):
        bo = self.bo()
        with self.assertRaises(AnhHong):
            bo.sua(b"khong phai anh")
        with self.assertRaises(AnhHong):
            bo.sua(anh_jpeg(50, 60))
        self.assertEqual((self.lan_nap, self.pipe.goi), (0, []))  # ảnh hỏng: không nạp mô hình

    def test_het_bo_nho_khi_sua(self):
        bo = self.bo()
        bo.tai()
        self.pipe.loi = OutOfMemoryError("CUDA out of memory. Tried to allocate 2.00 GiB")
        with self.assertRaises(TamNghi):
            bo.sua(anh_jpeg())
        self.assertIsNone(bo.pipe)  # nhả hẳn
        self.assertFalse(bo.san_sang())
        self.assertIn("hết bộ nhớ", bo.vi_sao_nghi())
        self.dh.t += 301
        self.assertTrue(bo.san_sang())  # 5 phút sau xem lại card
        self.pipe.loi = None
        bo.sua(anh_jpeg())
        self.assertEqual(self.lan_nap, 2)  # nạp lại

    def test_het_bo_nho_khi_nap(self):
        self.loi_nap = OutOfMemoryError("CUDA out of memory")
        bo = self.bo()
        with self.assertRaises(TamNghi):
            bo.tai()
        self.assertIsNone(bo.pipe)
        self.assertIn("không đủ bộ nhớ để nạp", bo.vi_sao_nghi())
        self.dh.t += 599
        self.assertFalse(bo.san_sang())
        self.dh.t += 2
        self.assertTrue(bo.san_sang())

    def test_nap_loi_khac(self):
        self.loi_nap = OSError("Error no file named diffusion_pytorch_model.safetensors found")
        bo = self.bo()
        with self.assertLogs("may-sua-anh", "ERROR"):
            with self.assertRaises(TamNghi):
                bo.tai()
        self.assertIn("chưa nạp được mô hình: OSError", bo.vi_sao_nghi())
        self.dh.t += 901
        self.assertTrue(bo.san_sang())

    def test_loi_khac_khi_sua_thi_nem_ra(self):
        bo = self.bo()
        self.pipe.loi = ValueError("lạ")
        with self.assertRaises(ValueError):  # máy trả việc về hàng chờ, có tính lần thử
            bo.sua(anh_jpeg())
        self.assertIsNotNone(bo.pipe)
        self.assertTrue(bo.san_sang())

    def test_may_tat_giua_chung(self):
        bo = self.bo()
        bo.dung = threading.Event()
        bo.dung.set()
        with self.assertRaises(TamNghi) as cm:
            bo.sua(anh_jpeg())
        self.assertIn("máy đang tắt", str(cm.exception))
        self.assertIsNotNone(bo.pipe)
        self.assertTrue(bo.san_sang())  # không tạm nghỉ
        self.assertIsNone(cm.exception.__context__)  # lỗi mới, không giữ lại lỗi cũ (và mô hình trong đó)

    def test_qua_gio_thi_thoi_va_nha(self):
        self.pipe = PipeGia(dong_ho=self.dh, giay_moi_buoc=30)  # 30 bước x 30 giây > 10 phút
        bo = self.bo()
        with self.assertRaises(TamNghi):
            bo.sua(anh_jpeg())
        self.assertIsNone(bo.pipe)
        self.assertIn("quá 10 phút", bo.vi_sao_nghi())
        self.dh.t += 1801
        self.assertTrue(bo.san_sang())

    def test_nha(self):
        bo = self.bo()
        bo.nha()  # chưa nạp: không sao
        bo.tai()
        self.assertIsNotNone(bo.pipe)
        bo.nha()
        self.assertIsNone(bo.pipe)

    def test_la_het_bo_nho(self):
        self.assertTrue(la_het_bo_nho(OutOfMemoryError("x")))
        self.assertTrue(la_het_bo_nho(RuntimeError("CUDA out of memory. Tried to allocate 20.00 MiB")))
        self.assertFalse(la_het_bo_nho(ValueError("x")))

    def test_may_sua_anh_dung_bo_qwen(self):
        anh = {f"{UID}/v1/goc.jpg": anh_jpeg(900, 1200), f"{UID}/v2/goc.jpg": anh_jpeg()}
        api = ApiGia([viec("v1", loai="sua_ai")], anh)
        may = MaySuaAnh(api, BoGia(), "may-thu", dong_ho=DongHo(), bo_ai=self.bo())
        self.assertTrue(may.mot_vong())
        self.assertEqual(api.loai, ["lam_sang", "sua_ai"])
        self.assertEqual(api.phien_ban, "1.3 tam-1+qwen-image-edit-2511-fp8")
        self.assertEqual(Image.open(io.BytesIO(api.anh[f"{UID}/v1/xong.jpg"])).size, (900, 1200))
        # card bị việc khác chiếm, mô hình đã nhả: chỉ nhận làm sáng
        may.nha_het()
        self.card = (8.0, 48.0)
        self.dh.t += 60
        api.viec.append(viec("v2", loai="sua_ai"))
        self.assertFalse(may.mot_vong())
        self.assertEqual(api.loai, ["lam_sang"])


def anh_mau(w=300, h=400) -> bytes:
    """Ảnh màu: mảng màu khác nhau ở cùng độ sáng (áo xanh, nền đỏ, da), có chuyển sáng tối như ảnh chụp."""
    im = Image.new("RGB", (w, h))
    for y in range(h):
        k = 0.6 + 0.4 * y / h
        for x in range(w):
            mau = (60, 90, 170) if x < w // 3 else (170, 60, 60) if x < 2 * w // 3 else (205, 165, 135)
            im.putpixel((x, y), tuple(int(c * k) for c in mau))
    ra = io.BytesIO()
    im.save(ra, "JPEG", quality=90)
    return ra.getvalue()


def anh_den_trang_o_vang(w=300, h=400) -> bytes:
    """Ảnh đen trắng in trên giấy ố vàng: chỗ sáng ngả vàng, chỗ tối gần như đen (màu đi theo độ sáng)."""
    im = Image.new("RGB", (w, h))
    for y in range(h):
        for x in range(w):
            g = 40 + 200 * ((x * 7 + y * 3) % 97) / 96
            im.putpixel((x, y), (int(g), int(g * 0.93), int(g * 0.72)))
    ra = io.BytesIO()
    im.save(ra, "JPEG", quality=90)
    return ra.getvalue()


class ThuNhanAnhVaSoSanh(unittest.TestCase):
    def test_nhan_anh_den_trang_hay_mau(self):
        from bo_sua import mo_anh
        self.assertTrue(la_den_trang(mo_anh(anh_jpeg())))
        self.assertTrue(la_den_trang(mo_anh(anh_den_trang_o_vang())))
        xam = Image.new("L", (200, 300))
        for y in range(300):
            for x in range(200):
                xam.putpixel((x, y), (x + y) % 256)
        self.assertTrue(la_den_trang(xam.convert("RGB")))
        self.assertTrue(la_den_trang(Image.merge("RGB", [xam.point(lambda v: min(255, int(v * 1.1))), xam, xam.point(lambda v: int(v * 0.75))])))  # sepia
        self.assertFalse(la_den_trang(mo_anh(anh_mau())))
        self.assertGreater(do_lech_mau(mo_anh(anh_mau())), 30)

    def test_so_sanh_tren_mot_anh(self):
        pipe = PipeGia()
        bo = BoQwen(env={}, nap_pipe=lambda b: pipe, doc_card=lambda so: (46.0, 48.0), doc_ram=lambda: 100.0,
                    thieu_thu_vien=lambda: [], thieu_mo_hinh=lambda m: "", tao_seed=lambda s: None)
        with tempfile.TemporaryDirectory() as td:
            # ảnh đen trắng, có ảnh máy đã giao và ảnh ChatGPT để so: không chạy lại lệnh cũ
            dich = so_sanh(bo, anh_den_trang_o_vang(), Path(td), "ba", da_giao=anh_jpeg(300, 400),
                           so_voi=("chatgpt (de so)", anh_jpeg(300, 400)))
            self.assertEqual(sorted(p.name for p in Path(td).iterdir()), ["ba-dep.jpg", "ba-manh.jpg", "ba-moi.jpg", "ba-so-sanh.jpg"])
            self.assertEqual([(k["prompt"], k["negative_prompt"], k["num_inference_steps"], k["true_cfg_scale"]) for k in pipe.goi],
                             [(LENH_DEN_TRANG, LENH_TRANH_DEN_TRANG, 30, 4.0), (LENH_DEN_TRANG, LENH_TRANH_DEN_TRANG, 40, 5.0),
                              (LENH_DEP_DEN_TRANG, LENH_TRANH_DEN_TRANG, 30, 4.0)])
            with Image.open(dich) as luoi:
                self.assertEqual(luoi.size, (3 * 600 + 20, 2 * (800 + 44) + 10))  # 6 ảnh 3:4: gốc, đã giao, ChatGPT, 3 cách
            # ảnh màu, không có ảnh đã giao: có chạy lệnh cũ; lệnh giữ màu
            pipe.goi.clear()
            so_sanh(bo, anh_mau(), Path(td) / "mau", "x")
            self.assertEqual([k["prompt"] for k in pipe.goi], [LENH_CU, LENH_MAU, LENH_MAU, LENH_DEP_MAU])
            self.assertEqual(sorted(p.name for p in (Path(td) / "mau").iterdir()),
                             ["x-cu.jpg", "x-dep.jpg", "x-manh.jpg", "x-moi.jpg", "x-so-sanh.jpg"])
        self.assertEqual([c[0] for c in CACH_SO], ["cu", "moi", "manh", "dep"])

    def test_ghep_luoi(self):
        luoi = ghep_luoi([("a", Image.new("RGB", (300, 400))), ("b", Image.new("RGB", (600, 800)))], cot=2, rong=200)
        self.assertEqual(luoi.size, (2 * 200 + 10, 267 + 44))


class ThuMoHinhTrenDia(unittest.TestCase):
    def setUp(self):
        self.td = tempfile.TemporaryDirectory()
        self.goc = Path(self.td.name) / "Qwen-Image-Edit-2511"
        (self.goc / "transformer").mkdir(parents=True)
        (self.goc / "text_encoder").mkdir()
        (self.goc / "vae").mkdir()
        (self.goc / "model_index.json").write_text("{}")
        map_tf = {"a": "diffusion_pytorch_model-00001-of-00002.safetensors", "b": "diffusion_pytorch_model-00002-of-00002.safetensors"}
        (self.goc / "transformer" / "diffusion_pytorch_model.safetensors.index.json").write_text(json.dumps({"weight_map": map_tf}))
        (self.goc / "transformer" / map_tf["a"]).write_bytes(b"x")
        (self.goc / "text_encoder" / "model.safetensors.index.json").write_text(json.dumps({"weight_map": {"c": "model-00001-of-00001.safetensors"}}))
        (self.goc / "text_encoder" / "model-00001-of-00001.safetensors").write_bytes(b"x")
        (self.goc / "vae" / "diffusion_pytorch_model.safetensors").write_bytes(b"x")

    def tearDown(self):
        self.td.cleanup()

    def test_thu_muc_mo_hinh(self):
        ly_do = thieu_mo_hinh(str(self.goc))
        self.assertIn("tải chưa xong (thiếu 1 tệp, vd. transformer/diffusion_pytorch_model-00002-of-00002.safetensors)", ly_do)
        (self.goc / "transformer" / "diffusion_pytorch_model-00002-of-00002.safetensors").write_bytes(b"x")
        self.assertEqual(thieu_mo_hinh(str(self.goc)), "")
        (self.goc / "vae" / "diffusion_pytorch_model.safetensors").unlink()
        self.assertIn("vae/*.safetensors", thieu_mo_hinh(str(self.goc)))
        (self.goc / "model_index.json").unlink()
        self.assertIn("thiếu model_index.json", thieu_mo_hinh(str(self.goc)))
        self.assertIn("không thấy thư mục mô hình", thieu_mo_hinh(str(self.goc) + "-khong-co"))

    def test_chua_tai_tu_hugging_face(self):
        cu = os.environ.get("HF_HUB_CACHE")
        os.environ["HF_HUB_CACHE"] = self.td.name  # bộ nhớ đệm trống
        try:
            self.assertIn("chưa tải mô hình: chạy  hf download Qwen/Qwen-Image-Edit-2511", thieu_mo_hinh("Qwen/Qwen-Image-Edit-2511"))
        finally:
            if cu is None:
                os.environ.pop("HF_HUB_CACHE", None)
            else:
                os.environ["HF_HUB_CACHE"] = cu

    def test_doc_card_qua_nvidia_smi(self):
        bin_ = Path(self.td.name) / "bin"
        bin_.mkdir()
        smi = bin_ / "nvidia-smi"
        cu = os.environ["PATH"]
        os.environ["PATH"] = str(bin_)
        try:
            self.assertIsNone(doc_card(0))  # không có nvidia-smi
            smi.write_text("#!/bin/sh\necho \"$1\" > \"${0%/*}/doi_so\"\necho '48128, 49140'\n")  # (PATH chỉ còn bin_: không gọi lệnh ngoài)
            smi.chmod(0o755)
            trong, tong = doc_card(1)
            self.assertEqual((round(trong, 1), round(tong, 1)), (47.0, 48.0))
            self.assertEqual((bin_ / "doi_so").read_text().strip(), "--id=1")
            smi.write_text("#!/bin/sh\necho 'No devices were found'\nexit 6\n")
            self.assertIsNone(doc_card(0))
            smi.write_text("#!/bin/sh\necho 'rác'\n")
            self.assertIsNone(doc_card(0))
        finally:
            os.environ["PATH"] = cu

class MayChuGia(BaseHTTPRequestHandler):
    """Máy chủ HTTP giả để thử đúng địa chỉ, đầu thư, thân thư SupabaseApi gửi đi."""

    nhan = []

    def _ghi(self):
        n = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(n) if n else b""
        MayChuGia.nhan.append((self.command, self.path, {k.lower(): v for k, v in self.headers.items()}, body))
        if self.path.startswith("/rest/v1/viec_sua_anh?"):
            tra = json.dumps([{"id": "v9", "anh_goc": "u/v9/goc.jpg", "anh_xong": "u/v9/xong.jpg", "trang_thai": "xong"}]).encode()
        elif self.path.startswith("/rest/v1/rpc/nhan_viec_sua_anh"):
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
        self.assertEqual(json.loads(b), {"p_may": "may-1", "p_phien_ban": "1.0"})  # như máy bản cũ
        api.nhan_viec("may-1", "1.1", ["lam_sang", "sua_ai"])
        self.assertEqual(json.loads(MayChuGia.nhan[-1][3]), {"p_may": "may-1", "p_phien_ban": "1.1", "p_loai": ["lam_sang", "sua_ai"]})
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

    def test_tim_viec(self):
        api = SupabaseApi(self.url, "sb_secret_abc")
        self.assertEqual(api.tim_viec()["id"], "v9")
        m, p, h, b = MayChuGia.nhan[-1]
        self.assertEqual((m, p), ("GET", "/rest/v1/viec_sua_anh?select=id,anh_goc,anh_xong,trang_thai&loai=eq.sua_ai&order=tao_luc.desc&limit=1"))
        self.assertEqual(h["apikey"], "sb_secret_abc")
        api.tim_viec("1234-abcd")
        self.assertEqual(MayChuGia.nhan[-1][1], "/rest/v1/viec_sua_anh?select=id,anh_goc,anh_xong,trang_thai&id=eq.1234-abcd&limit=1")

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
        self.assertEqual(d["title"], "Ảnh thờ đã làm sáng xong")
        bao({"bao_toi": "https://web.push.apple.com/Q1", "anh_tho": "a1", "loai": "sua_ai"})
        self.assertEqual(json.loads(MayChuGia.nhan[-1][3])["title"], "Ảnh thờ đã sửa xong")
        self.assertFalse(bao_qua_may_chu_nhac("http://127.0.0.1:9", "k", cho_giay=2)({"bao_toi": "https://x", "anh_tho": None}))


if __name__ == "__main__":
    unittest.main()
