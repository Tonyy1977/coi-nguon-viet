"""Bộ sửa ảnh AI (việc loại sua_ai): gửi ảnh qua Runware, mô hình Qwen-Image-Edit-2511, để xoá vết trầy, bụi, bóng loá
mà giữ nguyên khuôn mặt. Khoa chốt 30/11/2026: dùng thử Runware (trả theo lượt dùng, không thuê bao), ra chính thức rồi tính.

Máy này không cần card đồ hoạ cho việc này: chỉ gửi ảnh đi, nhận ảnh về (https://api.runware.ai/v1). Khoá RUNWARE_API_KEY chỉ
nằm trong .env của máy sửa ảnh. Tiền đã chi trong tháng ghi ở chi_tieu_runware.json (cạnh file này); vượt trần
RUNWARE_TRAN_THANG_USD thì máy thôi nhận việc sửa AI tới tháng sau, làm sáng vẫn chạy. Khoá sai / hết tiền trong tài khoản
Runware thì trả việc về hàng chờ và tạm nghỉ sửa AI một lúc (không ai bị trừ lượt: giao xong mới trừ).

Chỉ dùng thư viện có sẵn của Python (urllib) và Pillow.
"""
from __future__ import annotations

import base64
import io
import json
import logging
import socket
import time
import urllib.error
import urllib.request
import uuid
from pathlib import Path

from bo_sua import TOI_DA_DIEM_ANH, AnhHong, TamNghi

log = logging.getLogger("may-sua-anh")

URL = "https://api.runware.ai/v1"
MO_HINH = "alibaba:qwen-image-edit@2511"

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
# không có giá trong câu trả lời thì tính chừng này (cao hơn giá thật, để trần chi tiêu không bị vượt)
UOC_TINH_USD = 0.06


def kich_thuoc_ai(w: int, h: int, canh_dai: int = 1024, toi_thieu: int = 512, toi_da: int = 2048, buoc: int = 16) -> tuple[int, int]:
    """Cỡ ảnh gửi Runware: giữ tỉ lệ ảnh, cạnh dài khoảng canh_dai (ảnh thờ 3:4 thành 768 x 1024), mỗi cạnh trong
    [toi_thieu, toi_da] (giới hạn của mô hình) và chia hết cho buoc."""
    if w <= 0 or h <= 0:
        raise ValueError("cỡ ảnh không hợp lệ")
    if w >= h:
        rong, cao = float(canh_dai), canh_dai * h / w
    else:
        rong, cao = canh_dai * w / h, float(canh_dai)
    ngan = min(rong, cao)
    if ngan < toi_thieu:  # ảnh dài quá: phóng lên cho cạnh ngắn đủ tối thiểu
        rong, cao = rong * toi_thieu / ngan, cao * toi_thieu / ngan

    def tron(x: float) -> int:
        return int(min(max(round(x / buoc) * buoc, toi_thieu), toi_da))

    return tron(rong), tron(cao)


class SoChiTieu:
    """Tiền đã chi cho Runware trong tháng (theo giờ máy), ghi ra file để tắt / mở máy không mất."""

    def __init__(self, tep: Path, dong_ho=time.time):
        self.tep = tep
        self.dong_ho = dong_ho
        self._du_lieu: dict | None = None

    def thang(self) -> str:
        return time.strftime("%Y-%m", time.localtime(self.dong_ho()))

    def _doc(self) -> dict:
        if self._du_lieu is None:
            try:
                self._du_lieu = json.loads(self.tep.read_text(encoding="utf-8"))
            except (OSError, ValueError):
                self._du_lieu = {}
        if self._du_lieu.get("thang") != self.thang():
            self._du_lieu = {"thang": self.thang(), "usd": 0.0, "so_anh": 0}
        return self._du_lieu

    def da_chi(self) -> float:
        return float(self._doc().get("usd", 0.0))

    def so_anh(self) -> int:
        return int(self._doc().get("so_anh", 0))

    def cong(self, usd: float) -> None:
        d = self._doc()
        d["usd"] = round(float(d.get("usd", 0.0)) + float(usd), 6)
        d["so_anh"] = int(d.get("so_anh", 0)) + 1
        tam = self.tep.with_suffix(".tmp")
        tam.write_text(json.dumps(d), encoding="utf-8")
        tam.replace(self.tep)


