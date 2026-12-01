"""Thử nghiệm phục chế ảnh trên card: chạy nhiều cách trên cùng ảnh để so, TRƯỚC khi đổi máy sửa ảnh của app (Khoa yêu cầu
1/12/2026). Không đụng tới máy sửa ảnh đang chạy: máy đó thấy card bận thì tự chỉ làm sáng, không nhận sửa AI.

Các cách (mặc định chạy hết; BF16 chỉ chạy khi RAM đủ):
  app-1.2   đúng cấu hình app đang chạy: lệnh cũ, FP8, 30 bước, CFG 4
  app-1.3   lệnh sửa hôm 30/11 (chưa chạy trên máy), 30 bước, CFG 4
  khoa-40   lệnh của Khoa, 40 bước, CFG 4
  khoa-50   lệnh của Khoa, 50 bước, CFG 4
  2buoc     bước 1 chỉ sửa chỗ hỏng (40 bước), bước 2 làm nét, ánh sáng, tương phản (30 bước), CFG 4
  bf16      lệnh của Khoa, 40 bước, CFG 4, mô hình nguyên bản BF16 (không lượng tử hoá), từng phần lên card lúc cần

Chạy (trong thư mục may-sua-anh):
  .venv/bin/pip install -r requirements-thu.txt         (một lần: opencv để chấm điểm giữ danh tính)
  .venv/bin/python thu_nghiem.py ba.jpg ma.jpg
  .venv/bin/python thu_nghiem.py --cach khoa-40,2buoc ba.jpg     (chỉ vài cách)
  .venv/bin/python thu_nghiem.py --khong-bf16 ba.jpg             (bỏ lần chạy BF16)

Ra thu-nghiem/<ngày-giờ>/: bao-cao.txt (máy, thư viện, mô hình, lượng tử hoá, lệnh, bước, CFG, bộ lấy mẫu, cỡ ảnh, thời gian,
bộ nhớ card, điểm), <ảnh>-luoi.jpg (ảnh ghép), <ảnh>-co-ao.jpg / <ảnh>-toc.jpg (phóng to chỗ hay hỏng), từng ảnh kết quả.
Thư mục thu-nghiem là ảnh của người dùng: xem xong thì xoá (không lên GitHub).

Điểm "giong": mặt trong ảnh kết quả giống mặt trong ảnh đưa vào tới đâu (SFace của OpenCV, độ tương đồng cosin: chính nó = 1,
hai người khác nhau khoảng 0,2; ảnh app cũ của Ba / Má đo được 0,96, ảnh ChatGPT của Ba 0,79). "net": độ nét vùng mặt (độ
lệch chuẩn Laplacian, ảnh mờ đi thì nhỏ lại). Chỉ để tham khảo cạnh mắt người xem.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import platform
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path

from bo_qwen import CAN_RAM_GB, LENH_CU, LENH_TRANH_CU, BoQwen, co_anh_ra, ghep_luoi
from bo_sua import TamNghi, mo_anh

GOC = Path(__file__).resolve().parent

# ---------- lệnh ----------
# Lệnh Khoa đưa (1/12/2026), giữ nguyên chữ
LENH_KHOA = (
    "Restore this old and physically damaged photograph to its original undamaged condition. "
    "Carefully inspect the entire image and repair all visible physical damage, including scratches, cracks, pitting, "
    "peeling, stains, mold, white spots, faded patches, damaged photographic emulsion, and surface glare. "
    "Reconstruct damaged areas of the hair, face, ears, neck, clothing, and background using surrounding intact details. "
    "Remove physical defects completely rather than simply reducing their visibility through smoothing or blurring. "
    "Recover natural hair texture, skin texture, facial details, and clothing details. "
    "Preserve the original person's identity, facial geometry, facial asymmetry, eyes, eyebrows, nose, lips, jawline, "
    "expression, age, hairstyle, pose, and clothing. "
    "Do not beautify, rejuvenate, reshape, or modernize the person. "
    "Correct uneven lighting, fading, and discoloration while preserving the original photographic style and color tone. "
    "Maintain the original composition, proportions, and aspect ratio. "
    "The final result must be a clean, sharp, naturally restored photograph that looks as close as possible to the "
    "original photograph before it deteriorated."
)
LENH_TRANH_KHOA = (
    "Scratches, cracks, pitting, white spots, stains, mold, peeling, damaged texture, blurry face, excessive smoothing, "
    "plastic skin, artificial facial details, altered identity, different person, changed facial features, beautification, "
    "modern hairstyle, changed clothing, cartoon, painting, illustration, oversharpening, artificial textures."
)
# Hai bước: tách lệnh của Khoa thành (1) chỉ sửa chỗ hỏng, giữ ánh sáng / tông; (2) làm nét, ánh sáng, tương phản
LENH_BUOC_1 = (
    "Repair only the physical damage in this old photograph. "
    "Carefully inspect the entire image and remove all visible physical damage, including scratches, cracks, pitting, "
    "peeling, stains, mold, white spots, faded patches, damaged photographic emulsion, and surface glare. "
    "Reconstruct damaged areas of the hair, face, ears, neck, clothing, and background using surrounding intact details. "
    "Remove physical defects completely rather than simply reducing their visibility through smoothing or blurring. "
    "Preserve the original person's identity, facial geometry, facial asymmetry, eyes, eyebrows, nose, lips, jawline, "
    "expression, age, hairstyle, pose, and clothing. "
    "Do not beautify, rejuvenate, reshape, or modernize the person. "
    "Keep the original lighting, contrast, sharpness, and color tone unchanged. "
    "Maintain the original composition, proportions, and aspect ratio."
)
LENH_BUOC_2 = (
    "This old photograph has already been repaired. Now restore its natural sharpness, lighting, and contrast. "
    "Recover natural hair texture, skin texture, facial details, and clothing details. "
    "Correct uneven lighting, fading, and discoloration while preserving the original photographic style and color tone. "
    "Preserve the original person's identity, facial geometry, facial asymmetry, eyes, eyebrows, nose, lips, jawline, "
    "expression, age, hairstyle, pose, and clothing exactly. "
    "Do not beautify, rejuvenate, reshape, or modernize the person. Do not add any new marks, text, or objects. "
    "Maintain the original composition, proportions, and aspect ratio. "
    "The final result must be a clean, sharp, naturally restored photograph."
)
LENH_TRANH_BUOC_2 = (
    "blurry face, excessive smoothing, plastic skin, artificial facial details, altered identity, different person, "
    "changed facial features, beautification, modern hairstyle, changed clothing, cartoon, painting, illustration, "
    "oversharpening, artificial textures, scratches, white spots, stains."
)

# tên: (mô tả không dấu để in lên ảnh ghép, [(lệnh, lệnh tránh, bước, cfg), ...]). Lệnh None: lệnh app 1.3 tự chọn theo ảnh.
CACH = {
    "app-1.2": ("app dang chay (lenh cu), 30 buoc", [(LENH_CU, LENH_TRANH_CU, 30, 4.0)]),
    "app-1.3": ("lenh sua 30/11, 30 buoc", [(None, None, 30, 4.0)]),
    "khoa-40": ("lenh Khoa, 40 buoc", [(LENH_KHOA, LENH_TRANH_KHOA, 40, 4.0)]),
    "khoa-50": ("lenh Khoa, 50 buoc", [(LENH_KHOA, LENH_TRANH_KHOA, 50, 4.0)]),
    "2buoc": ("2 buoc: sua hong 40 + lam net 30", [(LENH_BUOC_1, LENH_TRANH_KHOA, 40, 4.0),
                                                  (LENH_BUOC_2, LENH_TRANH_BUOC_2, 30, 4.0)]),
    "bf16": ("lenh Khoa, 40 buoc, BF16 khong luong tu", [(LENH_KHOA, LENH_TRANH_KHOA, 40, 4.0)]),
}
MAC_DINH = ["app-1.2", "app-1.3", "khoa-40", "khoa-50", "2buoc", "bf16"]
GIAY_MOI_BUOC = 5.1  # đo trên máy Khoa 1/12: 30 bước (CFG 4, FP8) mất 2 phút 33 giây

# ---------- chấm điểm (OpenCV, mô hình nhỏ tải từ opencv_zoo lần đầu) ----------
MO_HINH_PHU = {
    "yunet": ("face_detection_yunet_2023mar.onnx",
              "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_detection_yunet/"
              "face_detection_yunet_2023mar.onnx",
              "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4"),
    "sface": ("face_recognition_sface_2021dec.onnx",
              "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/face_recognition_sface/"
              "face_recognition_sface_2021dec.onnx",
              "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79"),
}


def _sha256(p: Path) -> str:
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for khoi in iter(lambda: f.read(1 << 20), b""):
            h.update(khoi)
    return h.hexdigest()


def tai_mo_hinh_phu(thu_muc: Path, tai=urllib.request.urlretrieve) -> dict[str, Path]:
    """Hai mô hình chấm điểm (phát hiện mặt YuNet, nhận mặt SFace; giấy phép MIT / Apache 2.0): có sẵn thì dùng, chưa có thì
    tải một lần; sai mã băm thì bỏ."""
    thu_muc.mkdir(parents=True, exist_ok=True)
    ra = {}
    for ten, (tep, url, bam) in MO_HINH_PHU.items():
        p = thu_muc / tep
        if not p.exists() or _sha256(p) != bam:
            tam = p.with_suffix(".tai")
            tai(url, tam)
            if _sha256(tam) != bam:
                tam.unlink(missing_ok=True)
                raise RuntimeError(f"tải {tep} sai mã băm")
            tam.replace(p)
        ra[ten] = p
    return ra


class ChamDiem:
    """Điểm phụ: giống mặt ảnh đưa vào tới đâu (SFace) và độ nét vùng mặt. Không có OpenCV / mô hình thì ok = False."""

    def __init__(self, thu_muc: Path = GOC / "mo-hinh-phu", tai=urllib.request.urlretrieve):
        self.ok, self.ly_do = False, ""
        try:
            import cv2  # noqa: F401
        except ImportError:
            self.ly_do = "chưa cài opencv (pip install -r requirements-thu.txt)"
            return
        try:
            p = tai_mo_hinh_phu(thu_muc, tai)
        except Exception as e:  # noqa: BLE001
            self.ly_do = f"chưa tải được mô hình chấm điểm ({e})"
            return
        import cv2

        self.cv2 = cv2
        self.det = cv2.FaceDetectorYN.create(str(p["yunet"]), "", (320, 320), 0.6, 0.3, 5000)
        self.rec = cv2.FaceRecognizerSF.create(str(p["sface"]), "")
        self.ok = True

    def _bgr(self, anh):
        import numpy as np

        return self.cv2.cvtColor(np.asarray(anh.convert("RGB")), self.cv2.COLOR_RGB2BGR)

    def mat(self, anh):
        """Hàng phát hiện mặt lớn nhất (x, y, w, h, 5 điểm mốc, điểm tin) hay None."""
        if not self.ok:
            return None
        a = self._bgr(anh)
        self.det.setInputSize((a.shape[1], a.shape[0]))
        _, f = self.det.detect(a)
        if f is None:
            return None
        return max(f, key=lambda r: r[2] * r[3])

    def giong(self, vao, ra) -> float | None:
        if not self.ok:
            return None
        dac = []
        for anh in (vao, ra):
            f = self.mat(anh)
            if f is None:
                return None
            dac.append(self.rec.feature(self.rec.alignCrop(self._bgr(anh), f)))
        return float(self.rec.match(dac[0], dac[1], self.cv2.FaceRecognizerSF_FR_COSINE))

    def net(self, anh, f) -> float | None:
        if not self.ok or f is None:
            return None
        x, y, w, h = (max(0, int(v)) for v in f[:4])
        c = self.cv2.cvtColor(self._bgr(anh)[y:y + h, x:x + w], self.cv2.COLOR_BGR2GRAY)
        if c.size == 0:
            return None
        c = self.cv2.resize(c, (256, max(1, round(256 * c.shape[0] / c.shape[1]))), interpolation=self.cv2.INTER_AREA)
        return float(self.cv2.Laplacian(c, self.cv2.CV_64F).std())


def vung_phong_to(anh, f) -> dict[str, tuple[int, int, int, int]]:
    """Chỗ hay hỏng để phóng to: cổ + cổ áo (dưới cằm) và tóc (trên trán). Có khung mặt thì theo mặt, không thì theo tỉ lệ."""
    W, H = anh.size
    if f is not None:
        x, y, w, h = (float(v) for v in f[:4])
        co = (x - 0.15 * w, y + 0.85 * h, x + 1.15 * w, y + 1.75 * h)
        toc = (x - 0.25 * w, y - 0.75 * h, x + 1.25 * w, y + 0.15 * h)
    else:
        co = (0.15 * W, 0.62 * H, 0.85 * W, 0.95 * H)
        toc = (0.12 * W, 0.0, 0.88 * W, 0.33 * H)

    def kep(b):
        x0, y0, x1, y1 = b
        x0, y0, x1, y1 = max(0, int(x0)), max(0, int(y0)), min(W, int(x1)), min(H, int(y1))
        return (x0, y0, max(x0 + 8, x1), max(y0 + 8, y1))

    return {"co-ao": kep(co), "toc": kep(toc)}


# ---------- báo cáo cấu hình thật ----------
def _phien_ban(ten: str) -> str:
    try:
        from importlib.metadata import version

        return version(ten)
    except Exception:  # noqa: BLE001
        return "chưa cài"


def mo_ta_may(bo: BoQwen) -> list[str]:
    dong = [f"Python {platform.python_version()}, " + ", ".join(
        f"{t} {_phien_ban(t)}" for t in ("torch", "diffusers", "transformers", "accelerate", "peft", "opencv-python-headless"))]
    try:
        import torch

        if torch.cuda.is_available():
            p = torch.cuda.get_device_properties(bo.so_card)
            dong.append(f"Card {bo.so_card}: {p.name}, {p.total_memory / 2**30:.1f} GB, CUDA {torch.version.cuda}")
    except Exception:  # noqa: BLE001
        pass
    card, ram = bo._doc_card(bo.so_card), bo._doc_ram()
    if card:
        dong.append(f"Card lúc bắt đầu: còn trống {card[0]:.1f} / {card[1]:.0f} GB")
    if ram is not None:
        dong.append(f"RAM còn trống: {ram:.0f} GB")
    return dong


def mo_ta_mo_hinh(mo_hinh: str) -> list[str]:
    """Mô hình nào, bản (commit) nào, cấu hình transformer (2511 có zero_cond_t)."""
    p = Path(mo_hinh).expanduser()
    goc, commit = None, "không rõ"
    if p.is_dir():
        goc = p
        meta = p / ".cache" / "huggingface" / "download" / "model_index.json.metadata"
        if meta.exists():
            commit = meta.read_text(encoding="utf-8").split()[0][:12] + " (tải bằng hf download --local-dir)"
    else:
        try:
            from huggingface_hub import snapshot_download

            goc = Path(snapshot_download(mo_hinh, local_files_only=True))
            commit = goc.name[:12]
        except Exception:  # noqa: BLE001
            pass
    dong = [f"Mô hình: {mo_hinh} (commit {commit})"]
    if goc is not None:
        for tep, khoa in (("model_index.json", ("_class_name", "_diffusers_version")),
                          ("transformer/config.json", ("_class_name", "num_layers", "zero_cond_t", "guidance_embeds")),
                          ("scheduler/scheduler_config.json", None)):
            try:
                cau_hinh = json.loads((goc / tep).read_text(encoding="utf-8"))
            except (OSError, ValueError):
                continue
            chon = cau_hinh if khoa is None else {k: cau_hinh.get(k) for k in khoa}
            dong.append(f"  {tep}: {json.dumps(chon, ensure_ascii=False)}")
    return dong


def mo_ta_pipe(bo: BoQwen) -> list[str]:
    """Cấu hình thật sau khi nạp: lượng tử hoá, kiểu số từng phần, LoRA, bộ lấy mẫu, cỡ ảnh điều kiện / VAE."""
    pipe, dong = bo.pipe, []
    try:
        import torch

        tf = pipe.transformer
        dem: dict[str, int] = {}
        for m in tf.modules():
            if isinstance(m, torch.nn.Linear):
                k = str(m.weight.dtype).replace("torch.", "")
                dem[k] = dem.get(k, 0) + 1
        dong.append(f"Pipeline: {type(pipe).__name__}; transformer {type(tf).__name__}, số lớp Linear theo kiểu số cất: "
                    f"{dem}" + (" (FP8 layerwise casting: cất FP8, lúc tính đổi về BF16)" if bo.cach == "fp8" else
                                " (BF16 nguyên bản, model CPU offload)"))
        for ten in ("text_encoder", "vae"):
            m = getattr(pipe, ten, None)
            if m is not None:
                dong.append(f"{ten}: {type(m).__name__}, {next(m.parameters()).dtype}")
    except Exception as e:  # noqa: BLE001
        dong.append(f"(không đọc được kiểu số: {e})")
    try:
        lora = pipe.get_list_adapters() if hasattr(pipe, "get_list_adapters") else {}
    except Exception:  # noqa: BLE001
        lora = {}
    dong.append(f"LoRA (vd. Lightning): {lora if lora else 'không có'}")
    sch = getattr(pipe, "scheduler", None)
    if sch is not None:
        try:
            cfg = {k: v for k, v in dict(sch.config).items() if not k.startswith("_")}
        except Exception:  # noqa: BLE001
            cfg = {}
        dong.append(f"Bộ lấy mẫu: {type(sch).__name__} {json.dumps(cfg, ensure_ascii=False, default=str)}")
    try:
        from diffusers.pipelines.qwenimage import pipeline_qwenimage_edit_plus as m

        dong.append(f"Ảnh điều kiện cho bộ mã hoá chữ (Qwen2.5-VL): ~{m.CONDITION_IMAGE_SIZE} điểm; "
                    f"ảnh mẫu vào VAE: ~{m.VAE_IMAGE_SIZE} điểm")
    except Exception:  # noqa: BLE001
        pass
    return dong


# ---------- chạy ----------
def _anh_vao(p: Path, canh: int):
    """Ảnh đưa vào mô hình: như app gửi (cạnh dài tối đa `canh`, 0 = giữ nguyên)."""
    from PIL import Image

    anh = mo_anh(p.read_bytes())
    if canh and max(anh.size) > canh:
        k = canh / max(anh.size)
        anh = anh.resize((round(anh.width * k), round(anh.height * k)), Image.LANCZOS)
    return anh


def _dinh_ky_vram(bo: BoQwen):
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.reset_peak_memory_stats(bo.so_card)
            return lambda: torch.cuda.max_memory_allocated(bo.so_card) / 2**30
    except Exception:  # noqa: BLE001
        pass
    return lambda: None


def chay_mot_cach(bo: BoQwen, anh, ten: str, dong_ho=time.monotonic) -> tuple[object, list[dict]]:
    """Chạy một cách (một hay nhiều bước nối nhau) trên ảnh; trả ảnh cuối và thông số từng bước."""
    mo_ta, buoc_list = CACH[ten]
    hien = anh
    nhat_ky = []
    for k, (lenh, tranh, buoc, cfg) in enumerate(buoc_list, 1):
        if lenh is None:
            lenh, tranh = bo.lenh_cho(hien)
        vram = _dinh_ky_vram(bo)
        t0 = dong_ho()
        hien = bo.ve(hien, lenh, tranh, buoc, cfg)
        nhat_ky.append({"buoc_thu": k, "lenh": lenh, "lenh_tranh": tranh, "so_buoc": buoc, "cfg": cfg, "seed": 0,
                        "vao": list(anh.size), "mo_hinh_ve": list(co_anh_ra(*anh.size)), "giay": dong_ho() - t0,
                        "vram_gb": vram()})
    return hien, nhat_ky


def chay(anh_vao: list[Path], cach: list[str], ra: Path, tao_bo=BoQwen, cham: ChamDiem | None = None, canh: int = 1200,
         in_ra=print) -> Path:
    """Chạy các cách trên từng ảnh, ghi ảnh kết quả, ảnh ghép, phóng to và bao-cao.txt vào thư mục ra."""
    ra.mkdir(parents=True, exist_ok=True)
    cham = cham or ChamDiem()
    bao = [f"Thử nghiệm phục chế ảnh {datetime.now():%Y-%m-%d %H:%M}", ""]
    anh = {p.stem: _anh_vao(p, canh) for p in anh_vao}
    ket = {ten: {} for ten in anh}   # ảnh -> cách -> (ảnh ra, nhật ký, điểm)
    nhom = [("fp8", [c for c in cach if c != "bf16"]), ("bf16", [c for c in cach if c == "bf16"])]
    lan_dau = True
    for cach_nap, ds in nhom:
        if not ds:
            continue
        bo = tao_bo(env={**os.environ, "QWEN_CACH": cach_nap, "QWEN_TOI_DA_PHUT": "30"})
        if lan_dau:
            bao += ["== Máy ==", *mo_ta_may(bo), "", "== Mô hình ==", *mo_ta_mo_hinh(bo.mo_hinh), ""]
            lan_dau = False
        ly_do = bo.kiem_tra()
        if ly_do:
            in_ra(f"Bỏ các cách {', '.join(ds)} ({cach_nap}): {ly_do}")
            bao += [f"== Nạp {cach_nap}: BỎ QUA ({ly_do}) ==", ""]
            continue
        t0 = time.monotonic()
        try:
            bo.tai()
        except TamNghi as e:  # (vd. BF16 nạp lỗi): ghi lại, chạy tiếp phần còn lại, vẫn ra báo cáo
            in_ra(f"Bỏ các cách {', '.join(ds)} ({cach_nap}): {e}")
            bao += [f"== Nạp {cach_nap}: LỖI ({e}) ==", ""]
            continue
        bao += [f"== Nạp {cach_nap}: {time.monotonic() - t0:.0f} giây ==", *mo_ta_pipe(bo), ""]
        tong_buoc = sum(b[2] for c in ds for b in CACH[c][1]) * len(anh)
        in_ra(f"Nạp {cach_nap} xong. Chạy {len(ds)} cách x {len(anh)} ảnh, ước chừng {tong_buoc * GIAY_MOI_BUOC / 60:.0f} phút")
        for ten_anh, vao in anh.items():
            for c in ds:
                try:
                    kq, nk = chay_mot_cach(bo, vao, c)
                except Exception as e:  # noqa: BLE001  (một cách lỗi thì ghi lại, các cách khác vẫn chạy)
                    in_ra(f"  {ten_anh} / {c}: thôi ({type(e).__name__}: {e})")
                    bao.append(f"{ten_anh} / {c}: thôi ({type(e).__name__}: {e})")
                    continue
                kq.save(ra / f"{ten_anh}-{c}.jpg", quality=95)
                giong = cham.giong(vao, kq)
                net = cham.net(kq, cham.mat(kq))
                ket[ten_anh][c] = (kq, nk, giong, net)
                giay = sum(b["giay"] for b in nk)
                in_ra(f"  {ten_anh} / {c}: {giay:.0f} giây" + (f", giống {giong:.3f}" if giong is not None else "")
                      + (f", nét {net:.2f}" if net is not None else ""))
        bo.nha()
    # ---------- ảnh ghép + báo cáo ----------
    if not cham.ok:
        bao += [f"(Không chấm điểm: {cham.ly_do})", ""]
    bao += ["== Lệnh ==", f"app-1.2 / lệnh cũ:\n{LENH_CU}\n  tránh: {LENH_TRANH_CU}",
            f"khoa-40 / khoa-50 / bf16 (lệnh Khoa):\n{LENH_KHOA}\n  tránh: {LENH_TRANH_KHOA}",
            f"2buoc, bước 1:\n{LENH_BUOC_1}\n  tránh: {LENH_TRANH_KHOA}",
            f"2buoc, bước 2:\n{LENH_BUOC_2}\n  tránh: {LENH_TRANH_BUOC_2}",
            "app-1.3: lệnh LENH_DEN_TRANG / LENH_MAU trong bo_qwen.py (tự chọn theo ảnh), chép trong từng dòng dưới.", ""]
    for ten_anh, vao in anh.items():
        f = cham.mat(vao)
        net_vao = cham.net(vao, f)
        bao.append(f"== {ten_anh}: ảnh vào {vao.width} x {vao.height}, mô hình vẽ {' x '.join(map(str, co_anh_ra(*vao.size)))}"
                   + (f", nét {net_vao:.2f}" if net_vao is not None else "") + " ==")
        o = [(f"vao {vao.width}x{vao.height}" + (f" | net {net_vao:.1f}" if net_vao is not None else ""), vao)]
        for c, (kq, nk, giong, net) in ket[ten_anh].items():
            giay = sum(b["giay"] for b in nk)
            nhan = f"{c} | {giay:.0f}s" + (f" | giong {giong:.2f}" if giong is not None else "") + \
                   (f" | net {net:.1f}" if net is not None else "")
            o.append((nhan, kq))
            bao.append(f"{c} ({CACH[c][0]}): {giay:.0f} giây"
                       + (f", giống ảnh vào {giong:.3f}" if giong is not None else "")
                       + (f", nét {net:.2f}" if net is not None else ""))
            for b in nk:
                vram = f", card dùng nhiều nhất {b['vram_gb']:.1f} GB" if b["vram_gb"] is not None else ""
                bao.append(f"  bước {b['buoc_thu']}: {b['so_buoc']} bước, CFG {b['cfg']:g}, seed {b['seed']}, "
                           f"vẽ {b['mo_hinh_ve'][0]} x {b['mo_hinh_ve'][1]}, {b['giay']:.0f} giây{vram}")
                if c == "app-1.3":
                    bao.append(f"    lệnh: {b['lenh']}\n    tránh: {b['lenh_tranh']}")
        if len(o) > 1:
            ghep_luoi(o).save(ra / f"{ten_anh}-luoi.jpg", quality=90)
            for vung, hop in vung_phong_to(vao, f).items():
                cat = [(nhan, im.crop(hop)) for nhan, im in o]
                ghep_luoi(cat, rong=500).save(ra / f"{ten_anh}-{vung}.jpg", quality=90)
        bao.append("")
    (ra / "bao-cao.txt").write_text("\n".join(bao) + "\n", encoding="utf-8")
    return ra


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description="Thử nhiều cách phục chế trên cùng ảnh (xem đầu tệp).")
    ap.add_argument("anh", nargs="+", type=Path)
    ap.add_argument("--cach", default=",".join(MAC_DINH), help=f"các cách, cách nhau dấu phẩy: {', '.join(CACH)}")
    ap.add_argument("--khong-bf16", action="store_true", help="bỏ lần chạy BF16 nguyên bản")
    ap.add_argument("--canh", type=int, default=1200, help="cạnh dài tối đa của ảnh đưa vào (như app; 0 = giữ nguyên)")
    a = ap.parse_args(argv)
    cach = [c.strip() for c in a.cach.split(",") if c.strip()]
    sai = [c for c in cach if c not in CACH]
    if sai:
        ap.error(f"không có cách {', '.join(sai)}")
    if a.khong_bf16:
        cach = [c for c in cach if c != "bf16"]
    for p in a.anh:
        if not p.is_file():
            ap.error(f"không thấy ảnh {p}")
    import logging

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    from may_sua_anh import doc_env

    doc_env(GOC / ".env")
    if "bf16" in cach:
        print(f"(BF16 cần RAM dư khoảng {CAN_RAM_GB['bf16']:.0f} GB; thiếu thì tự bỏ, ghi lý do trong báo cáo)")
    ra = chay(a.anh, cach, GOC / "thu-nghiem" / datetime.now().strftime("%Y%m%d-%H%M"), canh=a.canh)
    print(f"\nXong: {ra}\n  bao-cao.txt, <ảnh>-luoi.jpg, <ảnh>-co-ao.jpg, <ảnh>-toc.jpg (ảnh người dùng: xem xong thì xoá)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
