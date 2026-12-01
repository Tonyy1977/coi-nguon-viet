# Cài Supabase cho Tạo hồ sơ và Làm rõ ảnh thờ (làm sáng, sửa AI)

Làm một lần. Thứ tự dưới đây là thứ tự nên làm; Apple làm sau cùng cũng được (chưa bật Apple thì app tự ẩn nút Apple).

| Cái gì | Nằm đâu | Tốn tiền |
|---|---|---|
| Tài khoản (Apple / Google / email), hồ sơ, lượt, hàng đợi, kho ảnh tạm | Supabase, gói Free, vùng Singapore | $0 |
| Gửi mã đăng nhập qua email | Resend, gói Free (3.000 thư / tháng, tối đa 100 thư / ngày) | $0 |
| Đăng nhập Google | Google Cloud (Google Auth Platform) | $0 |
| Đăng nhập Apple | Apple Developer Program | $99 / năm (cần sẵn khi đưa app lên App Store) |
| Máy sửa ảnh | máy Khoa (`may-sua-anh/`) | tiền điện, chưa tới 1 kWh cho 1.000 ảnh |

Trong hướng dẫn: `<ref>` là mã dự án Supabase (phần đầu của `https://<ref>.supabase.co`), `<web>` là tên miền bản web
(bản thử hiện tại: `coinguonviet.tabx.app`).

## Đã làm (30/11/2026)

Bước 1, 2, 3 đã xong (làm qua Supabase connector):

| | |
|---|---|
| Organization | `Coinguonviet` (gói Free) |
| Dự án | `coi-nguon-viet`, mã (`<ref>`) **`jnipwsipasynlewedjam`**, vùng Singapore (`ap-southeast-1`), Postgres 17 |
| Địa chỉ | `https://jnipwsipasynlewedjam.supabase.co` |
| Khoá công khai (cho app) | `sb_publishable_dMW-jz_3us8HUBnjE27FXw_Adm7zafJ` |
| SQL đã chạy | `0001_init`, `0002_ho_so_ton_giao`, `0003_sua_anh`, `0004_khoa_ham_trigger`, `0005_loai_viec` (PostGIS 3.3.7 nằm trong schema `extensions`) |
| Hàm | `xoa-tai-khoan` (Verify JWT bật) |
| Kho | bucket `sua-anh` riêng tư, tối đa 10 MB, chỉ nhận JPEG |

Đã thử thẳng trên database thật (đóng vai từng người trong một giao dịch rồi huỷ, không để lại dữ liệu): tạo tài khoản là có
hồ sơ; người dùng gửi ảnh được vào thư mục mình, bị chặn khi gửi vào thư mục người khác hay tự gửi `xong.jpg`; tạo việc, còn
10/10 lượt (trước 0005); không gọi được hàm của máy, không sửa được lượt, không thấy việc / ảnh của người khác; tài khoản ẩn danh và người
chưa đăng nhập bị chặn; máy sửa ảnh nhận đúng việc, báo xong thì trừ 1 lượt (còn 9/10), app thấy "máy đang chạy"; lấy kết quả
xong thì việc vào danh sách dọn kho. Trình kiểm tra bảo mật của Supabase không còn cảnh báo nào ngoài các hàm cố ý cho gọi
(ghi trong `0004_khoa_ham_trigger.sql`).

Khoa làm xong bước 4–9 trên trang Supabase cùng ngày (nhật ký Supabase cho thấy SMTP riêng đã bật: giới hạn thư đổi từ 2 / giờ
lên 30 / giờ; đăng nhập Google chuyển sang Google được, quay về `https://coinguonviet.tabx.app/dang-nhap`). Bản web host đã dựng
lại với hai khoá ở bước 8 (`web-host/web`), nên nút Làm rõ ảnh và mục Hồ sơ đã bật. Supabase connector không có công cụ đổi
cài đặt Auth (SMTP, mẫu thư, Google / Apple, địa chỉ quay về), nên mấy bước đó làm trên trang Supabase. Bước 10 (máy sửa ảnh)
cũng đã chạy: tối 30/11 Khoa tạo hồ sơ bằng email, gửi một ảnh và nhận lại kết quả (bước làm sáng).

