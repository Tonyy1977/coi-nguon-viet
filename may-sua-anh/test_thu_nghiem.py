"""Bài thử cho thu_nghiem.py (mô hình giả, không cần card).  python3 -m unittest test_thu_nghiem

Điểm giữ danh tính với mô hình thật của OpenCV: đặt THU_MO_HINH_PHU=<thư mục có hai tệp onnx> (thường bỏ qua)."""
import hashlib
import os
import tempfile
import unittest
from pathlib import Path

from PIL import Image

import thu_nghiem
from bo_qwen import LENH_CU, LENH_DEN_TRANG, BoQwen
from thu_nghiem import (CACH, LENH_BUOC_1, LENH_BUOC_2, LENH_KHOA, LENH_TRANH_BUOC_2, LENH_TRANH_KHOA, ChamDiem, chay,
                        tai_mo_hinh_phu, vung_phong_to)


class PipeGia:
    """Giả QwenImageEditPlusPipeline: mỗi lần gọi trả ảnh một màu khác nhau, ghi lại màu trung bình ảnh đưa vào."""

    def __init__(self):
        self.goi = []
        self.scheduler = type("FlowMatchEulerDiscreteScheduler", (), {"config": {"_class_name": "FlowMatchEulerDiscreteScheduler",
                                                                                 "shift": 1.0, "use_dynamic_shifting": True}})()

    def __call__(self, **kw):
        vao = kw["image"][0].convert("RGB").resize((1, 1), Image.BOX).getpixel((0, 0))
        self.goi.append({**kw, "mau_vao": vao})
        for i in range(kw["num_inference_steps"]):
            kw["callback_on_step_end"](self, i, 1000 - i, {})
        mau = (20 * len(self.goi), 100, 160)
        return type("Ra", (), {"images": [Image.new("RGB", (kw["width"], kw["height"]), mau)]})()


def luu_anh(p: Path, w=600, h=800):
    im = Image.new("RGB", (w, h))
    for y in range(h):
        for x in range(0, w, 4):
            g = 60 + (x * 3 + y) % 150
            for k in range(4):
                im.putpixel((x + k, y), (g, int(g * 0.92), int(g * 0.75)))  # đen trắng ngả vàng
    im.save(p, "JPEG", quality=90)


def cham_tat():
    c = ChamDiem.__new__(ChamDiem)
    c.ok, c.ly_do = False, "thử: không chấm"
    return c


