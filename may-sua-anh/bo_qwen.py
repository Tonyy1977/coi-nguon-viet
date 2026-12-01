"""Bộ sửa ảnh AI (việc loại sua_ai) chạy ngay trên card của máy này: mô hình Qwen-Image-Edit-2511 (giấy phép Apache 2.0)
qua thư viện diffusers. Xoá vết trầy, bụi, bóng loá mà giữ nguyên khuôn mặt. Khoa chốt 30/11/2026: chạy trên card RTX 6000
Ada (trống khoảng 47 GB) của máy sửa ảnh, không dùng dịch vụ trả tiền theo ảnh.

Hai cách nạp (QWEN_CACH):
  fp8  (mặc định) phần lớn nhất của mô hình (transformer, 20 tỉ tham số) cất trên card ở dạng FP8, mỗi lớp đổi lại BF16 lúc
       tính. Cả mô hình nằm sẵn trên card, khoảng 35 GB (card cần trống 40 GB lúc nạp); RAM máy cần dư khoảng 18 GB lúc nạp.
  bf16 nguyên bản (58 GB, không vừa card 48 GB): từng phần lần lượt lên card lúc cần. Card cần trống khoảng 44 GB, RAM máy
       cần dư khoảng 58 GB và mỗi ảnh chép mô hình qua lại giữa RAM và card nên chậm hơn. Để so chất lượng với fp8.

Cài:   .venv/bin/pip install -r requirements-ai.txt
Tải mô hình trước (khoảng 58 GB; máy sửa ảnh không tự tải):   .venv/bin/hf download Qwen/Qwen-Image-Edit-2511
Xem đã đủ điều kiện chưa:      .venv/bin/python bo_qwen.py kiem
Thử ảnh trước khi bật cho người dùng (dừng dịch vụ trước cho card trống):
                               .venv/bin/python bo_qwen.py thu anh1.jpg anh2.jpg    (ghi anh1.qwen-fp8.jpg ...)
So các cách sửa trên một ảnh (lệnh cũ / lệnh mới / mạnh hơn / tô màu), ra một ảnh ghép trong thư mục so-sanh:
                               .venv/bin/python bo_qwen.py so                (ảnh của việc sửa AI mới nhất trên Supabase)
                               .venv/bin/python bo_qwen.py so anh.jpg        (hay --viec <mã việc>)
                               thêm --so-voi chatgpt.png để đặt ảnh làm ở chỗ khác cạnh để so

Chưa cài thư viện, chưa tải mô hình, card đang bận (còn trống ít hơn QWEN_CAN_GB) hay RAM không đủ thì máy không nhận việc
sửa AI (vẫn làm sáng), nhật ký ghi lý do, app báo "Sửa ảnh AI đang tạm nghỉ"; việc sửa AI nằm chờ tới khi làm được.
"""
from __future__ import annotations

import gc
import importlib.util
import io
import json
import logging
import math
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

# trước khi torch mở card: đánh số card như nvidia-smi (máy nhiều card thì QWEN_CARD khớp số nvidia-smi hiện)
os.environ.setdefault("CUDA_DEVICE_ORDER", "PCI_BUS_ID")

from bo_sua import AnhHong, TamNghi, mo_anh  # noqa: E402

log = logging.getLogger("may-sua-anh")

MO_HINH = "Qwen/Qwen-Image-Edit-2511"
THU_VIEN = ("torch", "diffusers", "transformers", "accelerate")

