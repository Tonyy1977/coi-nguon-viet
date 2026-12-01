# Máy sửa ảnh (Làm rõ ảnh thờ)

Chạy trên máy của Khoa (Ubuntu, card RTX 6000 Ada, bật 24/24). Lấy ảnh trong hàng đợi trên Supabase, làm rõ, gửi trả.

Hai loại việc (Khoa chốt 30/11/2026), đều chạy ngay trên máy này, không trả tiền dịch vụ nào theo ảnh:

| Loại | Ai làm | Người dùng |
|---|---|---|
| **Làm sáng** (`lam_sang`) | `bo_sua.py`: kéo sáng tối, làm nét nhẹ, giữ màu. Vài giây, không cần card | miễn phí, không giới hạn |
| **Sửa ảnh AI** (`sua_ai`) | `bo_qwen.py`: mô hình Qwen-Image-Edit-2511 trên card, xoá vết trầy, bụi, bóng loá, giữ khuôn mặt. Vài phút một ảnh | mỗi tài khoản 10 lượt, giao xong mới trừ |

Máy nhận việc sửa AI khi đã cài thư viện AI, đã tải mô hình và card còn trống đủ chỗ (mục **Sửa ảnh AI trên card**). Chưa đủ
thì máy chỉ làm sáng, nhật ký ghi lý do, việc sửa AI nằm chờ, app báo "Sửa ảnh AI đang tạm nghỉ".

```
app (người dùng bấm "Làm sáng" / "Sửa bằng AI")    máy này (may_sua_anh.py)
  ├─ gửi ảnh vào kho tạm sua-anh/<uid>/<việc>/goc.jpg
  └─ tạo việc (trạng thái "cho") ──────────────►  cứ 5 giây hỏi việc (rảnh lâu: 15 giây); làm sáng đi trước, rồi tới sửa AI,
                                                  mỗi loại theo thứ tự gửi
                                                  tải goc.jpg → sửa → gửi xong.jpg → báo xong (lúc này mới trừ lượt)
app hỏi lại 3 giây một lần, thấy "xong" ◄───────  (bản web: báo thêm một thông báo qua máy chủ nhắc)
  → xem trước / sau → Dùng ảnh mới / Giữ ảnh cũ → báo "đã lấy" → máy này xoá ảnh trong kho ở lần dọn sau
```

- **Không phải mở cổng**, người dùng không biết IP nhà: máy này tự kết nối RA Supabase.
- **Máy tắt / mất điện / mất mạng**: việc nằm chờ trên Supabase, bật lại là làm tiếp. App hiện "Máy sửa ảnh đang nghỉ" khi
  quá 3 phút không thấy máy (trong lúc sửa một ảnh lâu, máy vẫn báo "còn chạy" mỗi phút). Việc đang làm dở quá 15 phút (máy
  tắt giữa chừng) được trả lại hàng chờ; ảnh làm máy lỗi 3 lần thì báo lỗi cho người dùng, không trừ lượt. Trả về hàng chờ vì
  máy (card bận, hết bộ nhớ card, máy đang tắt) thì không tính lần thử. Việc nằm chờ quá 7 ngày thì huỷ.
- **Dọn kho** 10 phút một lần: xoá ảnh của việc người dùng đã lấy, việc lỗi / huỷ sau 1 giờ, mọi việc quá 7 ngày. Ảnh chỉ
  nằm tạm, không giữ lại.

## Cài lần đầu

```bash
cd ~/coi-nguon-viet/may-sua-anh
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt     # Python 3.10 trở lên
cp .env.example .env && chmod 600 .env                                 # rồi điền SUPABASE_URL, SUPABASE_SECRET_KEY
.venv/bin/python -m unittest test_may_sua_anh                          # 60 bài thử, không cần mạng, không cần card (thêm test_thu_nghiem: 5)
.venv/bin/python may_sua_anh.py                                        # chạy thử, Ctrl+C để dừng
```