class ThuThuNghiem(unittest.TestCase):
    def setUp(self):
        self.td = tempfile.TemporaryDirectory()
        self.goc = Path(self.td.name)
        self.pipe = PipeGia()
        self.ram = 100.0

    def tearDown(self):
        self.td.cleanup()

    def tao_bo(self, env):
        return BoQwen(env=env, nap_pipe=lambda b: self.pipe, doc_card=lambda so: (46.0, 48.0), doc_ram=lambda: self.ram,
                      thieu_thu_vien=lambda: [], thieu_mo_hinh=lambda m: "", tao_seed=lambda s: None)

    def test_chay_cac_cach_va_bao_cao(self):
        luu_anh(self.goc / "ba.jpg", 900, 1200)
        luu_anh(self.goc / "ma.jpg", 3000, 4000)  # ảnh điện thoại to: thu về cạnh dài 1200 như app
        ra = chay([self.goc / "ba.jpg", self.goc / "ma.jpg"], ["app-1.2", "app-1.3", "khoa-40", "2buoc", "bf16"],
                  self.goc / "ra", self.tao_bo, cham_tat(), in_ra=lambda *a: None)
        ten = sorted(p.name for p in ra.iterdir())
        for a in ("ba", "ma"):
            for c in ("app-1.2", "app-1.3", "khoa-40", "2buoc", "bf16", "luoi", "co-ao", "toc"):
                self.assertIn(f"{a}-{c}.jpg", ten)
        self.assertIn("bao-cao.txt", ten)
        # thứ tự gọi mô hình: FP8 (2 ảnh x 4 cách, 2buoc là 2 lần) rồi BF16 (2 ảnh)
        lenh = [(g["prompt"], g["negative_prompt"], g["num_inference_steps"], g["true_cfg_scale"]) for g in self.pipe.goi]
        mot_anh = [(LENH_CU, thu_nghiem.LENH_TRANH_CU, 30, 4.0), (LENH_DEN_TRANG, lenh[1][1], 30, 4.0),
                   (LENH_KHOA, LENH_TRANH_KHOA, 40, 4.0), (LENH_BUOC_1, LENH_TRANH_KHOA, 40, 4.0),
                   (LENH_BUOC_2, LENH_TRANH_BUOC_2, 30, 4.0)]
        self.assertEqual(lenh, mot_anh + mot_anh + [(LENH_KHOA, LENH_TRANH_KHOA, 40, 4.0)] * 2)
        # bước 2 nhận ảnh bước 1 làm ra (màu của lần gọi thứ 4), không phải ảnh gốc
        self.assertEqual(self.pipe.goi[4]["mau_vao"], (80, 100, 160))
        # ảnh điện thoại 3000 x 4000 đưa vào mô hình ở cỡ app (cạnh dài 1200)
        self.assertEqual(self.pipe.goi[5]["image"][0].size, (900, 1200))
        with Image.open(ra / "ma-khoa-40.jpg") as im:
            self.assertEqual(im.size, (900, 1200))
        bao = (ra / "bao-cao.txt").read_text(encoding="utf-8")
        for chu in ("== Nạp fp8", "== Nạp bf16", "FlowMatchEulerDiscreteScheduler", "LoRA (vd. Lightning): không có",
                    "40 bước, CFG 4, seed 0, vẽ 896 x 1184", "ảnh vào 900 x 1200", LENH_KHOA, LENH_BUOC_2,
                    "Không chấm điểm: thử: không chấm", LENH_DEN_TRANG):
            self.assertIn(chu, bao)

    def test_ram_thieu_thi_bo_bf16(self):
        luu_anh(self.goc / "ba.jpg")
        self.ram = 30.0  # đủ cho FP8 (18 GB), không đủ cho BF16 (58 GB)
        ra = chay([self.goc / "ba.jpg"], ["khoa-40", "bf16"], self.goc / "ra", self.tao_bo, cham_tat(),
                  in_ra=lambda *a: None)
        self.assertTrue((ra / "ba-khoa-40.jpg").exists())
        self.assertFalse((ra / "ba-bf16.jpg").exists())
        self.assertIn("Nạp bf16: BỎ QUA (RAM máy còn trống 30 GB, cần khoảng 58 GB", (ra / "bao-cao.txt").read_text())
        self.assertEqual(len(self.pipe.goi), 1)

    def test_loi_mot_phan_van_ra_bao_cao(self):
        luu_anh(self.goc / "ba.jpg")
        goc_tao = self.tao_bo

        def tao_bo(env):
            bo = goc_tao(env)
            if env["QWEN_CACH"] == "bf16":
                bo._nap_pipe = lambda b: (_ for _ in ()).throw(RuntimeError("offload hỏng"))
            return bo

        lan = {"n": 0}
        goi_that = self.pipe.__call__

        def pipe_loi(**kw):
            lan["n"] += 1
            if lan["n"] == 1:
                raise ValueError("lỗi lạ ở cách đầu")
            return goi_that(**kw)

        self.pipe.__call__ = pipe_loi
        nap = self.pipe
        self.pipe = type("P", (), {"__call__": lambda s, **kw: pipe_loi(**kw), "scheduler": nap.scheduler})()
        with self.assertLogs("may-sua-anh", "ERROR"):
            ra = chay([self.goc / "ba.jpg"], ["app-1.2", "khoa-40", "bf16"], self.goc / "ra", tao_bo, cham_tat(),
                      in_ra=lambda *a: None)
        bao = (ra / "bao-cao.txt").read_text()
        self.assertIn("ba / app-1.2: thôi (ValueError: lỗi lạ ở cách đầu)", bao)
        self.assertIn("== Nạp bf16: LỖI (chưa nạp được mô hình: RuntimeError: offload hỏng) ==", bao)
        self.assertTrue((ra / "ba-khoa-40.jpg").exists())
        self.assertTrue((ra / "ba-luoi.jpg").exists())

    def test_cach_va_vung(self):
        self.assertEqual(list(CACH), ["app-1.2", "app-1.3", "khoa-40", "khoa-50", "2buoc", "bf16"])
        self.assertEqual([b[2] for b in CACH["2buoc"][1]], [40, 30])
        self.assertIn("Do not beautify, rejuvenate, reshape, or modernize the person.", LENH_KHOA)
        self.assertIn("Keep the original lighting, contrast, sharpness, and color tone unchanged.", LENH_BUOC_1)
        im = Image.new("RGB", (900, 1200))
        v = vung_phong_to(im, None)
        self.assertEqual(v["co-ao"], (135, 744, 765, 1140))
        mat = [300, 400, 300, 360] + [0] * 11
        v = vung_phong_to(im, mat)
        self.assertEqual(v["co-ao"], (255, 706, 645, 1030))
        self.assertEqual(v["toc"], (225, 130, 675, 454))

    def test_tai_mo_hinh_phu(self):
        noi_dung = b"onnx gia"
        cu = dict(thu_nghiem.MO_HINH_PHU)
        thu_nghiem.MO_HINH_PHU.clear()
        thu_nghiem.MO_HINH_PHU["a"] = ("a.onnx", "https://x/a.onnx", hashlib.sha256(noi_dung).hexdigest())
        lan = []

        def tai(url, dich):
            lan.append(url)
            Path(dich).write_bytes(noi_dung)

        try:
            p = tai_mo_hinh_phu(self.goc / "mh", tai)
            self.assertEqual(p["a"].read_bytes(), noi_dung)
            tai_mo_hinh_phu(self.goc / "mh", tai)
            self.assertEqual(len(lan), 1)  # có rồi, đúng mã băm: không tải lại
            thu_nghiem.MO_HINH_PHU["a"] = ("b.onnx", "https://x/b.onnx", "0" * 64)
            with self.assertRaises(RuntimeError):
                tai_mo_hinh_phu(self.goc / "mh", tai)
            self.assertFalse((self.goc / "mh" / "b.onnx").exists())
        finally:
            thu_nghiem.MO_HINH_PHU.clear()
            thu_nghiem.MO_HINH_PHU.update(cu)

    def test_dong_lenh(self):
        with self.assertRaises(SystemExit):
            thu_nghiem.main(["--cach", "khong-co", str(self.goc / "x.jpg")])
        with self.assertRaises(SystemExit):
            thu_nghiem.main([str(self.goc / "khong-co.jpg")])


@unittest.skipUnless(os.environ.get("THU_MO_HINH_PHU"), "cần THU_MO_HINH_PHU (thư mục có hai tệp onnx)")
class ThuChamDiemThat(unittest.TestCase):
    def test_giong_va_net(self):
        c = ChamDiem(Path(os.environ["THU_MO_HINH_PHU"]), tai=lambda *a: (_ for _ in ()).throw(RuntimeError("không tải")))
        self.assertTrue(c.ok, c.ly_do)
        d = Path(os.environ["THU_ANH"])
        ba, gpt, ma = (Image.open(d / t).convert("RGB") for t in ("ba.jpg", "chatgpt.png", "ma.png"))
        self.assertGreater(c.giong(ba, ba), 0.99)
        self.assertGreater(c.giong(ba, gpt), 0.6)      # cùng người (ChatGPT vẽ lại chi tiết)
        self.assertLess(c.giong(ba, ma), 0.363)        # hai người khác nhau (ngưỡng của SFace)
        self.assertGreater(c.net(gpt, c.mat(gpt)), c.net(ba, c.mat(ba)))


if __name__ == "__main__":
    unittest.main()