# Lệnh cho mô hình (tiếng Anh cho mô hình hiểu đúng nhất). Viết theo kiểu lệnh phục chế người ta dùng với 2511: ngắn, nói
# thẳng phải xoá gì, giữ mặt và bố cục, và đưa các loại hỏng vào lệnh tránh (true CFG đẩy ảnh ra xa chúng). Lệnh cũ (LENH_CU)
# dặn "giữ y nguyên mọi thứ, không thêm không bớt gì" nên mô hình chỉ đổi màu nền, để nguyên đốm trắng trên mặt (ảnh Khoa thử
# 30/11/2026). Ảnh thờ: không làm đẹp, không đổi khuôn mặt; ảnh đen trắng thì giữ đen trắng (không tự tô màu).
_XOA = (
    "remove all dust, white specks, spots, scratches, scratch lines, stains, creases, mold and noise, reconstruct small "
    "missing or damaged areas, keep the same face, age, expression, hairstyle, clothes and composition"
)
LENH_DEN_TRANG = f"Restore and repair this old damaged black and white photo: {_XOA}, keep it black and white, natural photographic look."
LENH_MAU = f"Restore and repair this old damaged photo: {_XOA}, keep the original colors, natural photographic look."
LENH_TRANH = (
    "dust, white specks, spots, scratches, scratch lines, stains, creases, noise, grain, damaged photo, blurry, painting, "
    "illustration, cartoon, airbrushed, plastic skin, beauty filter, makeup, younger, different person, changed face, "
    "distorted face, extra people, text, watermark, frame, border"
)
LENH_TRANH_DEN_TRANG = LENH_TRANH + ", colorized, color photo"
# phục chế mạnh tay hơn, cho ra ảnh chân dung nét như ChatGPT làm (chưa bật cho người dùng: chỉ để so, bo_qwen.py so)
_DEP = (
    "into a clean, sharp, high quality portrait photograph: remove all dust, white specks, spots, scratches, stains, "
    "creases and noise, repair the damaged hair, face and clothes, bring out natural detail in the eyes, hair and skin, keep "
    "the same person, face shape, age, expression, hairstyle and composition"
)
LENH_DEP_DEN_TRANG = f"Restore this old damaged black and white photo {_DEP}, keep it black and white."
LENH_DEP_MAU = f"Restore this old damaged photo {_DEP}, keep the original colors."
# lệnh tới 30/11/2026 (giữ để so)
LENH_CU = (
    "Restore this old photograph. Remove scratches, dust, specks, spots, stains, creases, cracks, paper texture, and the "
    "glare and light reflections on the photo surface. Gently reduce noise and blur. Keep the person's face, identity, "
    "facial features, expression, age, hairstyle, clothing, pose, framing and background exactly the same. Keep the "
    "original colors and tones: if the photo is black and white or sepia, keep it black and white or sepia. Do not add or "
    "remove anything. Natural photographic result."
)
LENH_TRANH_CU = (
    "colorized, painting, illustration, cartoon, airbrushed, plastic skin, beauty filter, makeup, changed face, different "
    "person, younger, extra people, distorted face, text, watermark, frame, border"
)
# ảnh có độ lệch màu (không theo độ sáng) dưới ngưỡng này là ảnh đen trắng: ảnh thờ đen trắng ngả vàng của Khoa đo được 8,3;
# ảnh màu 50–64, ảnh màu phai 65% còn 17–21
NGUONG_DEN_TRANG = 12.0

DIEN_TICH = 1024 * 1024  # mô hình học ở cỡ khoảng 1 triệu điểm ảnh
# card cần còn trống chừng này GB mới nạp mô hình (cả lúc tính); RAM máy cần dư chừng này GB
CAN_CARD_GB = {"fp8": 40.0, "bf16": 44.0}
CAN_RAM_GB = {"fp8": 18.0, "bf16": 58.0}


def co_anh_ra(w: int, h: int, dien_tich: int = DIEN_TICH, buoc: int = 32, toi_thieu: int = 256, toi_da: int = 2048) -> tuple[int, int]:
    """Cỡ ảnh mô hình vẽ ra: giữ tỉ lệ ảnh gốc, khoảng `dien_tich` điểm, mỗi cạnh chia hết cho `buoc` (như diffusers tự
    tính cho ảnh mẫu). Ảnh thờ 900 x 1200 thành 896 x 1184; vẽ xong đổi về đúng cỡ ảnh gốc."""
    if w <= 0 or h <= 0:
        raise ValueError("cỡ ảnh không hợp lệ")
    ti_le = w / h
    rong = math.sqrt(dien_tich * ti_le)
    cao = rong / ti_le

    def tron(x: float) -> int:
        return int(min(max(round(x / buoc) * buoc, toi_thieu), toi_da))

    return tron(rong), tron(cao)


def doc_card(so: int = 0) -> tuple[float, float] | None:
    """(GB còn trống, GB tổng) của card số `so` theo nvidia-smi (không mở card trong máy sửa ảnh); không đọc được thì None."""
    exe = shutil.which("nvidia-smi")
    if not exe:
        return None
    try:
        r = subprocess.run([exe, f"--id={so}", "--query-gpu=memory.free,memory.total", "--format=csv,noheader,nounits"],
                           capture_output=True, text=True, timeout=15)
        if r.returncode != 0:
            return None
        trong, tong = (float(x) for x in r.stdout.strip().splitlines()[0].split(","))
    except (OSError, subprocess.SubprocessError, ValueError, IndexError):
        return None
    return trong / 1024, tong / 1024  # nvidia-smi ghi MiB