`0005_loai_viec` (cùng tối): hai loại việc, **làm sáng** miễn phí không giới hạn và **sửa ảnh AI** (lúc đó qua Runware) 3 lượt
mỗi tài khoản; mọi tài khoản đã có đặt lại 3/3 (0006 nâng lên 10). Đã thử trên database thật (trong giao dịch rồi huỷ): người mới 3/3, gửi một việc sửa AI
và một việc làm sáng thì chỉ việc sửa AI giữ chỗ lượt (còn 2), máy sửa ảnh bản cũ đang chạy vẫn nhận việc làm sáng bình
thường, loại lạ bị từ chối. Trình kiểm tra bảo mật không thêm cảnh báo mới.

`0006_ai_tren_card` (30/11, khuya): bỏ Runware, sửa AI chạy Qwen-Image-Edit-2511 ngay trên card RTX 6000 Ada của máy sửa ảnh;
mỗi tài khoản **10 lượt** sửa AI (tài khoản đang 3 nâng lên 10, lượt đã dùng giữ nguyên); làm sáng (vài giây) đi trước sửa AI
(vài phút), thứ tự chờ tính trong từng loại; máy báo "còn chạy" trong lúc sửa lâu (`bao_song_may_sua_anh`); trả việc vì máy
(card bận, máy đang tắt) thì không tính lần thử (`loi_viec_sua_anh`, đối số mới `p_khong_tinh`). Supabase hỏi xác nhận vì có
lệnh `drop function` (đổi đối số của `loi_viec_sua_anh`); Khoa ok rồi mới chạy. Đã thử trên database thật (trong giao dịch rồi
huỷ): tài khoản có sẵn 10/10, làm sáng gửi sau vẫn được nhận trước việc sửa AI gửi trước, trả việc vì máy về hàng chờ không
tính lần thử, gọi kiểu cũ 3 đối số vẫn được (máy sửa ảnh bản cũ đang chạy không lỗi), báo còn chạy đúng máy. Trình kiểm tra bảo
mật không thêm cảnh báo mới.

**Còn lại:** cài phần AI và tải mô hình trên máy sửa ảnh (`may-sua-anh/README.md`, mục Sửa ảnh AI trên card; chưa có thì việc
sửa AI nằm chờ, app báo "Sửa ảnh AI đang tạm nghỉ"), Apple khi có Apple Developer.

## 1. Tạo dự án

1. supabase.com > tạo organization gói **Free** (nếu chưa có) > **New project**.
2. Tên `coi-nguon-viet`, **Region: Southeast Asia (Singapore)** (người dùng chủ yếu ở Việt Nam, rồi Mỹ). Đặt mật khẩu database,
   cất vào trình quản lý mật khẩu.
3. **Project Settings > API Keys**:
   - **Publishable key** (`sb_publishable_...`): cho app. Khoá này được phép nằm trong app; quyền thật do RLS trên máy chủ giữ.
   - **Secret key** (`sb_secret_...`): chỉ cho máy sửa ảnh (`may-sua-anh/.env`). Không dán vào app, không gửi qua chat.

## 2. Chạy SQL

Dự án `jnipwsipasynlewedjam` đã chạy xong (xem **Đã làm**); phần này để dựng lại trên dự án khác. **SQL Editor**, dán và chạy
lần lượt (mỗi file một lần, đúng thứ tự):

1. `supabase/migrations/0001_init.sql` (bật PostGIS, bảng, RLS, tự tạo hồ sơ khi có tài khoản mới)
2. `supabase/migrations/0002_ho_so_ton_giao.sql`
3. `supabase/migrations/0003_sua_anh.sql` (hàng đợi, lượt, kho ảnh tạm `sua-anh`, quyền của máy sửa ảnh)
4. `supabase/migrations/0004_khoa_ham_trigger.sql` (hàm tạo hồ sơ chỉ chạy như trigger, không gọi thẳng qua API)
5. `supabase/migrations/0005_loai_viec.sql` (hai loại việc: làm sáng miễn phí, sửa AI 3 lượt)

Hoặc bằng Supabase CLI: `supabase link --project-ref <ref>` rồi `supabase db push` (CLI cần tên file dạng
`<giờ>_<tên>.sql`; dự án hiện tại ghi các bản đã chạy là `20261201004833_0001_init` ... nên SQL mới về sau chạy qua
connector hoặc SQL Editor cho khỏi lệch).