Thấy dòng `máy sửa ảnh may-khoa bắt đầu (1.3 tam-1+qwen-image-edit-2511-fp8)` là được; chưa cài phần AI thì có thêm dòng
`sửa AI: tạm không nhận việc (chưa cài torch, ...)`, máy vẫn làm sáng. Mở app, gửi một ảnh làm sáng, nhật ký hiện
`việc <mã> (lam_sang): xong`.
Sai khoá / sai địa chỉ thì hiện `Supabase báo lỗi: ...`; mất mạng thì `mất kết nối Supabase (...), thử lại sau ...` và tự thử lại.

`SUPABASE_SECRET_KEY` là khoá trong mục **Secret keys** (`sb_secret_...`) ở Supabase > Project Settings > API Keys. Khoá này bỏ qua
mọi quyền (RLS), nên **chỉ nằm trong `.env` trên máy này**; app chỉ dùng khoá công khai `sb_publishable_...`. Lỡ lộ thì vào
API Keys tạo khoá mới, xoá khoá cũ (khoá mới dùng ngay, không phải dựng lại app). Máy từ chối chạy nếu dán nhầm khoá công khai.

## Sửa ảnh AI trên card (Qwen-Image-Edit-2511)

Mô hình mở (giấy phép Apache 2.0), cùng mô hình các dịch vụ trả tiền đang bán, chạy qua thư viện diffusers. Cần card NVIDIA
còn trống khoảng 40 GB (RTX 6000 Ada 48 GB là vừa), đĩa trống khoảng 60 GB.

```bash
cd ~/coi-nguon-viet/may-sua-anh
.venv/bin/pip install -r requirements-ai.txt              # torch có CUDA, diffusers, transformers... (vài GB)
.venv/bin/hf download Qwen/Qwen-Image-Edit-2511           # mô hình khoảng 58 GB, vào ~/.cache/huggingface
sudo systemctl stop may-sua-anh                           # (nếu đang chạy) cho card trống để thử
.venv/bin/python bo_qwen.py kiem                          # xem đủ điều kiện chưa: thư viện, mô hình, card, RAM
.venv/bin/python bo_qwen.py thu anh1.jpg anh2.jpg         # thử: ghi anh1.qwen-fp8.jpg ..., in thời gian, bộ nhớ card
sudo systemctl start may-sua-anh
```

- **Tải mô hình bằng đúng người dùng chạy dịch vụ** (`User=` trong `may-sua-anh.service`): mỗi người dùng có bộ nhớ đệm
  `~/.cache/huggingface` riêng. Muốn để chỗ khác: `hf download Qwen/Qwen-Image-Edit-2511 --local-dir /data/qwen-2511` rồi
  đặt `QWEN_MO_HINH=/data/qwen-2511` trong `.env`. Máy sửa ảnh không tự tải gì.
- Xem kỹ ảnh thử: khuôn mặt phải giữ nguyên, đốm trắng / vết trầy / ố phải hết.
- **Lệnh cho mô hình** (tiếng Anh, `bo_qwen.py`): máy tự nhận ảnh đen trắng (kể cả ngả vàng, nâu) hay ảnh màu, rồi dùng
  `LENH_DEN_TRANG` (giữ đen trắng, không tự tô màu) hoặc `LENH_MAU` (giữ màu cũ). Lệnh nói thẳng phải xoá gì (bụi, đốm trắng,
  vết trầy, ố, nếp gấp, mốc), giữ mặt và bố cục; các loại hỏng nằm cả trong lệnh tránh (`LENH_TRANH`). Lệnh đầu tiên (tới
  30/11/2026) dặn "giữ y nguyên, không thêm bớt gì" nên mô hình chỉ đổi màu nền, để nguyên đốm trên mặt. Muốn thử lệnh khác
  mà không sửa mã: `QWEN_LENH=...` / `QWEN_LENH_TRANH=...` trong `.env`.