def doc_ram() -> float | None:
    """GB RAM còn dùng được (MemAvailable, tính cả bộ nhớ đệm đĩa nhả ra được); máy không phải Linux thì None."""
    try:
        for dong in Path("/proc/meminfo").read_text().splitlines():
            if dong.startswith("MemAvailable:"):
                return int(dong.split()[1]) / 1024 / 1024
    except (OSError, ValueError, IndexError):
        pass
    return None


def thieu_thu_vien() -> list[str]:
    return [t for t in THU_VIEN if importlib.util.find_spec(t) is None]


def thieu_mo_hinh(mo_hinh: str) -> str:
    """"" nếu mô hình đã tải đủ (thư mục riêng, hay bộ nhớ đệm của Hugging Face), không thì lý do. Không tải gì."""
    p = Path(mo_hinh).expanduser()
    if p.is_dir():
        goc = p
    elif mo_hinh.startswith(("/", "~", ".")):
        return f"không thấy thư mục mô hình {p} (QWEN_MO_HINH)"
    else:
        try:
            from huggingface_hub import snapshot_download

            goc = Path(snapshot_download(mo_hinh, local_files_only=True))  # chỉ tìm trong máy
        except Exception:  # noqa: BLE001
            return f"chưa tải mô hình: chạy  hf download {mo_hinh}"
    if not (goc / "model_index.json").exists():
        return f"{goc} không phải thư mục mô hình diffusers (thiếu model_index.json)"
    thieu: list[str] = []
    for phan in ("transformer", "text_encoder", "vae"):
        tm = goc / phan
        muc_luc = sorted(tm.glob("*.safetensors.index.json"))
        if muc_luc:
            try:
                tep = set(json.loads(muc_luc[0].read_text(encoding="utf-8"))["weight_map"].values())
            except (OSError, ValueError, KeyError, AttributeError):
                thieu.append(f"{phan}/{muc_luc[0].name}")
                continue
            thieu += [f"{phan}/{t}" for t in sorted(tep) if not (tm / t).exists()]
        elif not list(tm.glob("*.safetensors")):
            thieu.append(f"{phan}/*.safetensors")
    if thieu:
        return f"mô hình tải chưa xong (thiếu {len(thieu)} tệp, vd. {thieu[0]}): chạy lại  hf download {mo_hinh}"
    return ""


def do_lech_mau(anh) -> float:
    """Màu của ảnh lệch bao nhiêu so với "đen trắng nhuộm một tông": bỏ phần màu đi theo độ sáng (giấy ố vàng, ảnh nâu đỏ
    sepia đều ngả màu theo độ sáng), lấy mức lệch còn lại ở 10% điểm lệch nhiều nhất. Ảnh đen trắng thì nhỏ, ảnh màu thì lớn."""
    import numpy as np

    a = np.asarray(anh.convert("YCbCr").resize((192, 192)), dtype=float)
    y = a[..., 0].ravel()
    ngan = np.clip((y / 256 * 24).astype(int), 0, 23)
    du = []
    for c in (a[..., 1].ravel() - 128, a[..., 2].ravel() - 128):
        giua = np.zeros(24)
        for k in np.unique(ngan):
            giua[k] = np.median(c[ngan == k])
        du.append(c - giua[ngan])
    return float(np.percentile(np.hypot(du[0], du[1]), 90))


def la_den_trang(anh) -> bool:
    return do_lech_mau(anh) < NGUONG_DEN_TRANG


def la_het_bo_nho(e: BaseException) -> bool:
    return type(e).__name__ == "OutOfMemoryError" or "out of memory" in str(e).lower()


def _gon(e: BaseException) -> str:
    dong = (str(e).strip().splitlines() or [""])[0]
    return f"{type(e).__name__}: {dong[:160]}" if dong else type(e).__name__