Kiểm tra: **Storage** có bucket `sua-anh` (Private); **Table Editor** có `viec_sua_anh`, `luot_sua_anh`, `may_sua_anh`.

## 3. Hàm xoá tài khoản

Nút **Xóa tài khoản và dữ liệu** (mục Tôi) gọi hàm này: xoá ảnh của người đó trong kho, rồi xoá tài khoản (hồ sơ, lượt,
việc xoá theo). Apple (5.1.1(v)) và Google Play bắt app có tài khoản phải xoá được ngay trong app.

**Edge Functions > Deploy a new function > Via Editor**, tên **`xoa-tai-khoan`**, dán `supabase/functions/xoa-tai-khoan/index.ts`,
**Deploy**. Để nguyên **Verify JWT** đang bật (app gọi hàm bằng phiên đăng nhập của người dùng).
CLI: `supabase functions deploy xoa-tai-khoan`.

## 4. Email gửi mã (Resend)

Bắt buộc phải có, vì email mặc định của Supabase chỉ gửi tới thành viên trong organization, 2 thư một giờ, và dự án Free tạo
sau 3/6/2026 không được sửa mẫu thư (mà app cần mẫu thư có mã 6 số) khi chưa có SMTP riêng.

App gửi **mã 6 số** chứ không gửi link: trên iPhone, bấm link trong email sẽ mở Safari, không vào app đã thêm ra màn hình chính.

1. **Resend** (resend.com, gói Free): **Domains > Add domain**, dùng tên miền của mình (vd. `tenmien.com` hay `mail.tenmien.com`),
   thêm các bản ghi DNS Resend đưa (SPF, DKIM...) ở nơi quản lý tên miền, chờ **Verified**. **API Keys > Create API key**
   (quyền Sending).
2. **Supabase > Authentication > Emails > SMTP Settings**, bật **Enable custom SMTP**:

   | Ô | Điền |
   |---|---|
   | Sender email | `no-reply@tenmien.com` (đúng tên miền đã xác minh ở Resend) |
   | Sender name | `Cội Nguồn Việt` |
   | Host | `smtp.resend.com` |
   | Port | `465` |
   | Username | `resend` |
   | Password | API key của Resend |

3. **Authentication > Rate Limits**: có SMTP riêng thì Supabase cho mặc định 30 thư / giờ cho cả dự án; nâng lên 60 nếu cần
   (gói Free của Resend vẫn chặn ở 100 thư / ngày). Mỗi người chỉ gửi lại mã được sau 60 giây (app đã đếm lùi đúng 60 giây).
4. **Authentication > Emails > Templates**: sửa cả hai mẫu **Magic Link** và **Confirm signup** (người mới nhận mẫu Confirm
   signup, người cũ nhận Magic Link). Bỏ link, chỉ để mã:

   - Subject: `Mã đăng nhập Cội Nguồn Việt: {{ .Token }}`
   - Body:

     ```html
     <h2>Cội Nguồn Việt</h2>
     <p>Mã của bạn là:</p>
     <p style="font-size:32px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
     <p>Gõ mã này vào app trong vòng 1 giờ. Bạn không yêu cầu mã thì cứ bỏ qua thư này.</p>
     ```

5. **Authentication > Sign In / Providers > Email**: bật Email, để **Confirm email** bật, **Email OTP Length = 6** (ô nhập mã
   trong app ghi "6 số"), **Email OTP Expiration = 3600** giây (khớp câu "trong vòng 1 giờ").

Sau này host thật chuyển sang **Amazon SES** (Khoa đã chốt): cùng ô SMTP Settings, Host `email-smtp.<vùng>.amazonaws.com`, Port
`465`, Username / Password là SMTP credentials tạo trong SES; SES mới mở ở chế độ sandbox (chỉ gửi tới địa chỉ đã xác minh),
phải xin **production access** trước. Mẫu thư giữ nguyên.

## 5. Google

1. **console.cloud.google.com** > tạo (hoặc chọn) một project > **Google Auth Platform**:
   - **Branding**: tên app `Cội Nguồn Việt`, email hỗ trợ.
   - **Audience**: User type **External**, rồi **Publish app** (In production). Để ở Testing thì chỉ tài khoản có trong danh sách
     test users đăng nhập được.
   - **Data Access**: chỉ cần `openid`, `email`, `profile` (mặc định), không cần xin xét duyệt.