- **So các cách trên cùng một ảnh**: `.venv/bin/python bo_qwen.py so` lấy ảnh gốc của việc sửa AI mới nhất trên Supabase (cả
  ảnh máy đã giao, nếu người dùng chưa chọn xong), chạy lệnh mới, lệnh mới mạnh hơn (40 bước, cfg 5), và phục chế mạnh tay
  (cho ra chân dung nét như ChatGPT làm), ra một ảnh ghép `so-sanh/<việc>-so-sanh.jpg` (mô hình nạp một lần, khoảng 6–8
  phút). Có file ảnh thì `bo_qwen.py so anh.jpg`; thêm `--so-voi chatgpt.png` để đặt ảnh làm ở chỗ khác cạnh để so. Thư mục
  `so-sanh` là ảnh của người dùng: xem xong thì xoá (không lên GitHub).
- Lần đầu có việc sửa AI, nhật ký hiện `sửa AI: đang nạp ...`, `sửa AI: đã nạp xong trong N giây, card đang giữ 35 GB`, rồi
  `sửa AI xong: N giây (30 bước, 896 x 1184)`.

**Thử nghiệm trước khi đổi cách sửa AI** (`thu_nghiem.py`, Khoa yêu cầu 1/12/2026): chạy nhiều cách trên cùng ảnh rồi so,
không đụng máy sửa ảnh đang chạy (máy đó thấy card bận thì chỉ làm sáng, việc sửa AI nằm chờ).

```bash
.venv/bin/pip install -r requirements-thu.txt               # một lần: OpenCV để chấm điểm giữ danh tính
.venv/bin/python thu_nghiem.py ba.jpg ma.jpg                # ảnh gốc chụp từ điện thoại; công cụ thu về cỡ app gửi
```

| Cách | Lệnh | Bước | CFG | Mô hình |
|---|---|---|---|---|
| `app-1.2` | lệnh cũ (đúng như app đang chạy) | 30 | 4 | FP8 |
| `app-1.3` | lệnh sửa 30/11 | 30 | 4 | FP8 |
| `khoa-40`, `khoa-50` | lệnh Khoa đưa 1/12 | 40, 50 | 4 | FP8 |
| `2buoc` | bước 1 chỉ sửa chỗ hỏng, bước 2 làm nét / ánh sáng / tương phản | 40 + 30 | 4 | FP8 |
| `bf16` | lệnh Khoa | 40 | 4 | BF16 nguyên bản, không lượng tử hoá (cần RAM dư khoảng 58 GB, thiếu thì tự bỏ) |

Ra `thu-nghiem/<ngày-giờ>/`: `bao-cao.txt` (thư viện, card, mô hình và commit, kiểu số từng phần, LoRA, bộ lấy mẫu, lệnh,
bước, CFG, cỡ ảnh, thời gian, bộ nhớ card, điểm), `<ảnh>-luoi.jpg` (cả ảnh), `<ảnh>-co-ao.jpg` và `<ảnh>-toc.jpg` (phóng to
chỗ hay hỏng). Điểm "giong": mặt kết quả giống mặt ảnh vào tới đâu (SFace; chính nó = 1, hai người khác nhau khoảng 0,2).
"net": độ nét vùng mặt (ảnh mờ đi thì nhỏ lại). Chỉ để tham khảo cạnh mắt người xem. Chỉ chạy vài cách: `--cach khoa-40,2buoc`,
bỏ BF16 `--khong-bf16`. Khoảng 20 phút mỗi ảnh (chưa kể BF16). Thư mục `thu-nghiem` là ảnh người dùng: xem xong thì xoá.

**Hai cách nạp** (`QWEN_CACH`): `fp8` (mặc định) cất phần lớn nhất của mô hình ở dạng FP8 trên card, cả mô hình nằm sẵn trên
card khoảng 35 GB, không phải chép qua lại mỗi ảnh. `bf16` là nguyên bản 58 GB (không vừa card), từng phần lần lượt lên card
lúc cần: cần RAM dư khoảng 58 GB và chậm hơn, để so chất lượng: `QWEN_CACH=bf16 .venv/bin/python bo_qwen.py thu anh1.jpg`
(ghi `anh1.qwen-bf16.jpg`). Thấy bf16 đẹp hơn rõ thì đặt `QWEN_CACH=bf16` trong `.env`.

