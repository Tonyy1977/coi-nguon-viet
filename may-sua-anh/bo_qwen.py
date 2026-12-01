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

# Lệnh cho mô hình (tiếng Anh cho mô hình hiểu đúng nhất). Ảnh thờ: không làm đẹp, không tô màu, không đổi khuôn mặt.
LENH = (
    "Restore this old photograph. Remove scratches, dust, specks, spots, stains, creases, cracks, paper texture, and the "
    "glare and light reflections on the photo surface. Gently reduce noise and blur. Keep the person's face, identity, "
    "facial features, expression, age, hairstyle, clothing, pose, framing and background exactly the same. Keep the "
    "original colors and tones: if the photo is black and white or sepia, keep it black and white or sepia. Do not add or "
    "remove anything. Natural photographic result."
)
LENH_TRANH = (
    "colorized, painting, illustration, cartoon, airbrushed, plastic skin, beauty filter, makeup, changed face, different "
    "person, younger, extra people, distorted face, text, watermark, frame, border"
)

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

    def sua(self, du_lieu: bytes) -> bytes:
        from PIL import Image

        goc = mo_anh(du_lieu)
        if min(goc.size) < 64:
            raise AnhHong("Ảnh quá nhỏ để sửa. Bạn thử ảnh rõ hơn.")
        if self.pipe is None:  # (vd. vừa nhả vì hết bộ nhớ: nạp lại)
            self.tai()
        rong, cao = co_anh_ra(goc.width, goc.height)
        kw = dict(
            image=[goc],
            prompt=LENH,
            negative_prompt=LENH_TRANH,
            true_cfg_scale=self.cfg,
            height=cao,
            width=rong,
            num_inference_steps=self.buoc,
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
        log.info("sửa AI xong: %d giây (%d bước, %d x %d)", int(self.dong_ho() - self._bat_dau), self.buoc, rong, cao)
        ra = ra.convert("RGB")
        if ra.size != goc.size:  # trả đúng cỡ ảnh gốc (app giữ khung 3:4 của ảnh thờ)
            ra = ra.resize(goc.size, Image.LANCZOS)
        buf = io.BytesIO()
        ra.save(buf, "JPEG", quality=92, optimize=True)  # không chép EXIF
        return buf.getvalue()


def _chay(args: list[str]) -> int:
    """python3 bo_qwen.py kiem | thu anh1.jpg [anh2.jpg ...]"""
    if not args or args[0] not in ("kiem", "thu") or (args[0] == "thu" and len(args) < 2):
        print(__doc__)
        return 2
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    from may_sua_anh import doc_env

    doc_env(Path(__file__).with_name(".env"))
    bo = BoQwen()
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