2. **Clients > Create client > Web application**:
   - Authorized JavaScript origins: `https://<web>`
   - Authorized redirect URIs: `https://<ref>.supabase.co/auth/v1/callback` (chép đúng ô **Callback URL** trong trang Google của
     Supabase).
3. **Supabase > Authentication > Sign In / Providers > Google**: bật, dán **Client ID** và **Client Secret**, Save.

Màn chọn tài khoản Google sẽ ghi "tiếp tục tới `<ref>.supabase.co`" (muốn hiện tên miền riêng thì cần Custom Domain, gói trả
tiền); lúc thử thì không sao.

## 6. Apple

Cần **Apple Developer Program** ($99 / năm). Vào developer.apple.com > **Certificates, Identifiers & Profiles**:

1. **Identifiers > App IDs**: tạo App ID (vd. `com.tencongty.coinguonviet`, sau này dùng làm `ios.bundleIdentifier` của app),
   bật **Sign in with Apple**.
2. **Identifiers > Services IDs**: tạo một Services ID (vd. `com.tencongty.coinguonviet.web`; đây là Client ID cho bản web),
   bật **Sign in with Apple** > **Configure**: Primary App ID là App ID ở trên; Domains: `<ref>.supabase.co`; Return URLs:
   `https://<ref>.supabase.co/auth/v1/callback`.
3. **Keys**: tạo key, bật **Sign in with Apple** (gắn với App ID ở trên), tải file `AuthKey_XXXXXXXXXX.p8` (chỉ tải được
   **một lần**, cất kỹ), ghi lại **Key ID**; **Team ID** ở góc trên bên phải trang.
4. **Supabase > Authentication > Sign In / Providers > Apple**: bật; **Client IDs**: Services ID ở bước 2; **Secret Key**: tạo
   bằng công cụ trong trang hướng dẫn "Login with Apple" của Supabase (chạy ngay trong trình duyệt, file .p8 không rời máy; công cụ
   không chạy trên Safari, dùng Chrome / Firefox) từ Team ID, Key ID, Services ID và file .p8. Save.
5. **Đặt lịch nhắc 6 tháng một lần**: Apple chỉ cho Secret Key này sống tối đa 6 tháng. Hết hạn là đăng nhập Apple trên bản web
   ngừng chạy, không có báo trước; tạo lại bằng cùng file .p8 rồi dán đè.

Khi dựng app riêng đưa lên App Store: dùng nút Apple của chính máy (`expo-apple-authentication`, gọi `signInWithIdToken`), không
cần thay khoá 6 tháng; thêm bundle ID của app vào ô Client IDs (cách nhau bằng dấu phẩy).

## 7. Địa chỉ quay về sau đăng nhập

**Authentication > URL Configuration**:

- **Site URL**: `https://<web>`
- **Redirect URLs**:
  - `https://<web>/dang-nhap` (bản web)
  - `coinguon://dang-nhap` (app dựng riêng; `scheme` trong `app.json` là `coinguon`)
  - `exp://**` (chỉ khi thử bằng Expo Go; xoá khi phát hành)
  - `http://localhost:8081/dang-nhap` (chỉ khi chạy bản web trên máy để thử)

## 8. Nối app

App đọc hai biến lúc dựng (`apps/mobile/src/lib/taiKhoan/cauHinh.ts`):

```bash
# apps/mobile/.env (đã có trong .gitignore)
EXPO_PUBLIC_SUPABASE_URL=https://jnipwsipasynlewedjam.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=sb_publishable_dMW-jz_3us8HUBnjE27FXw_Adm7zafJ
```

Khoá công khai được phép nằm trong app và trong mã nguồn (Supabase làm ra nó cho việc đó); quyền thật do RLS giữ. Secret key
thì không bao giờ ghi vào đây.

Chưa có hai biến này thì app ẩn mục Hồ sơ và nút Làm rõ ảnh, mọi thứ khác chạy như cũ. Có rồi thì dựng lại bản web (đưa
hai biến vào lúc dựng), chạy lại `npx expo start`; bản dựng EAS thì khai báo hai biến trong môi trường của EAS.

## 9. Báo "ảnh đã làm rõ xong" (bản web, không bắt buộc)

