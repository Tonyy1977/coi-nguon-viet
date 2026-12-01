"""Gọi Supabase từ máy sửa ảnh: hàm trong CSDL (PostgREST /rest/v1/rpc) và kho ảnh tạm (Storage /storage/v1).

Chỉ dùng thư viện có sẵn của Python (urllib), không cần cài gì thêm. Khoá bí mật (sb_secret_... hoặc service_role cũ) chỉ
nằm trên máy này: với khoá đó, các hàm dành cho máy sửa ảnh mới gọi được.
"""
from __future__ import annotations

import json
import socket
import urllib.error
import urllib.parse
import urllib.request

KHO = "sua-anh"


class LoiMang(Exception):
    """Không tới được Supabase (mất mạng, hết giờ chờ): thử lại sau."""


class LoiApi(Exception):
    """Supabase trả lỗi (mã HTTP >= 400)."""

    def __init__(self, ma: int, noi_dung: str):
        super().__init__(f"HTTP {ma}: {noi_dung[:300]}")
        self.ma = ma
        self.noi_dung = noi_dung


class SupabaseApi:
    def __init__(self, url: str, khoa: str, cho_giay: float = 30):
        self.url = url.rstrip("/")
        self.khoa = khoa
        self.cho_giay = cho_giay

    def _dau(self, them: dict | None = None) -> dict:
        # Khoá mới (sb_secret_...) không phải JWT: Supabase chỉ nhận ở apikey, hoặc ở Authorization khi giống hệt apikey.
        # Khoá cũ (JWT, bắt đầu bằng eyJ) thì gửi cả hai như trước.
        h = {"apikey": self.khoa, "Authorization": f"Bearer {self.khoa}"}
        if them:
            h.update(them)
        return h

    def _goi(self, phuong_thuc: str, duong: str, du_lieu: bytes | None = None, dau: dict | None = None) -> bytes:
        req = urllib.request.Request(self.url + duong, data=du_lieu, method=phuong_thuc, headers=self._dau(dau))
        try:
            with urllib.request.urlopen(req, timeout=self.cho_giay) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            raise LoiApi(e.code, e.read().decode("utf-8", "replace")) from None
        except (urllib.error.URLError, socket.timeout, ConnectionError, TimeoutError) as e:
            raise LoiMang(str(e)) from None

    # ---------- Hàm trong CSDL ----------
    def rpc(self, ten: str, doi_so: dict | None = None):
        tra = self._goi(
            "POST",
            f"/rest/v1/rpc/{ten}",
            json.dumps(doi_so or {}).encode("utf-8"),
            {"Content-Type": "application/json", "Accept": "application/json"},
        )
        return json.loads(tra) if tra else None

    def nhan_viec(self, may: str, phien_ban: str | None = None, loai: list[str] | None = None) -> dict | None:
        """loai: loại việc máy nhận (lam_sang, sua_ai); None thì như máy bản cũ (chỉ làm sáng)."""
        doi_so = {"p_may": may, "p_phien_ban": phien_ban}
        if loai is not None:
            doi_so["p_loai"] = list(loai)
        ds = self.rpc("nhan_viec_sua_anh", doi_so)
        return ds[0] if ds else None

    def xong_viec(self, viec: str, anh_xong: str) -> bool:
        return self.rpc("xong_viec_sua_anh", {"p_id": viec, "p_anh_xong": anh_xong}) is True

    def loi_viec(self, viec: str, loi: str, thu_lai: bool = True, khong_tinh: bool = False):
        """khong_tinh: trả về hàng chờ vì máy (không phải vì ảnh), không tính là một lần thử."""
        doi_so = {"p_id": viec, "p_loi": loi, "p_thu_lai": thu_lai}
        if khong_tinh:
            try:
                return self.rpc("loi_viec_sua_anh", {**doi_so, "p_khong_tinh": True})
            except LoiApi as e:
                if e.ma not in (400, 404):  # máy chủ chưa chạy 0006 (chưa có p_khong_tinh): báo như cũ
                    raise
        return self.rpc("loi_viec_sua_anh", doi_so)

    def tim_viec(self, viec: str | None = None, loai: str = "sua_ai") -> dict | None:
        """Một việc theo mã, hay việc loại `loai` mới nhất (id, anh_goc, anh_xong, trang_thai): cho bo_qwen.py so."""
        loc = f"id=eq.{urllib.parse.quote(viec)}" if viec else f"loai=eq.{urllib.parse.quote(loai)}&order=tao_luc.desc"
        tra = self._goi("GET", f"/rest/v1/viec_sua_anh?select=id,anh_goc,anh_xong,trang_thai&{loc}&limit=1", None,
                        {"Accept": "application/json"})
        ds = json.loads(tra or b"[]")
        return ds[0] if ds else None

    def bao_song(self, may: str) -> bool:
        """Báo "máy còn chạy" trong lúc đang làm một việc lâu (không nhận thêm việc)."""
        return self.rpc("bao_song_may_sua_anh", {"p_may": may}) is True

    def viec_can_don(self, gioi_han: int = 50) -> list[dict]:
        return self.rpc("viec_can_don_sua_anh", {"p_gioi_han": gioi_han}) or []

    def da_don(self, viec: list[str]) -> int:
        return int(self.rpc("da_don_sua_anh", {"p_ids": viec}) or 0)

    # ---------- Kho ảnh tạm ----------
    def _duong_kho(self, ten: str) -> str:
        return f"/storage/v1/object/{KHO}/" + urllib.parse.quote(ten, safe="/")

    def tai_ve(self, ten: str) -> bytes:
        return self._goi("GET", self._duong_kho(ten))

    def gui_len(self, ten: str, du_lieu: bytes) -> None:
        self._goi("POST", self._duong_kho(ten), du_lieu, {"Content-Type": "image/jpeg", "x-upsert": "true", "cache-control": "no-cache"})

    def xoa(self, ten: list[str]) -> None:
        if not ten:
            return
        self._goi(
            "DELETE",
            f"/storage/v1/object/{KHO}",
            json.dumps({"prefixes": ten}).encode("utf-8"),
            {"Content-Type": "application/json"},
        )
