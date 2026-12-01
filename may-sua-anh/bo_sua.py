"""Bộ sửa ảnh: nhận ảnh gốc (byte JPEG/PNG), trả ảnh đã làm rõ (byte JPEG).

Bản này là bước LÀM SÁNG (việc loại lam_sang, miễn phí, không giới hạn): xoay đúng chiều theo EXIF, kéo dãn sáng tối giữ
nguyên màu, làm nét nhẹ. Việc sửa ảnh AI (sua_ai) do bo_qwen.py làm, ngay trên card của máy này. Muốn đổi bước làm sáng thì
viết một lớp mới cùng ba hàm tai / nha / sua rồi đặt BO_SUA=ten_file:TenLop trong .env, không phải sửa gì khác.

Ba hàm:
  tai()  nạp mô hình lên card (gọi trước ảnh đầu tiên, và sau mỗi lần đã nhả)
  nha()  nhả mô hình khỏi card khi rảnh lâu, để card về mức nghỉ (đỡ tốn điện)
  sua(b) sửa một ảnh; ảnh hỏng / không mở được thì ném AnhHong (báo lỗi luôn, không thử lại)

Yêu cầu: KHÔNG làm đẹp, không đổi khuôn mặt; chỉ làm rõ (bóng loá, nhoè, mờ, méo).
"""
from __future__ import annotations

import importlib
import io

# ảnh quá lớn thì từ chối (chống ảnh độc làm tràn bộ nhớ); ảnh thờ app gửi lên chỉ cỡ 900 x 1200
TOI_DA_DIEM_ANH = 40_000_000


class AnhHong(Exception):
    """Ảnh không mở được / không hợp lệ: báo lỗi cho người dùng, không thử lại."""


class TamNghi(Exception):
    """Bộ sửa tạm thời không làm được vì máy (card hết bộ nhớ, đang bận việc khác, máy đang tắt...), không phải vì ảnh: trả
    việc về hàng chờ, không tính là một lần thử. Bộ sửa tự biết lúc nào làm lại được (san_sang()); trong lúc đó máy không
    nhận loại việc này."""


def mo_anh(du_lieu: bytes):
    """Mở ảnh người dùng gửi (PIL, RGB, đã xoay đúng chiều theo EXIF). Ảnh hỏng / quá lớn thì AnhHong."""
    from PIL import Image, ImageOps

    Image.MAX_IMAGE_PIXELS = TOI_DA_DIEM_ANH
    try:
        im = Image.open(io.BytesIO(du_lieu))
        im.load()
    except Exception as e:  # noqa: BLE001
        raise AnhHong("Không mở được ảnh này. Bạn thử ảnh khác.") from e
    if im.width * im.height > TOI_DA_DIEM_ANH:
        raise AnhHong("Ảnh quá lớn. Bạn thử ảnh nhỏ hơn.")
    return ImageOps.exif_transpose(im).convert("RGB")


def bang_keo_sang(histogram: list[int], cat: float = 0.01, keo_toi_da: float = 1.8, ve_giua: float = 0.5) -> list[int]:
    """Bảng 256 giá trị kéo dãn độ sáng: bỏ 1% điểm tối nhất / sáng nhất, kéo phần còn lại cho rộng ra nhưng không quá
    keo_toi_da lần (ảnh mờ quá mà kéo hết cỡ thì cháy, bệt), dời độ sáng giữa về phía 127 một nửa (ảnh phai sáng quá thì
    sẫm lại, ảnh tối thì sáng lên)."""
    tong = sum(histogram)
    bo = tong * cat
    thap, dem = 0, 0
    while thap < 255 and dem + histogram[thap] <= bo:
        dem += histogram[thap]
        thap += 1
    cao, dem = 255, 0
    while cao > 0 and dem + histogram[cao] <= bo:
        dem += histogram[cao]
        cao -= 1
    if cao <= thap:
        return list(range(256))
    he_so = min(255 / (cao - thap), keo_toi_da)
    giua = (thap + cao) / 2
    nua = (cao - thap) * he_so / 2
    giua_moi = giua + (127.5 - giua) * ve_giua
    giua_moi = min(max(giua_moi, nua), 255 - nua)  # cả khoảng sau khi kéo vẫn nằm trong 0..255
    return [min(255, max(0, round((v - giua) * he_so + giua_moi))) for v in range(256)]


class BoSuaTam:
    ten = "tam-1"

    def tai(self) -> None:
        pass

    def nha(self) -> None:
        pass

    def sua(self, du_lieu: bytes) -> bytes:
        from PIL import Image, ImageFilter

        im = mo_anh(du_lieu)
        # chỉ đụng tới độ sáng (kênh Y), giữ nguyên hai kênh màu: không đổi màu da, màu áo
        y, cb, cr = im.convert("YCbCr").split()
        y = y.point(bang_keo_sang(y.histogram()))
        y = y.filter(ImageFilter.UnsharpMask(radius=2, percent=60, threshold=3))
        im = Image.merge("YCbCr", (y, cb, cr)).convert("RGB")
        ra = io.BytesIO()
        im.save(ra, "JPEG", quality=92, optimize=True)  # không chép EXIF: đã xoay đúng chiều, bỏ luôn vị trí / máy chụp
        return ra.getvalue()


def nap_bo_sua(ten: str = "bo_sua:BoSuaTam"):
    """BO_SUA dạng "ten_file:TenLop" (file .py nằm cạnh may_sua_anh.py hoặc trong PYTHONPATH)."""
    mo_dun, _, lop = ten.partition(":")
    if not mo_dun or not lop:
        raise ValueError(f"BO_SUA phải có dạng ten_file:TenLop, đang là {ten!r}")
    return getattr(importlib.import_module(mo_dun), lop)()
