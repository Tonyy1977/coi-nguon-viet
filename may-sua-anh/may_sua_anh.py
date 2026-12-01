"""Máy sửa ảnh của Cội Nguồn Việt: chạy trên máy của Khoa, lấy ảnh trong hàng đợi trên Supabase, làm rõ, gửi trả.

App không gọi thẳng máy này. Người dùng gửi ảnh vào kho tạm và tạo việc; máy này tự kết nối RA Supabase hỏi việc (không phải
mở cổng, người dùng không biết IP nhà), sửa xong gửi ảnh kết quả về kho rồi báo xong (giao xong mới trừ lượt). Máy tắt / mất
điện thì việc nằm chờ, bật lại làm tiếp; việc đang làm dở quá 15 phút được trả lại hàng chờ.

Mỗi lần hỏi việc là báo "máy còn chạy" (app hiện "máy đang nghỉ" khi quá 3 phút không thấy). Rảnh lâu thì nhả mô hình khỏi
card cho đỡ tốn điện. Cứ 10 phút dọn kho: xoá ảnh của việc người dùng đã lấy về, việc lỗi / huỷ, việc quá 7 ngày.

Chạy:  python3 may_sua_anh.py          (đọc .env cạnh file này; xem README.md)
"""
from __future__ import annotations

import json
import logging
import os
import signal
import socket
import sys
import threading
import time
import urllib.parse
import urllib.request
from pathlib import Path

from bo_sua import AnhHong, nap_bo_sua
from supabase_api import LoiApi, LoiMang, SupabaseApi

PHIEN_BAN = "1.0"
log = logging.getLogger("may-sua-anh")


def bao_qua_may_chu_nhac(nhac_url: str, khoa: str, cho_giay: float = 15):
    """Báo "ảnh đã làm rõ xong" tới máy đã gửi ảnh, qua máy chủ nhắc của bản web (web-host/nhac, POST /api/nhac/bao)."""

    def bao(viec: dict) -> bool:
        anh = viec.get("anh_tho")
        duong = "/ban-tho?lamRo=" + urllib.parse.quote(anh, safe="") if anh else "/ban-tho"
        body = {
            "endpoint": viec["bao_toi"],
            "title": "Ảnh thờ đã làm rõ xong",
            "body": "Mở Cội Nguồn Việt để xem trước / sau rồi chọn dùng ảnh nào.",
            "url": duong,
        }
        req = urllib.request.Request(
            nhac_url.rstrip("/") + "/api/nhac/bao",
            data=json.dumps(body).encode("utf-8"),
            method="POST",
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {khoa}"},
        )
        try:
            with urllib.request.urlopen(req, timeout=cho_giay) as r:
                return 200 <= r.status < 300
        except Exception as e:  # noqa: BLE001  (không báo được thì thôi: mở app vẫn thấy)
            log.info("chưa báo được (%s)", e)
            return False

    return bao