Bản web không tự hỏi được khi đã đóng trang, nên máy sửa ảnh nhờ máy chủ nhắc (`web-host/nhac`) gửi thông báo:

1. Tạo một chuỗi bí mật dài: `openssl rand -hex 32`.
2. Máy chủ web: thêm `Environment=NHAC_KHOA_MAY=<chuỗi đó>` vào `coi-nguon-viet-nhac.service`, rồi
   `sudo systemctl daemon-reload && sudo systemctl restart coi-nguon-viet-nhac`.
3. Máy sửa ảnh: `.env` có `NHAC_URL=https://<web>` và `NHAC_KHOA_MAY=<chuỗi đó>`.

Không làm bước này thì người dùng vẫn thấy ảnh xong khi mở lại bàn thờ (app hỏi lại và hiện hộp "Ảnh ... đã làm rõ xong").
App điện thoại dựng riêng: thông báo đẩy cần dựng bằng EAS có khoá APNs / FCM, để sau.

## 10. Máy sửa ảnh

Xem `may-sua-anh/README.md` (cài, `.env` với Secret key, chạy nền bằng systemd, cài phần AI + tải mô hình cho sửa ảnh AI).

## 11. Thử

1. Mở bản web trên điện thoại > Thờ phụng > chạm một ảnh thờ > **Làm rõ ảnh** > hiện mời tạo hồ sơ.
2. **Dùng email** > gõ email > mã thường tới trong vài giây, có khi vài phút (xem cả Thư rác) > gõ mã của thư MỚI NHẤT (xin mã
   lại thì mã cũ hết dùng được) > hiện hai cách: **Làm sáng** (miễn phí) và **Sửa bằng AI** (còn 10/10 lượt).
3. **Làm sáng**: vài giây sau hiện trước / sau, không trừ lượt. **Sửa bằng AI** (máy đã cài phần AI, đã tải mô hình): vài phút,
   trừ một lượt khi giao; mục Tôi hiện "còn 9/10 lượt". Tắt máy thì ảnh nằm chờ ("Máy sửa ảnh đang nghỉ" / "Sửa ảnh AI đang tạm
   nghỉ"), bật lại là tự làm. **Dùng ảnh mới** thay ảnh thờ.
4. Thử **Google**, **Apple** (bản web rời trang rồi quay về đúng chỗ đang dở).
5. Mục Tôi > **Xóa tài khoản và dữ liệu**: Authentication > Users không còn người đó, Storage > `sua-anh` không còn thư mục của họ.

Cả đường đi trên đã chạy thử tự động (trình duyệt thật, Supabase giả dựng trên PostgREST thật + Postgres 16, máy sửa ảnh
thật với bộ AI thật, chỉ mô hình là giả): 46 / 46 bước đạt.

## 12. Quản lý hằng ngày

- **Table Editor > `viec_sua_anh`**: hàng đợi (`cho` chờ, `dang_sua`, `xong`, `loi`, `huy`). **`may_sua_anh`**: máy nào chạy
  bản nào, lần cuối hỏi việc lúc nào. **`luot_sua_anh`**: lượt của từng người.
- Cho ai thêm lượt (lấy id ở Authentication > Users):
  `update public.luot_sua_anh set tong = 20 where user_id = '<id>';`
- Ảnh không cần dọn tay: máy sửa ảnh xoá ảnh đã lấy, ảnh của việc lỗi / huỷ, mọi ảnh quá 7 ngày.

## 13. Giới hạn của gói Free

- Database 0,5 GB, kho file 1 GB, băng thông ra 5 GB / tháng, 50.000 người dùng / tháng. Mỗi lần làm rõ tốn chừng 0,5–1 MB băng
  thông (máy tải ảnh gốc, app tải kết quả; gửi lên không tính), nên được khoảng 5.000 lần mỗi tháng. Ảnh chỉ nằm tạm nên kho 1 GB
  dư dả.
- Dự án Free bị **tạm dừng** khi một tuần gần như không có hoạt động database. Máy sửa ảnh hỏi việc mỗi 5–15 giây nên còn chạy
  là dự án còn thức; máy tắt quá một tuần thì vào trang Supabase mở dự án một lần (Supabase gửi email báo trước khoảng một tuần).
- Có người dùng thật thì lên gói Pro: không bị tạm dừng, có sao lưu hằng ngày.