**Thời gian**: ước chừng 2–3 phút một ảnh với 30 bước (`QWEN_BUOC`); nạp mô hình thêm khoảng 1 phút ở ảnh đầu sau mỗi lần
nhả. `bo_qwen.py thu` in thời gian thật trên máy này. App báo người dùng "thường mất vài phút".

**Card dùng chung**:
- Lúc nạp, mô hình giữ khoảng 35 GB card; rảnh `NHA_SAU_PHUT` phút (mặc định 10) thì nhả.
- Chưa nạp mà card còn trống ít hơn `QWEN_CAN_GB` (mặc định 40 GB) thì máy không nhận việc sửa AI, 30 giây xem lại một lần.
- Card hết bộ nhớ giữa chừng (việc khác vừa chiếm card): nhả mô hình, việc về lại hàng chờ, nghỉ sửa AI 5 phút.
- Một ảnh quá `QWEN_TOI_DA_PHUT` phút (mặc định 10): thôi, nhả mô hình, nghỉ sửa AI 30 phút (card đang bận việc khác?).
- vLLM: mặc định giữ khoảng 90% card (`--gpu-memory-utilization 0.9`), nên card 48 GB không chạy cùng lúc được vLLM và sửa AI
  (cần khoảng 40 GB). Lúc vLLM chạy, máy tự chỉ làm sáng; tắt vLLM thì trong vòng 30 giây máy tự nhận sửa AI lại. Ngược lại,
  đang giữ mô hình sửa AI mà muốn bật vLLM thì chờ máy nhả (rảnh `NHA_SAU_PHUT` phút) hoặc `systemctl restart may-sua-anh`.

## Chạy nền (tự bật khi khởi động máy)

```bash
nano may-sua-anh.service            # sửa User, WorkingDirectory, ExecStart cho đúng máy
sudo cp may-sua-anh.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now may-sua-anh
journalctl -u may-sua-anh -f        # xem nhật ký
sudo systemctl restart may-sua-anh  # sau khi sửa .env, cài thêm thư viện, tải mô hình
```

Dừng máy (`systemctl stop`): ảnh làm sáng đang làm thì làm cho xong; ảnh sửa AI đang làm dở thì thôi sau vài giây, về lại hàng
chờ (không tính lần thử), bật lại làm tiếp.

## Các biến trong `.env`

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `SUPABASE_URL` | (bắt buộc) | `https://<mã dự án>.supabase.co` |
| `SUPABASE_SECRET_KEY` | (bắt buộc) | khoá bí mật `sb_secret_...` |
| `MAY_ID` | tên máy | hiện trong bảng `may_sua_anh` trên Supabase, cùng bản máy + bộ sửa đang chạy (vd. `1.3 tam-1+qwen-image-edit-2511-fp8`) và loại việc đang nhận |
| `BO_SUA` | `bo_sua:BoSuaTam` | bước làm sáng, xem mục cuối |
| `BO_AI` | `bo_qwen:BoQwen` | bộ sửa ảnh AI; `tat` để tắt hẳn (máy chỉ làm sáng) |
| `QWEN_CACH` | `fp8` | `fp8` hoặc `bf16` (mục trên) |
| `QWEN_BUOC` | `30` | số bước mỗi ảnh: nhiều hơn thì kỹ hơn, lâu hơn |
| `QWEN_CFG` | `4` | mô hình bám lệnh tới đâu (mặc định của Qwen) |
| `QWEN_CARD` | `0` | card số mấy, theo số `nvidia-smi` hiện |
| `QWEN_CAN_GB` | `40` (`44` với bf16) | card còn trống ít hơn chừng này GB thì chưa nhận sửa AI |
| `QWEN_TOI_DA_PHUT` | `10` | một ảnh quá chừng này phút thì thôi, nghỉ sửa AI 30 phút |
| `QWEN_MO_HINH` | `Qwen/Qwen-Image-Edit-2511` | tên mô hình trên Hugging Face, hay thư mục đã tải về |
| `QWEN_LENH`, `QWEN_LENH_TRANH` | trống | (để thử) lệnh / lệnh tránh riêng, thay lệnh mặc định cho mọi ảnh |
| `NHAC_URL`, `NHAC_KHOA_MAY` | trống | báo "ảnh đã làm rõ xong" cho bản web; `NHAC_KHOA_MAY` phải giống hệt biến cùng tên của máy chủ nhắc (`web-host/nhac`) |
| `NHA_SAU_PHUT` | `10` | rảnh bao lâu thì nhả mô hình khỏi card |
| `NHIP_GIAY` | `5` | mấy giây hỏi việc một lần khi đang có việc |