class LoiRunware(Exception):
    def __init__(self, ma: int, loi: list[dict] | None, noi_dung: str = ""):
        self.ma = ma
        self.loi = loi or []
        mo_ta = "; ".join(f"{e.get('code', '?')}: {e.get('message', '')}" for e in self.loi) or noi_dung[:300]
        super().__init__(f"Runware HTTP {ma}: {mo_ta}")

    def la_het_tien(self) -> bool:
        chu = " ".join(f"{e.get('code', '')} {e.get('message', '')}" for e in self.loi).lower()
        return self.ma == 402 or any(k in chu for k in ("insufficient", "credit", "balance", "payment"))

    def la_sai_khoa(self) -> bool:
        chu = " ".join(f"{e.get('code', '')} {e.get('message', '')}" for e in self.loi).lower()
        return self.ma in (401, 403) or "apikey" in chu.replace(" ", "") or "unauthori" in chu


class BoRunware:
    ten = "runware-2511"

    def __init__(self, khoa: str, so: SoChiTieu, tran_thang: float = 20.0, mo_hinh: str = MO_HINH, buoc: int | None = None,
                 url: str = URL, cho_giay: float = 150, cho_toi_da: float = 300, nhip_hoi: float = 3,
                 dong_ho=time.time, ngu=time.sleep):
        self.khoa = khoa
        self.so = so
        self.tran_thang = tran_thang
        self.mo_hinh = mo_hinh
        self.buoc = buoc
        self.url = url
        self.cho_giay = cho_giay          # chờ một lần gọi (Runware giữ tối đa 120 giây rồi trả "processing")
        self.cho_toi_da = cho_toi_da      # chờ cả việc (kể cả hỏi lại) tối đa chừng này giây
        self.nhip_hoi = nhip_hoi
        self.dong_ho = dong_ho
        self.ngu = ngu
        self.nghi_toi = 0.0               # tạm nghỉ sửa AI tới lúc này (khoá sai / hết tiền)
        self.ly_do_nghi = ""

    # ---------- máy hỏi trước khi nhận việc sửa AI ----------
    def san_sang(self) -> bool:
        return self.dong_ho() >= self.nghi_toi and self.so.da_chi() < self.tran_thang

    def vi_sao_nghi(self) -> str:
        if self.dong_ho() < self.nghi_toi:
            return self.ly_do_nghi
        if self.so.da_chi() >= self.tran_thang:
            return f"đã chi ${self.so.da_chi():.2f} tháng này, chạm trần ${self.tran_thang:.2f} (RUNWARE_TRAN_THANG_USD)"
        return ""

    def tai(self) -> None:
        pass

    def nha(self) -> None:
        pass

    # ---------- gọi Runware ----------
    def _goi(self, viec: list[dict]) -> dict:
        req = urllib.request.Request(
            self.url,
            data=json.dumps(viec).encode("utf-8"),
            method="POST",
            headers={"Authorization": f"Bearer {self.khoa}", "Content-Type": "application/json", "Accept": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=self.cho_giay) as r:
                tra = json.loads(r.read() or b"{}")
        except urllib.error.HTTPError as e:
            noi_dung = e.read().decode("utf-8", "replace")
            try:
                loi = json.loads(noi_dung).get("errors")
            except ValueError:
                loi = None
            raise LoiRunware(e.code, loi, noi_dung) from None
        except (urllib.error.URLError, socket.timeout, ConnectionError, TimeoutError) as e:
            raise ConnectionError(f"chưa tới được Runware: {e}") from None
        if isinstance(tra, dict) and tra.get("errors"):
            raise LoiRunware(200, tra["errors"])
        return tra if isinstance(tra, dict) else {}

    @staticmethod
    def _dong_cua(tra: dict, ma: str) -> dict | None:
        ds = [x for x in tra.get("data") or [] if isinstance(x, dict)]
        return next((x for x in ds if x.get("taskUUID") == ma), None) or (ds[0] if len(ds) == 1 else None)

    def _tam_nghi(self, giay: float, ly_do: str) -> TamNghi:
        self.nghi_toi = self.dong_ho() + giay
        self.ly_do_nghi = ly_do
        log.error("tạm nghỉ sửa AI %d phút: %s", int(giay // 60), ly_do)
        return TamNghi(ly_do)

    def sua(self, du_lieu: bytes) -> bytes:
        from PIL import Image, ImageOps

        Image.MAX_IMAGE_PIXELS = TOI_DA_DIEM_ANH
        try:
            goc = Image.open(io.BytesIO(du_lieu))
            goc.load()
        except Exception as e:  # noqa: BLE001
            raise AnhHong("Không mở được ảnh này. Bạn thử ảnh khác.") from e
        if goc.width * goc.height > TOI_DA_DIEM_ANH:
            raise AnhHong("Ảnh quá lớn. Bạn thử ảnh nhỏ hơn.")
        goc = ImageOps.exif_transpose(goc).convert("RGB")
        if min(goc.size) < 64:
            raise AnhHong("Ảnh quá nhỏ để sửa. Bạn thử ảnh rõ hơn.")
        rong, cao = kich_thuoc_ai(goc.width, goc.height)
        vao = io.BytesIO()
        goc.resize((rong, cao), Image.LANCZOS).save(vao, "JPEG", quality=92)
        ma = str(uuid.uuid4())
        viec = {
            "taskType": "imageInference",
            "taskUUID": ma,
            "model": self.mo_hinh,
            "positivePrompt": LENH,
            "negativePrompt": LENH_TRANH,
            "width": rong,
            "height": cao,
            "inputs": {"referenceImages": ["data:image/jpeg;base64," + base64.b64encode(vao.getvalue()).decode("ascii")]},
            "outputType": "base64Data",
            "outputFormat": "JPG",
            "outputQuality": 92,
            "includeCost": True,
            "numberResults": 1,
        }
        if self.buoc:
            viec["steps"] = int(self.buoc)

        bat_dau = self.dong_ho()
        try:
            dong = self._dong_cua(self._goi([viec]), ma)
            # quá 120 giây Runware trả "processing": hỏi lại tới khi xong
            while dong is not None and dong.get("status") == "processing" and not dong.get("imageBase64Data"):
                if self.dong_ho() - bat_dau > self.cho_toi_da:
                    raise TimeoutError(f"Runware chưa xong sau {int(self.cho_toi_da)} giây")
                self.ngu(self.nhip_hoi)
                dong = self._dong_cua(self._goi([{"taskType": "getResponse", "taskUUID": ma}]), ma)
        except LoiRunware as e:
            log.warning("%s", e)
            if e.la_het_tien():
                raise self._tam_nghi(3600, "tài khoản Runware hết tiền: nạp thêm ở runware.ai") from None
            if e.la_sai_khoa():
                raise self._tam_nghi(900, "khoá RUNWARE_API_KEY sai hoặc đã bị thu hồi") from None
            if e.ma == 429 or e.ma >= 500:
                raise RuntimeError(str(e)) from None  # Runware bận / lỗi phía họ: thử lại sau
            raise AnhHong("Chưa sửa được ảnh này bằng AI. Bạn thử ảnh khác.") from None
        if dong is None or dong.get("status") == "error" or not dong.get("imageBase64Data"):
            raise RuntimeError(f"Runware không trả ảnh: {json.dumps(dong)[:300] if dong else 'trống'}")
        cost = dong.get("cost")
        tien = float(cost) if isinstance(cost, (int, float)) else UOC_TINH_USD
        self.so.cong(tien)
        log.info("sửa AI xong: $%.4f, %d giây (tháng này %d ảnh, $%.2f / $%.2f)", tien, int(self.dong_ho() - bat_dau),
                 self.so.so_anh(), self.so.da_chi(), self.tran_thang)
        try:
            ra = Image.open(io.BytesIO(base64.b64decode(dong["imageBase64Data"])))
            ra.load()
        except Exception as e:  # noqa: BLE001
            raise RuntimeError("ảnh Runware trả về không mở được") from e
        # trả đúng cỡ ảnh gốc (app giữ khung 3:4 của ảnh thờ)
        ra = ra.convert("RGB")
        if ra.size != goc.size:
            ra = ra.resize(goc.size, Image.LANCZOS)
        buf = io.BytesIO()
        ra.save(buf, "JPEG", quality=92, optimize=True)
        return buf.getvalue()