def nap_that(bo: "BoQwen"):
    """Nạp mô hình thật lên card (cần các thư viện trong requirements-ai.txt)."""
    import torch
    from diffusers import QwenImageEditPlusPipeline, QwenImageTransformer2DModel

    if not torch.cuda.is_available():
        raise RuntimeError("torch không thấy card CUDA (cần torch bản có CUDA, xem requirements-ai.txt)")
    card = f"cuda:{bo.so_card}"
    if bo.cach == "bf16":
        pipe = QwenImageEditPlusPipeline.from_pretrained(bo.mo_hinh, torch_dtype=torch.bfloat16, local_files_only=True)
        pipe.enable_model_cpu_offload(device=card)
    else:
        # transformer nạp thẳng lên card (không qua RAM) rồi cất ở FP8: 38 GB còn 19 GB
        tf = QwenImageTransformer2DModel.from_pretrained(
            bo.mo_hinh, subfolder="transformer", torch_dtype=torch.bfloat16, device_map=card, local_files_only=True
        )
        tf.enable_layerwise_casting(storage_dtype=torch.float8_e4m3fn, compute_dtype=torch.bfloat16)
        gc.collect()
        torch.cuda.empty_cache()
        pipe = QwenImageEditPlusPipeline.from_pretrained(
            bo.mo_hinh, transformer=tf, torch_dtype=torch.bfloat16, local_files_only=True
        )
        pipe.to(card)
    pipe.set_progress_bar_config(disable=True)
    return pipe


def tao_seed_that(seed: int):
    import torch

    return torch.Generator(device="cpu").manual_seed(seed)