class MaySuaAnh:
    def __init__(self, api, bo, may_id: str, bao=None, nha_sau: float = 600, nhip: float = 5, nhip_ranh: float = 15,
                 don_moi: float = 600, dong_ho=time.monotonic):
        self.api = api
        self.bo = bo
        self.may_id = may_id
        self.bao = bao
        self.nha_sau = nha_sau          # rảnh chừng này giây thì nhả mô hình khỏi card
        self.nhip = nhip                # hỏi việc mỗi chừng này giây khi mới rảnh
        self.nhip_ranh = nhip_ranh      # rảnh lâu (quá nha_sau) thì hỏi thưa hơn
        self.don_moi = don_moi          # dọn kho mỗi chừng này giây
        self.dong_ho = dong_ho
        self.da_nap = False
        self.luc_viec = dong_ho()
        self.luc_don = float("-inf")

    # ---------- một việc ----------
    def lam(self, viec: dict) -> str:
        """Làm một việc. Trả về: xong / loi / thu-lai / mat (việc không còn: trả lại hàng chờ, tài khoản đã xoá...)."""
        vid = viec["id"]
        try:
            goc = self.api.tai_ve(viec["anh_goc"])
        except LoiApi as e:
            if e.ma in (400, 404):
                self.api.loi_viec(vid, "Không thấy ảnh gốc, bạn gửi lại nhé", False)
                return "loi"
            self.api.loi_viec(vid, "Chưa tải được ảnh gốc", True)
            return "thu-lai"
        except LoiMang:
            self.api.loi_viec(vid, "Chưa tải được ảnh gốc", True)
            return "thu-lai"
        try:
            if not self.da_nap:
                self.bo.tai()
                self.da_nap = True
            xong = self.bo.sua(goc)
        except AnhHong as e:
            self.api.loi_viec(vid, str(e) or "Không mở được ảnh này", False)
            return "loi"
        except Exception:  # noqa: BLE001
            log.exception("bộ sửa ảnh lỗi (việc %s)", vid)
            self.api.loi_viec(vid, "Máy sửa ảnh gặp lỗi, sẽ thử lại", True)
            return "thu-lai"
        duong = f"{viec['user_id']}/{vid}/xong.jpg"
        try:
            self.api.gui_len(duong, xong)
        except (LoiApi, LoiMang):
            self.api.loi_viec(vid, "Chưa gửi được ảnh kết quả", True)
            return "thu-lai"
        if not self.api.xong_viec(vid, duong):
            # việc không còn ở trạng thái đang sửa: bỏ ảnh vừa gửi cho khỏi nằm lại trong kho
            try:
                self.api.xoa([duong])
            except (LoiApi, LoiMang):
                pass
            return "mat"
        if viec.get("bao_toi") and self.bao:
            self.bao(viec)
        return "xong"

    # ---------- dọn kho ----------
    def don_kho(self) -> int:
        n = 0
        while True:
            ds = self.api.viec_can_don(50)
            if not ds:
                return n
            ten = [x for v in ds for x in (v.get("anh_goc"), v.get("anh_xong")) if x]
            self.api.xoa(ten)
            n += self.api.da_don([v["id"] for v in ds])
            if len(ds) < 50:
                return n

    # ---------- vòng lặp ----------
    def mot_vong(self) -> bool:
        """Hỏi một việc và làm. Trả về True nếu vừa làm một việc (hỏi tiếp ngay)."""
        # bảng may_sua_anh trên Supabase ghi bản máy + bộ sửa đang chạy (vd. "1.0 tam-1"): biết ảnh đang làm bằng mô hình nào
        viec = self.api.nhan_viec(self.may_id, f"{PHIEN_BAN} {getattr(self.bo, 'ten', '?')}"[:60])
        bay_gio = self.dong_ho()
        if viec:
            ket_qua = self.lam(viec)
            log.info("việc %s: %s", viec["id"], ket_qua)
            self.luc_viec = self.dong_ho()
            return True
        if self.da_nap and bay_gio - self.luc_viec >= self.nha_sau:
            self.bo.nha()
            self.da_nap = False
            log.info("rảnh %d phút: nhả mô hình khỏi card", int(self.nha_sau // 60))
        if bay_gio - self.luc_don >= self.don_moi:
            self.luc_don = bay_gio
            try:
                n = self.don_kho()
                if n:
                    log.info("dọn kho: %d việc", n)
            except (LoiApi, LoiMang) as e:
                log.warning("dọn kho chưa được: %s", e)
        return False

    def nhip_hien_tai(self) -> float:
        return self.nhip if self.dong_ho() - self.luc_viec < self.nha_sau else self.nhip_ranh

    def chay(self, dung: threading.Event) -> None:
        cho_loi = 5.0
        log.info("máy sửa ảnh %s bắt đầu (bộ sửa: %s)", self.may_id, getattr(self.bo, "ten", type(self.bo).__name__))
        while not dung.is_set():
            try:
                lam_duoc = self.mot_vong()
                cho_loi = 5.0
            except LoiMang as e:
                log.warning("mất kết nối Supabase (%s), thử lại sau %ds", e, int(cho_loi))
                dung.wait(cho_loi)
                cho_loi = min(cho_loi * 2, 60)
                continue
            except LoiApi as e:
                log.error("Supabase báo lỗi: %s", e)
                dung.wait(cho_loi)
                cho_loi = min(cho_loi * 2, 60)
                continue
            if not lam_duoc:
                dung.wait(self.nhip_hien_tai())
        if self.da_nap:
            self.bo.nha()
        log.info("đã dừng")


def doc_env(tep: Path) -> None:
    """Đọc .env (KHOA=gia_tri mỗi dòng); biến đã có trong môi trường thì giữ."""
    if not tep.exists():
        return
    for dong in tep.read_text(encoding="utf-8").splitlines():
        dong = dong.strip()
        if not dong or dong.startswith("#") or "=" not in dong:
            continue
        k, v = dong.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")
    doc_env(Path(__file__).with_name(".env"))
    url = os.environ.get("SUPABASE_URL", "").strip()
    khoa = os.environ.get("SUPABASE_SECRET_KEY", "").strip()
    if not url.startswith(("https://", "http://127.0.0.1", "http://localhost")) or not khoa:
        print("Thiếu SUPABASE_URL hoặc SUPABASE_SECRET_KEY (xem .env.example).", file=sys.stderr)
        return 2
    if khoa.startswith("sb_publishable_"):
        print("SUPABASE_SECRET_KEY phải là khoá BÍ MẬT (sb_secret_...), không phải khoá công khai.", file=sys.stderr)
        return 2
    bo = nap_bo_sua(os.environ.get("BO_SUA", "bo_sua:BoSuaTam"))
    nhac_url = os.environ.get("NHAC_URL", "").strip()
    nhac_khoa = os.environ.get("NHAC_KHOA_MAY", "").strip()
    bao = bao_qua_may_chu_nhac(nhac_url, nhac_khoa) if nhac_url and nhac_khoa else None
    may = MaySuaAnh(
        SupabaseApi(url, khoa),
        bo,
        os.environ.get("MAY_ID", "").strip() or socket.gethostname()[:60],
        bao=bao,
        nha_sau=float(os.environ.get("NHA_SAU_PHUT", "10")) * 60,
        nhip=float(os.environ.get("NHIP_GIAY", "5")),
    )
    dung = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: dung.set())
    may.chay(dung)
    return 0


if __name__ == "__main__":
    sys.exit(main())
