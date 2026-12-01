"""Máy sửa ảnh của Cội Nguồn Việt: chạy trên máy của Khoa, lấy ảnh trong hàng đợi trên Supabase, làm rõ, gửi trả.

Hai loại việc (Khoa chốt 30/11/2026): làm sáng (lam_sang, bo_sua.py, miễn phí, không giới hạn) và sửa ảnh AI (sua_ai,
bo_runware.py qua Runware, mỗi tài khoản 3 lượt). Có RUNWARE_API_KEY trong .env thì máy nhận cả hai, không thì chỉ làm sáng;
hết ngân sách tháng (RUNWARE_TRAN_THANG_USD) hay Runware báo khoá sai / hết tiền thì tạm chỉ làm sáng.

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

from bo_sua import AnhHong, TamNghi, nap_bo_sua
from supabase_api import LoiApi, LoiMang, SupabaseApi

PHIEN_BAN = "1.1"
log = logging.getLogger("may-sua-anh")


def bao_qua_may_chu_nhac(nhac_url: str, khoa: str, cho_giay: float = 15):
    """Báo "ảnh đã làm rõ xong" tới máy đã gửi ảnh, qua máy chủ nhắc của bản web (web-host/nhac, POST /api/nhac/bao)."""

    def bao(viec: dict) -> bool:
        anh = viec.get("anh_tho")
        duong = "/ban-tho?lamRo=" + urllib.parse.quote(anh, safe="") if anh else "/ban-tho"
        body = {
            "endpoint": viec["bao_toi"],
            "title": "Ảnh thờ đã sửa xong" if viec.get("loai") == "sua_ai" else "Ảnh thờ đã làm sáng xong",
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
                 don_moi: float = 600, dong_ho=time.monotonic, bo_ai=None):
        self.api = api
        self.bo = bo                    # làm sáng (lam_sang)
        self.bo_ai = bo_ai              # sửa ảnh AI (sua_ai); None: máy chỉ làm sáng
        self.may_id = may_id
        self.bao = bao
        self.nha_sau = nha_sau          # rảnh chừng này giây thì nhả mô hình khỏi card
        self.nhip = nhip                # hỏi việc mỗi chừng này giây khi mới rảnh
        self.nhip_ranh = nhip_ranh      # rảnh lâu (quá nha_sau) thì hỏi thưa hơn
        self.don_moi = don_moi          # dọn kho mỗi chừng này giây
        self.dong_ho = dong_ho
        self.da_nap: set[int] = set()   # bộ sửa nào đang nạp trên card
        self.luc_viec = dong_ho()
        self.luc_don = float("-inf")
        self.dang_nghi_ai = ""

    def loai_nhan(self) -> list[str]:
        """Loại việc nhận ở lần hỏi này: luôn làm sáng; sửa AI khi có bộ sửa AI và nó đang làm được."""
        ds = ["lam_sang"]
        if self.bo_ai is not None:
            if getattr(self.bo_ai, "san_sang", lambda: True)():
                ds.append("sua_ai")
                if self.dang_nghi_ai:
                    log.info("sửa AI: nhận việc lại")
                self.dang_nghi_ai = ""
            else:
                ly_do = getattr(self.bo_ai, "vi_sao_nghi", lambda: "")() or "tạm nghỉ"
                if ly_do != self.dang_nghi_ai:
                    log.warning("sửa AI: tạm không nhận việc (%s)", ly_do)
                self.dang_nghi_ai = ly_do
        return ds

    def phien_ban(self) -> str:
        """Ghi vào bảng may_sua_anh: bản máy + bộ sửa (vd. "1.1 tam-1+runware-2511")."""
        ten = getattr(self.bo, "ten", "?") + (f"+{getattr(self.bo_ai, 'ten', '?')}" if self.bo_ai is not None else "")
        return f"{PHIEN_BAN} {ten}"[:60]

    # ---------- một việc ----------
    def lam(self, viec: dict) -> str:
        """Làm một việc. Trả về: xong / loi / thu-lai / mat (việc không còn: trả lại hàng chờ, tài khoản đã xoá...)."""
        vid = viec["id"]
        ai = viec.get("loai") == "sua_ai"
        bo = self.bo_ai if ai else self.bo
        if bo is None:  # (không xảy ra: máy chỉ xin việc sửa AI khi có bộ sửa AI)
            self.api.loi_viec(vid, "Máy chưa bật sửa ảnh AI, sẽ thử lại", True)
            return "thu-lai"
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
            if id(bo) not in self.da_nap:
                bo.tai()
                self.da_nap.add(id(bo))
            xong = bo.sua(goc)
        except AnhHong as e:
            self.api.loi_viec(vid, str(e) or "Không mở được ảnh này", False)
            return "loi"
        except TamNghi:
            # khoá Runware sai / hết tiền: việc về lại hàng chờ, máy tạm chỉ nhận làm sáng
            self.api.loi_viec(vid, "Sửa ảnh AI đang tạm nghỉ, máy sẽ tự làm lại", True)
            return "thu-lai"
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
        # bảng may_sua_anh trên Supabase ghi bản máy + bộ sửa đang chạy, và loại việc máy đang nhận
        viec = self.api.nhan_viec(self.may_id, self.phien_ban(), self.loai_nhan())
        bay_gio = self.dong_ho()
        if viec:
            ket_qua = self.lam(viec)
            log.info("việc %s (%s): %s", viec["id"], viec.get("loai", "lam_sang"), ket_qua)
            self.luc_viec = self.dong_ho()
            return True
        if self.da_nap and bay_gio - self.luc_viec >= self.nha_sau:
            self.nha_het()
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

    def nha_het(self) -> None:
        for bo in (self.bo, self.bo_ai):
            if bo is not None and id(bo) in self.da_nap:
                bo.nha()
        self.da_nap.clear()

    def nhip_hien_tai(self) -> float:
        return self.nhip if self.dong_ho() - self.luc_viec < self.nha_sau else self.nhip_ranh

    def chay(self, dung: threading.Event) -> None:
        cho_loi = 5.0
        log.info("máy sửa ảnh %s bắt đầu (%s)", self.may_id, self.phien_ban())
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
            self.nha_het()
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


def tao_bo_ai(env) -> object | None:
    """Bộ sửa ảnh AI: BO_AI=ten_file:TenLop nếu có (vd. mô hình chạy ngay trên card của máy này, cùng ba hàm tai / nha /
    sua như bo_sua.py), không thì Runware nếu .env có RUNWARE_API_KEY; không có cả hai thì máy chỉ làm sáng."""
    if env.get("BO_AI", "").strip():
        bo = nap_bo_sua(env["BO_AI"].strip())
        log.info("sửa AI: bật (%s)", getattr(bo, "ten", type(bo).__name__))
        return bo
    khoa = env.get("RUNWARE_API_KEY", "").strip()
    if not khoa:
        log.info("sửa AI: tắt (chưa có RUNWARE_API_KEY trong .env), máy chỉ làm sáng")
        return None
    from bo_runware import MO_HINH, URL, BoRunware, SoChiTieu

    tran = float(env.get("RUNWARE_TRAN_THANG_USD", "20") or 20)
    buoc = env.get("RUNWARE_BUOC", "").strip()
    bo = BoRunware(
        khoa,
        SoChiTieu(Path(__file__).with_name("chi_tieu_runware.json")),
        tran_thang=tran,
        mo_hinh=env.get("RUNWARE_MO_HINH", "").strip() or MO_HINH,
        buoc=int(buoc) if buoc else None,
        url=env.get("RUNWARE_URL", "").strip() or URL,  # (chỉ để thử với Runware giả)
    )
    log.info("sửa AI: bật (Runware %s, trần $%.2f/tháng, tháng này đã chi $%.2f cho %d ảnh)", bo.mo_hinh, tran,
             bo.so.da_chi(), bo.so.so_anh())
    return bo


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
    bo_ai = tao_bo_ai(os.environ)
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
        bo_ai=bo_ai,
    )
    dung = threading.Event()
    for sig in (signal.SIGINT, signal.SIGTERM):
        signal.signal(sig, lambda *_: dung.set())
    may.chay(dung)
    return 0


if __name__ == "__main__":
    sys.exit(main())