class BoQwen:
    """Ba hàm như mọi bộ sửa (tai / nha / sua), thêm san_sang / vi_sao_nghi để máy biết lúc nào nhận việc sửa AI.
    Đọc cấu hình từ biến môi trường (.env): QWEN_MO_HINH, QWEN_CACH, QWEN_BUOC, QWEN_CFG, QWEN_CARD, QWEN_CAN_GB,
    QWEN_TOI_DA_PHUT (xem README.md)."""

    def __init__(self, env=None, nap_pipe=nap_that, doc_card=doc_card, doc_ram=doc_ram, thieu_thu_vien=thieu_thu_vien,
                 thieu_mo_hinh=thieu_mo_hinh, tao_seed=tao_seed_that, dong_ho=time.monotonic):
        env = os.environ if env is None else env

        def lay(k: str, mac_dinh: str) -> str:
            return (env.get(k) or "").strip() or mac_dinh

        self.mo_hinh = lay("QWEN_MO_HINH", MO_HINH)
        self.cach = lay("QWEN_CACH", "fp8").lower()
        if self.cach not in CAN_CARD_GB:
            raise ValueError(f"QWEN_CACH phải là fp8 hoặc bf16, đang là {self.cach!r}")
        self.buoc = int(lay("QWEN_BUOC", "30"))
        self.cfg = float(lay("QWEN_CFG", "4"))
        self.so_card = int(lay("QWEN_CARD", "0"))
        self.can_gb = float(lay("QWEN_CAN_GB", str(CAN_CARD_GB[self.cach])))
        self.toi_da_giay = float(lay("QWEN_TOI_DA_PHUT", "10")) * 60
        self.lenh_rieng = lay("QWEN_LENH", "")              # (để thử) lệnh riêng thay lệnh mặc định
        self.lenh_tranh_rieng = lay("QWEN_LENH_TRANH", "")
        if not (1 <= self.buoc <= 100 and 1 <= self.cfg <= 20 and self.so_card >= 0 and self.toi_da_giay > 0):
            raise ValueError("QWEN_BUOC (1-100), QWEN_CFG (1-20), QWEN_CARD, QWEN_TOI_DA_PHUT có giá trị không hợp lệ")
        # hiện trong bảng may_sua_anh trên Supabase, vd. "qwen-image-edit-2511-fp8"
        self.ten = f"{Path(self.mo_hinh.rstrip('/')).name.lower()}-{self.cach}"[:40]

        self._nap_pipe = nap_pipe
        self._doc_card = doc_card
        self._doc_ram = doc_ram
        self._thieu_thu_vien = thieu_thu_vien
        self._thieu_mo_hinh = thieu_mo_hinh
        self._tao_seed = tao_seed
        self.dong_ho = dong_ho

        self.pipe = None
        self.dung = None                  # threading.Event của máy sửa ảnh: đặt thì thôi ảnh đang làm (máy đang tắt)
        self.nghi_toi = float("-inf")     # tạm nghỉ sửa AI tới lúc này (card hết bộ nhớ, nạp lỗi, chạy quá lâu)
        self.ly_do_nghi = ""
        self._kiem = (float("-inf"), "")  # (lúc, lý do) lần xem điều kiện gần nhất: xem lại sau 30 giây
        self._bat_dau = 0.0

    # ---------- máy hỏi trước khi nhận việc sửa AI ----------
    def san_sang(self) -> bool:
        return not self.vi_sao_nghi()

    def vi_sao_nghi(self) -> str:
        bay = self.dong_ho()
        if bay < self.nghi_toi:
            return self.ly_do_nghi
        if self.pipe is not None:
            return ""
        luc, ly_do = self._kiem
        if bay - luc >= 30:
            ly_do = self.kiem_tra()
            self._kiem = (bay, ly_do)
        return ly_do

    def kiem_tra(self) -> str:
        """Lý do chưa nạp được mô hình lúc này ("" là nạp được): thư viện, mô hình, card, RAM."""
        thieu = self._thieu_thu_vien()
        if thieu:
            return f"chưa cài {', '.join(thieu)}: pip install -r requirements-ai.txt"
        ly_do = self._thieu_mo_hinh(self.mo_hinh)
        if ly_do:
            return ly_do
        card = self._doc_card(self.so_card)
        if card is None:
            return f"không đọc được card số {self.so_card} (nvidia-smi)"
        trong, tong = card
        if trong < self.can_gb:
            return f"card đang bận: còn trống {trong:.1f} / {tong:.0f} GB, cần {self.can_gb:.0f} GB (QWEN_CAN_GB)"
        ram = self._doc_ram()
        can_ram = CAN_RAM_GB[self.cach]
        if ram is not None and ram < can_ram:
            goi_y = ", hay dùng QWEN_CACH=fp8" if self.cach == "bf16" else ""
            return f"RAM máy còn trống {ram:.0f} GB, cần khoảng {can_ram:.0f} GB{goi_y}"
        return ""

    def _tam_nghi(self, giay: float, ly_do: str) -> TamNghi:
        self.nghi_toi = self.dong_ho() + giay
        self.ly_do_nghi = ly_do
        log.error("tạm nghỉ sửa AI %d phút: %s", int(giay // 60), ly_do)
        return TamNghi(ly_do)

    # ---------- nạp / nhả ----------
    def tai(self) -> None:
        if self.pipe is not None:
            return
        bat_dau = self.dong_ho()
        log.info("sửa AI: đang nạp %s (%s) lên card %d...", self.mo_hinh, self.cach, self.so_card)
        loi = None
        try:
            pipe = self._nap_pipe(self)
        except Exception as e:  # noqa: BLE001
            loi = (la_het_bo_nho(e), _gon(e))
            if not loi[0]:
                log.exception("sửa AI: chưa nạp được mô hình")
        if loi is not None:
            # (dọn ở ngoài khối except: lỗi cũ không còn giữ phần mô hình đã nạp dở, nhả hẳn khỏi card được)
            self._don_card()
            het_bo_nho, mo_ta = loi
            if het_bo_nho:
                raise self._tam_nghi(600, f"card không đủ bộ nhớ để nạp mô hình ({mo_ta})")
            raise self._tam_nghi(900, f"chưa nạp được mô hình: {mo_ta}")
        self.pipe = pipe
        log.info("sửa AI: đã nạp xong trong %d giây%s", int(self.dong_ho() - bat_dau), self._card_dang_giu())

    def nha(self) -> None:
        if self.pipe is None:
            return
        self.pipe = None
        self._don_card()
        log.info("sửa AI: đã nhả mô hình khỏi card")

    def _card_dang_giu(self) -> str:
        torch = sys.modules.get("torch")
        try:
            if torch is not None and torch.cuda.is_available() and torch.cuda.is_initialized():
                return f", card đang giữ {torch.cuda.memory_allocated(self.so_card) / 2**30:.1f} GB"
        except Exception:  # noqa: BLE001
            pass
        return ""

    @staticmethod
    def _don_card() -> None:
        gc.collect()
        torch = sys.modules.get("torch")
        try:
            if torch is not None and torch.cuda.is_available():
                torch.cuda.empty_cache()
        except Exception:  # noqa: BLE001
            pass

    # ---------- sửa một ảnh ----------
    def _moi_buoc(self, pipe, i, t, kwargs):
        """diffusers gọi sau mỗi bước: máy đang tắt thì thôi (ảnh về hàng chờ), chạy quá lâu thì thôi và tạm nghỉ."""
        if self.dung is not None and self.dung.is_set():
            raise TamNghi("máy đang tắt: ảnh này sẽ làm lại khi máy bật")
        if self.dong_ho() - self._bat_dau > self.toi_da_giay:
            self.pipe = None  # nhả luôn cho card về cho việc khác (dọn trong sua)
            raise self._tam_nghi(
                1800, f"sửa một ảnh quá {int(self.toi_da_giay // 60)} phút (card bận việc khác, hay thiếu RAM?)"
            )
        return kwargs

    def lenh_cho(self, anh) -> tuple[str, str]:
        """(lệnh, lệnh tránh) cho ảnh này: ảnh đen trắng thì giữ đen trắng, ảnh màu thì giữ màu. QWEN_LENH / QWEN_LENH_TRANH
        trong .env thì dùng thay (để thử lệnh khác mà không sửa mã)."""
        den_trang = la_den_trang(anh)
        lenh = self.lenh_rieng or (LENH_DEN_TRANG if den_trang else LENH_MAU)
        tranh = self.lenh_tranh_rieng or (LENH_TRANH_DEN_TRANG if den_trang else LENH_TRANH)
        return lenh, tranh

    def ve(self, goc, lenh: str, tranh: str, buoc: int | None = None, cfg: float | None = None):
        """Chạy mô hình trên ảnh goc (PIL, RGB), trả ảnh PIL đúng cỡ ảnh gốc."""
        from PIL import Image

        if self.pipe is None:  # (vd. vừa nhả vì hết bộ nhớ: nạp lại)
            self.tai()
        buoc = buoc or self.buoc
        rong, cao = co_anh_ra(goc.width, goc.height)
        kw = dict(
            image=[goc],
            prompt=lenh,
            negative_prompt=tranh,
            true_cfg_scale=cfg or self.cfg,
            height=cao,
            width=rong,
            num_inference_steps=buoc,
            num_images_per_prompt=1,
            generator=self._tao_seed(0),
            output_type="pil",
            callback_on_step_end=self._moi_buoc,
        )
        if getattr(getattr(getattr(self.pipe, "transformer", None), "config", None), "guidance_embeds", False):
            kw["guidance_scale"] = 1.0
        self._bat_dau = self.dong_ho()
        loi = None
        try:
            ra = self.pipe(**kw).images[0]
        except TamNghi as e:  # máy đang tắt / chạy quá lâu (_moi_buoc)
            loi = TamNghi(str(e))
        except Exception as e:  # noqa: BLE001
            if not la_het_bo_nho(e):
                raise
            self.pipe = None
            loi = self._tam_nghi(300, f"card hết bộ nhớ khi sửa ảnh ({_gon(e)})")
        if loi is not None:
            # lỗi mới (không mang theo lỗi cũ), dọn ở ngoài khối except: không còn gì giữ mô hình, nhả hẳn khỏi card được
            if self.pipe is None:
                self._don_card()
                log.info("sửa AI: đã nhả mô hình khỏi card")
            raise loi
        log.info("sửa AI xong: %d giây (%d bước, %d x %d)", int(self.dong_ho() - self._bat_dau), buoc, rong, cao)
        ra = ra.convert("RGB")
        if ra.size != goc.size:  # trả đúng cỡ ảnh gốc (app giữ khung 3:4 của ảnh thờ)
            ra = ra.resize(goc.size, Image.LANCZOS)
        return ra

    def sua(self, du_lieu: bytes) -> bytes:
        goc = mo_anh(du_lieu)
        if min(goc.size) < 64:
            raise AnhHong("Ảnh quá nhỏ để sửa. Bạn thử ảnh rõ hơn.")
        lenh, tranh = self.lenh_cho(goc)
        log.info("sửa AI: ảnh %s", "đen trắng" if lenh == LENH_DEN_TRANG else "màu" if lenh == LENH_MAU else "(lệnh riêng)")
        ra = self.ve(goc, lenh, tranh)
        buf = io.BytesIO()
        ra.save(buf, "JPEG", quality=92, optimize=True)  # không chép EXIF
        return buf.getvalue()


# Các cách sửa đem ra so (bo_qwen.py so): (tên, mô tả không dấu để in lên ảnh ghép, lệnh, lệnh tránh, bước, cfg).
# Lệnh None: lệnh mặc định tự chọn theo ảnh (đen trắng / màu).
CACH_SO = [
    ("cu", "lenh cu (truoc 1/12)", LENH_CU, LENH_TRANH_CU, None, None),
    ("moi", "lenh moi (mac dinh)", None, None, None, None),
    ("manh", "lenh moi, 40 buoc, cfg 5", None, None, 40, 5.0),
    ("dep", "phuc che manh tay (nhu ChatGPT)", "dep", None, None, None),
]


def ghep_luoi(anh: list, cot: int = 3, rong: int = 600):
    """Ghép các ảnh (nhãn, PIL) thành một lưới có nhãn ở trên mỗi ảnh, để xem trên điện thoại."""
    from PIL import Image, ImageDraw, ImageFont

    try:
        chu = ImageFont.load_default(size=26)
    except TypeError:  # Pillow cũ
        chu = ImageFont.load_default()
    o = []
    for nhan, im in anh:
        cao = round(im.height * rong / im.width)
        o.append((nhan, im.convert("RGB").resize((rong, cao), Image.LANCZOS)))
    cao_o = max(im.height for _, im in o) + 44
    hang = (len(o) + cot - 1) // cot
    luoi = Image.new("RGB", (cot * rong + (cot - 1) * 10, hang * cao_o + (hang - 1) * 10), (255, 255, 255))
    ve = ImageDraw.Draw(luoi)
    for k, (nhan, im) in enumerate(o):
        x, y = (k % cot) * (rong + 10), (k // cot) * (cao_o + 10)
        ve.text((x + 8, y + 8), nhan, fill=(0, 0, 0), font=chu)
        luoi.paste(im, (x, y + 44))
    return luoi


def so_sanh(bo: "BoQwen", du_lieu: bytes, thu_muc: Path, ten: str, da_giao: bytes | None = None,
             so_voi: tuple[str, bytes] | None = None) -> Path:
    """Chạy các cách trong CACH_SO trên một ảnh (nạp mô hình một lần), ghi từng ảnh và một ảnh ghép <ten>-so-sanh.jpg.
    da_giao: ảnh máy đã giao cho người dùng (lệnh cũ) thì đưa vào ảnh ghép, khỏi chạy lại cách "cu". so_voi: (nhãn, ảnh)
    làm ở chỗ khác (vd. ChatGPT) để đặt cạnh."""
    goc = mo_anh(du_lieu)
    thu_muc.mkdir(parents=True, exist_ok=True)
    den_trang = la_den_trang(goc)
    anh = [(f"goc ({'den trang' if den_trang else 'mau'}, lech mau {do_lech_mau(goc):.1f})", goc)]
    if da_giao is not None:
        anh.append(("da giao (lenh cu)", mo_anh(da_giao)))
    if so_voi is not None:
        anh.append((so_voi[0], mo_anh(so_voi[1])))
    for ten_cach, mo_ta, lenh, tranh, buoc, cfg in CACH_SO:
        if ten_cach == "cu" and da_giao is not None:
            continue
        if lenh == "dep":
            lenh = LENH_DEP_DEN_TRANG if den_trang else LENH_DEP_MAU
            tranh = LENH_TRANH_DEN_TRANG if den_trang else LENH_TRANH
        elif lenh is None:
            lenh, tranh = bo.lenh_cho(goc)
        t0 = time.monotonic()
        im = bo.ve(goc, lenh, tranh, buoc, cfg)
        giay = time.monotonic() - t0
        im.save(thu_muc / f"{ten}-{ten_cach}.jpg", quality=92)
        print(f"  {ten_cach}: {giay:.0f} giây -> {thu_muc / f'{ten}-{ten_cach}.jpg'}")
        anh.append((f"{ten_cach}: {mo_ta} ({giay:.0f}s)", im))
    dich = thu_muc / f"{ten}-so-sanh.jpg"
    ghep_luoi(anh).save(dich, quality=90)
    return dich


def _anh_so_sanh(args: list[str]) -> tuple[bytes, bytes | None, str]:
    """Ảnh để so: file ảnh, hay ảnh gốc của một việc sửa AI trên Supabase (--viec <mã>, không ghi gì: việc mới nhất), kèm
    ảnh máy đã giao nếu còn trong kho."""
    if "--so-voi" in args:
        k = args.index("--so-voi")
        args = args[:k] + args[k + 2:]
    if args and args[0] != "--viec":
        p = Path(args[0])
        return p.read_bytes(), None, p.stem
    from supabase_api import LoiApi, SupabaseApi

    url, khoa = os.environ.get("SUPABASE_URL", "").strip(), os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    if not url or not khoa:
        raise SystemExit("Thiếu SUPABASE_URL / SUPABASE_SECRET_KEY trong .env (hay đưa file ảnh: bo_qwen.py so anh.jpg)")
    api = SupabaseApi(url, khoa)
    viec = api.tim_viec(args[1] if len(args) > 1 else None)
    if not viec:
        raise SystemExit("Không thấy việc sửa AI nào trên Supabase")
    try:
        goc = api.tai_ve(viec["anh_goc"])
    except LoiApi:
        raise SystemExit("Ảnh gốc của việc này đã dọn khỏi kho (người dùng đã chọn xong): đưa file ảnh, bo_qwen.py so anh.jpg") from None
    da_giao = None
    if viec.get("anh_xong"):
        try:
            da_giao = api.tai_ve(viec["anh_xong"])
        except LoiApi:
            pass
    return goc, da_giao, f"viec-{str(viec['id'])[:8]}"


def _chay(args: list[str]) -> int:
    """python3 bo_qwen.py kiem | thu anh1.jpg [anh2.jpg ...] | so [anh.jpg | --viec <mã>] [--so-voi anh_khac.png]"""
    if not args or args[0] not in ("kiem", "thu", "so") or (args[0] == "thu" and len(args) < 2):
        print(__doc__)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    from may_sua_anh import doc_env

    doc_env(Path(__file__).with_name(".env"))
    bo = BoQwen()
    anh_so = _anh_so_sanh(args[1:]) if args[0] == "so" else None  # lấy ảnh trước khi nạp mô hình (khỏi chờ nạp rồi mới báo lỗi)
    card, ram = bo._doc_card(bo.so_card), bo._doc_ram()
    print(f"Mô hình {bo.mo_hinh}, nạp kiểu {bo.cach}, {bo.buoc} bước, cfg {bo.cfg:g}")
    print(f"Card số {bo.so_card}: " + (f"còn trống {card[0]:.1f} / {card[1]:.0f} GB, cần {bo.can_gb:.0f} GB" if card else "không đọc được (nvidia-smi)"))
    print("RAM còn trống: " + (f"{ram:.0f} GB, cần khoảng {CAN_RAM_GB[bo.cach]:.0f} GB" if ram is not None else "không rõ"))
    ly_do = bo.kiem_tra()
    print("=> " + (f"CHƯA: {ly_do}" if ly_do else "ĐỦ: máy sửa ảnh sẽ nhận việc sửa AI"))
    if ly_do or args[0] == "kiem":
        return 1 if ly_do else 0

    import torch

    t0 = time.monotonic()
    try:
        bo.tai()
    except TamNghi as e:
        print(f"Chưa nạp được: {e}")
        return 1
    print(f"Nạp mô hình: {time.monotonic() - t0:.0f} giây")
    if anh_so is not None:
        goc, da_giao, ten = anh_so
        so_voi = None
        if "--so-voi" in args and args.index("--so-voi") + 1 < len(args):
            p = Path(args[args.index("--so-voi") + 1])
            so_voi = (f"{p.stem[:24]} (de so)", p.read_bytes())
        dich = so_sanh(bo, goc, Path(__file__).with_name("so-sanh"), ten, da_giao, so_voi)
        print(f"Ảnh ghép để so: {dich}  (ảnh của người dùng: xem xong thì xoá thư mục so-sanh)")
        bo.nha()
        return 0
    for ten in args[1:]:
        p = Path(ten)
        torch.cuda.reset_peak_memory_stats(bo.so_card)
        t0 = time.monotonic()
        try:
            ra = bo.sua(p.read_bytes())
        except (OSError, AnhHong, TamNghi) as e:
            print(f"{p.name}: chưa sửa được ({e})")
            continue
        dich = p.with_name(f"{p.stem}.qwen-{bo.cach}.jpg")
        dich.write_bytes(ra)
        print(f"{p.name}: {time.monotonic() - t0:.0f} giây, card dùng nhiều nhất "
              f"{torch.cuda.max_memory_allocated(bo.so_card) / 2**30:.1f} GB -> {dich}")
    bo.nha()
    return 0


if __name__ == "__main__":
    sys.exit(_chay(sys.argv[1:]))