## Đổi bước làm sáng, hay đổi mô hình sửa AI

`bo_sua.py` là **bước làm sáng**: xoay đúng chiều theo EXIF, kéo sáng tối trên kênh độ sáng (không đổi màu da, màu áo, kéo tối
đa 1,8 lần), làm nét nhẹ. Muốn đổi bước này (`BO_SUA`) hay dùng mô hình sửa AI khác (`BO_AI`) thì viết một file mới cạnh
`may_sua_anh.py`, không phải sửa gì khác:

```python
# bo_ai.py
from bo_sua import AnhHong, TamNghi, mo_anh

class BoSuaAI:
    ten = "ten-mo-hinh-v1"   # hiện trong bảng may_sua_anh: biết ảnh đang làm bằng bản nào

    def tai(self):           # nạp mô hình lên card; máy gọi trước ảnh đầu tiên và sau mỗi lần đã nhả
        ...

    def nha(self):           # nhả khỏi card khi rảnh lâu: self.mo_hinh = None; gc.collect(); torch.cuda.empty_cache()
        ...

    def san_sang(self):      # (không bắt buộc) False thì máy chưa nhận loại việc này (vd. card đang bận)
        return True

    def sua(self, du_lieu: bytes) -> bytes:
        anh = mo_anh(du_lieu)  # ảnh hỏng / quá lớn thì tự raise AnhHong("câu báo cho người dùng"): báo lỗi luôn, không thử lại
        # chạy mô hình, trả byte JPEG. Lỗi vì máy (hết bộ nhớ card...) thì raise TamNghi: việc về hàng chờ, không tính lần
        # thử. Lỗi khác cứ để ném: việc về hàng chờ, thử tối đa 3 lần.
        ...
```

Rồi đặt `BO_AI=bo_ai:BoSuaAI` (hay `BO_SUA=...` cho bước làm sáng) trong `.env`, thêm thư viện vào `requirements-ai.txt`,
khởi động lại dịch vụ. Yêu cầu khi chọn mô hình: **chỉ làm rõ** (bóng loá, nhoè, mờ, phai, vết trầy), **không làm đẹp, không
đổi khuôn mặt**. App gửi ảnh JPEG đã cắt 3:4, rộng tối đa 900 điểm; kết quả giữ đúng khung và cỡ đó.

## Tiền điện và Supabase

- Sửa AI: card chạy hết sức khoảng 2–3 phút một ảnh, 300 W × 150 giây ≈ 0,0125 kWh, tức 1.000 ảnh khoảng 12,5 kWh (cỡ 4–5 USD
  tiền điện ở California; qua dịch vụ trả theo ảnh thì cỡ 50 USD). Làm sáng gần như không tốn gì. Giữ mô hình trên card lúc
  rảnh tốn thêm một ít, nên máy tự nhả sau `NHA_SAU_PHUT` phút.
- Hỏi việc mỗi 5–15 giây là 6.000–17.000 lần gọi nhỏ mỗi ngày; gói Free của Supabase không giới hạn số lần gọi API, mỗi lần
  vài trăm byte. Mỗi lần hỏi cũng ghi "máy còn chạy" vào database, nên còn giữ dự án Free khỏi bị tạm dừng (Supabase dừng
  dự án Free khi một tuần gần như không có hoạt động database). Máy tắt quá một tuần thì vào trang Supabase mở dự án một lần.
