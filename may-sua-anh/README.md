# Máy sửa ảnh (Làm rõ ảnh thờ)

Chạy trên máy của Khoa (Ubuntu, card RTX 6000 Ada, bật 24/24). Lấy ảnh trong hàng đợi trên Supabase, làm rõ, gửi trả.

Hai loại việc (Khoa chốt 30/11/2026):

| Loại | Ai làm | Người dùng |
|---|---|---|
| **Làm sáng** (`lam_sang`) | `bo_sua.py` ngay trên máy này: kéo sáng tối, làm nét nhẹ, giữ màu | miễn phí, không giới hạn |
| **Sửa ảnh AI** (`sua_ai`) | `bo_runware.py`: gửi qua Runware, mô hình Qwen-Image-Edit-2511, xoá vết trầy, bụi, bóng loá, giữ khuôn mặt | mỗi tài khoản 3 lượt, giao xong mới trừ |

Có `RUNWARE_API_KEY` trong `.env` thì máy nhận cả hai loại, không thì chỉ làm sáng (việc sửa AI nằm chờ, app báo "Sửa ảnh AI
đang tạm nghỉ").

```
app (người dùng bấm "Gửi làm rõ")                 máy này (may_sua_anh.py)
  ├─ gửi ảnh vào kho tạm sua-anh/<uid>/<việc>/goc.jpg
  └─ tạo việc (trạng thái "cho") ──────────────►  cứ 5 giây hỏi việc (rảnh lâu: 15 giây), nhận việc cũ nhất
                                                  tải goc.jpg → sửa → gửi xong.jpg → báo xong (lúc này mới trừ lượt)
app hỏi lại 3 giây một lần, thấy "xong" ◄───────  (bản web: báo thêm một thông báo qua máy chủ nhắc)
  → xem trước / sau → Dùng ảnh mới / Giữ ảnh cũ → báo "đã lấy" → máy này xoá ảnh trong kho ở lần dọn sau
```

- **Không phải mở cổng**, người dùng không biết IP nhà: máy này tự kết nối RA Supabase.
- **Máy tắt / mất điện / mất mạng**: việc nằm chờ trên Supabase, bật lại là làm tiếp. App hiện "Máy sửa ảnh đang nghỉ" khi
  quá 3 phút không thấy máy hỏi việc. Việc đang làm dở quá 15 phút (máy tắt giữa chừng) được trả lại hàng chờ; thử 3 lần không
  được thì báo lỗi cho người dùng, không trừ lượt. Việc nằm chờ quá 7 ngày thì huỷ.
- **Dọn kho** 10 phút một lần: xoá ảnh của việc người dùng đã lấy, việc lỗi / huỷ sau 1 giờ, mọi việc quá 7 ngày. Ảnh chỉ
  nằm tạm, không giữ lại.

## Cài lần đầu

```bash
cd ~/coi-nguon-viet/may-sua-anh
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt     # Python 3.10 trở lên
cp .env.example .env && chmod 600 .env                                 # rồi điền SUPABASE_URL, SUPABASE_SECRET_KEY
.venv/bin/python -m unittest test_may_sua_anh                          # 37 bài thử, không cần mạng
.venv/bin/python may_sua_anh.py                                        # chạy thử, Ctrl+C để dừng
```

Thấy dòng `máy sửa ảnh may-khoa bắt đầu (1.1 tam-1)` là được (có Runware thì `1.1 tam-1+runware-2511`); mở app, gửi một
ảnh, nhật ký hiện `việc <mã> (lam_sang): xong`.
Sai khoá / sai địa chỉ thì hiện `Supabase báo lỗi: ...`; mất mạng thì `mất kết nối Supabase (...), thử lại sau ...` và tự thử lại.

`SUPABASE_SECRET_KEY` là khoá trong mục **Secret keys** (`sb_secret_...`) ở Supabase > Project Settings > API Keys. Khoá này bỏ qua
mọi quyền (RLS), nên **chỉ nằm trong `.env` trên máy này**; app chỉ dùng khoá công khai `sb_publishable_...`. Lỡ lộ thì vào
API Keys tạo khoá mới, xoá khoá cũ (khoá mới dùng ngay, không phải dựng lại app). Máy từ chối chạy nếu dán nhầm khoá công khai.

## Chạy nền (tự bật khi khởi động máy)

```bash
nano may-sua-anh.service            # sửa User, WorkingDirectory, ExecStart cho đúng máy
sudo cp may-sua-anh.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now may-sua-anh
journalctl -u may-sua-anh -f        # xem nhật ký
sudo systemctl restart may-sua-anh  # sau khi sửa .env hay đổi bộ sửa
```

Dừng máy (`systemctl stop`) thì nó làm cho xong ảnh đang làm rồi mới tắt.

## Các biến trong `.env`

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `SUPABASE_URL` | (bắt buộc) | `https://<mã dự án>.supabase.co` |
| `SUPABASE_SECRET_KEY` | (bắt buộc) | khoá bí mật `sb_secret_...` |
| `MAY_ID` | tên máy | hiện trong bảng `may_sua_anh` trên Supabase, cùng bản máy + bộ sửa đang chạy (vd. `1.1 tam-1+runware-2511`) và loại việc đang nhận |
| `BO_SUA` | `bo_sua:BoSuaTam` | bước làm sáng, xem mục cuối |
| `RUNWARE_API_KEY` | trống | khoá Runware; trống thì không sửa AI, chỉ làm sáng |
| `RUNWARE_TRAN_THANG_USD` | `20` | trần tiền chi cho Runware mỗi tháng; chạm trần thì thôi nhận sửa AI tới tháng sau |
| `RUNWARE_MO_HINH`, `RUNWARE_BUOC` | `alibaba:qwen-image-edit@2511`, 30 | mô hình, số bước (ít bước rẻ hơn, nhanh hơn) |
| `BO_AI` | trống | (sau này) mô hình sửa AI chạy ngay trên card máy này, dạng `ten_file:TenLop`; có thì dùng thay Runware |
| `NHAC_URL`, `NHAC_KHOA_MAY` | trống | báo "ảnh đã làm rõ xong" cho bản web; `NHAC_KHOA_MAY` phải giống hệt biến cùng tên của máy chủ nhắc (`web-host/nhac`) |
| `NHA_SAU_PHUT` | `10` | rảnh bao lâu thì nhả mô hình khỏi card |
| `NHIP_GIAY` | `5` | mấy giây hỏi việc một lần khi đang có việc |

## Sửa ảnh AI qua Runware

1. Tạo tài khoản ở [runware.ai](https://runware.ai), nạp tiền (trả theo lượt dùng, không thuê bao, số dư không hết hạn).
2. Vào **API Keys** tạo một khoá, dán vào `.env`: `RUNWARE_API_KEY=...`. Đặt trần tháng `RUNWARE_TRAN_THANG_USD` (mặc định 20).
3. `sudo systemctl restart may-sua-anh`. Nhật ký hiện `sửa AI: bật (Runware alibaba:qwen-image-edit@2511, trần $20.00/tháng, ...)`.

- Mỗi ảnh xong, nhật ký ghi giá thật Runware tính: `sửa AI xong: $0.0xxx, 30 giây (tháng này 12 ảnh, $0.50 / $20.00)`. Tiền đã
  chi trong tháng lưu ở `chi_tieu_runware.json` cạnh file này (không đưa lên GitHub), tắt máy không mất, sang tháng tự về 0.
- Trang mô hình của Runware ghi giá theo cỡ ảnh và số bước (vd. 1024 x 1024, 30 bước khoảng $0.05). Ảnh thờ 3:4 được gửi ở
  768 x 1024 rồi trả về đúng cỡ ảnh gốc. Muốn rẻ hơn: giảm `RUNWARE_BUOC` (vd. 20), hoặc đổi `RUNWARE_MO_HINH=runware:108@20`
  (Qwen-Image-Edit bản đầu, rẻ hơn nhưng giữ khuôn mặt kém hơn).
- Khoá sai / bị thu hồi: tạm nghỉ sửa AI 15 phút; tài khoản Runware hết tiền: tạm nghỉ 1 giờ. Việc đang làm về lại hàng chờ, không
  ai bị trừ lượt. Trong lúc nghỉ, máy chỉ nhận làm sáng, app báo sửa AI đang tạm nghỉ.
- Ảnh gửi sang Runware chỉ để sửa; trong kho tạm trên Supabase ảnh vẫn bị xoá như cũ sau khi người dùng chọn xong.

## Đổi bước làm sáng, hay chạy AI ngay trên card

`bo_sua.py` là **bước làm sáng**: xoay đúng chiều theo EXIF, kéo sáng tối trên kênh độ sáng (không đổi màu da, màu áo, kéo tối
đa 1,8 lần), làm nét nhẹ. Muốn đổi bước này (`BO_SUA`), hay sau này chạy mô hình sửa AI ngay trên card thay Runware (`BO_AI`),
thì viết một file mới cạnh `may_sua_anh.py`, không phải sửa gì khác:

```python
# bo_ai.py
import io
from bo_sua import AnhHong, TOI_DA_DIEM_ANH

class BoSuaAI:
    ten = "ten-mo-hinh-v1"   # hiện trong bảng may_sua_anh: biết ảnh đang làm bằng bản nào

    def __init__(self):
        self.mo_hinh = None

    def tai(self):           # nạp mô hình lên card; máy gọi trước ảnh đầu tiên và sau mỗi lần đã nhả
        ...

    def nha(self):           # nhả khỏi card khi rảnh lâu: self.mo_hinh = None; gc.collect(); torch.cuda.empty_cache()
        ...

    def sua(self, du_lieu: bytes) -> bytes:
        # mở ảnh (ảnh hỏng / quá TOI_DA_DIEM_ANH điểm thì raise AnhHong("câu báo cho người dùng"): báo lỗi luôn, không thử lại)
        # chạy mô hình, trả byte JPEG. Lỗi khác (hết bộ nhớ card...) thì cứ để ném: việc được trả lại hàng chờ, thử tối đa 3 lần.
        ...
```

Rồi đặt `BO_AI=bo_ai:BoSuaAI` (hay `BO_SUA=...` cho bước làm sáng) trong `.env`, thêm thư viện của mô hình vào
`requirements.txt`, `pip install -r requirements.txt`, khởi động lại dịch vụ. Yêu cầu khi chọn mô hình: **chỉ làm rõ** (bóng
loá, nhoè, mờ, phai, vết trầy), **không làm đẹp, không đổi khuôn mặt**.

- **Dùng chung card với vLLM**: vLLM mặc định giữ khoảng 90% bộ nhớ card (`--gpu-memory-utilization 0.9`), mô hình sửa ảnh sẽ
  không còn chỗ. Hạ tham số đó của vLLM (vd. `0.6` trên card 48 GB là chừa khoảng 19 GB) cho vừa cả hai.
- App gửi ảnh JPEG đã cắt 3:4, rộng tối đa 900 điểm, nên mỗi ảnh nhỏ; kết quả nên giữ đúng khung và cỡ đó.

## Tiền điện, Runware và Supabase

- Sửa AI qua Runware: trả theo từng ảnh (xem mục Runware), máy này gần như không tốn thêm điện cho việc đó.

- Mỗi ảnh card chạy hết sức vài giây: 300 W × 10 giây ≈ 0,0008 kWh, tức 1.000 ảnh chưa tới 1 kWh (cỡ 30–40 cent tiền điện ở
  California). Phần tốn thêm đáng kể chỉ là giữ mô hình trên card lúc rảnh, nên máy tự nhả sau `NHA_SAU_PHUT` phút.
- Hỏi việc mỗi 5–15 giây là 6.000–17.000 lần gọi nhỏ mỗi ngày; gói Free của Supabase không giới hạn số lần gọi API, mỗi lần
  vài trăm byte. Mỗi lần hỏi cũng ghi "máy còn chạy" vào database, nên còn giữ dự án Free khỏi bị tạm dừng (Supabase dừng
  dự án Free khi một tuần gần như không có hoạt động database). Máy tắt quá một tuần thì vào trang Supabase mở dự án một lần.
