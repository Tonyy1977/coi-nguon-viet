# Máy sửa ảnh (Làm rõ ảnh thờ bằng AI)

Chạy trên máy của Khoa (Ubuntu, card RTX 6000 Ada, bật 24/24). Lấy ảnh trong hàng đợi trên Supabase, làm rõ, gửi trả.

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
.venv/bin/python -m unittest test_may_sua_anh                          # 21 bài thử, không cần mạng
.venv/bin/python may_sua_anh.py                                        # chạy thử, Ctrl+C để dừng
```

Thấy dòng `máy sửa ảnh may-khoa bắt đầu (bộ sửa: tam-1)` là được; mở app, gửi một ảnh, nhật ký hiện `việc <mã>: xong`.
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
| `MAY_ID` | tên máy | hiện trong bảng `may_sua_anh` trên Supabase, cùng bản máy + bộ sửa đang chạy (vd. `1.0 tam-1`) |
| `BO_SUA` | `bo_sua:BoSuaTam` | bộ sửa ảnh, xem mục dưới |
| `NHAC_URL`, `NHAC_KHOA_MAY` | trống | báo "ảnh đã làm rõ xong" cho bản web; `NHAC_KHOA_MAY` phải giống hệt biến cùng tên của máy chủ nhắc (`web-host/nhac`) |
| `NHA_SAU_PHUT` | `10` | rảnh bao lâu thì nhả mô hình khỏi card |
| `NHIP_GIAY` | `5` | mấy giây hỏi việc một lần khi đang có việc |

## Gắn mô hình AI thật

`bo_sua.py` hiện là **bước sửa tạm** (chưa phải AI): xoay đúng chiều theo EXIF, kéo sáng tối trên kênh độ sáng (không đổi màu
da, màu áo, kéo tối đa 1,8 lần), làm nét nhẹ. Dùng để chạy thử trọn đường đi. Chọn được mô hình (thử trên ảnh thờ thật) thì
viết một file mới cạnh `may_sua_anh.py`, không phải sửa gì khác:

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

Rồi đặt `BO_SUA=bo_ai:BoSuaAI` trong `.env`, thêm thư viện của mô hình vào `requirements.txt`, `pip install -r requirements.txt`,
khởi động lại dịch vụ. Yêu cầu khi chọn mô hình: **chỉ làm rõ** (bóng loá, nhoè, mờ, phai), **không làm đẹp, không đổi khuôn mặt**.

- **Dùng chung card với vLLM**: vLLM mặc định giữ khoảng 90% bộ nhớ card (`--gpu-memory-utilization 0.9`), mô hình sửa ảnh sẽ
  không còn chỗ. Hạ tham số đó của vLLM (vd. `0.6` trên card 48 GB là chừa khoảng 19 GB) cho vừa cả hai.
- App gửi ảnh JPEG đã cắt 3:4, rộng tối đa 900 điểm, nên mỗi ảnh nhỏ; kết quả nên giữ đúng khung và cỡ đó.

## Tiền điện và Supabase

- Mỗi ảnh card chạy hết sức vài giây: 300 W × 10 giây ≈ 0,0008 kWh, tức 1.000 ảnh chưa tới 1 kWh (cỡ 30–40 cent tiền điện ở
  California). Phần tốn thêm đáng kể chỉ là giữ mô hình trên card lúc rảnh, nên máy tự nhả sau `NHA_SAU_PHUT` phút.
- Hỏi việc mỗi 5–15 giây là 6.000–17.000 lần gọi nhỏ mỗi ngày; gói Free của Supabase không giới hạn số lần gọi API, mỗi lần
  vài trăm byte. Mỗi lần hỏi cũng ghi "máy còn chạy" vào database, nên còn giữ dự án Free khỏi bị tạm dừng (Supabase dừng
  dự án Free khi một tuần gần như không có hoạt động database). Máy tắt quá một tuần thì vào trang Supabase mở dự án một lần.
