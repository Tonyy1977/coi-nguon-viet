# Cội Nguồn Việt — bản web để tự host

Bản web của app Cội Nguồn Việt, chạy trong Safari / Chrome trên điện thoại, dùng y như app: thêm vào màn hình chính là mở
toàn màn hình với icon cây đa, có hộp thoại, nhắc giỗ / mùng 1 / rằm / tụng kinh bằng thông báo, Phật đường chạm một lần là ăn.
Người xem không cài gì, chỉ mở link. Dựng từ dự án `coi-nguon-viet` ngày 30/11/2026, có khoá công khai của dự án Supabase `jnipwsipasynlewedjam` (bật tạo hồ sơ và Làm rõ ảnh AI; muốn tắt thì dựng lại không đặt `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY`).

Thư mục này (`web-host/`) nằm trong kho mã nguồn Cội Nguồn Việt.

```
web/                          thư mục để host (trỏ máy chủ web vào đây): file tĩnh HTML, JS, ảnh
  index.html, _expo/, assets/, favicon.ico
  manifest.json, sw.js, apple-touch-icon.png, icons/   khai báo app, nhận thông báo, icon ngoài màn hình chính
  .htaccess                   cấu hình sẵn cho Apache / hosting cPanel
  robots.txt                  không cho máy tìm kiếm lập chỉ mục (bản thử)
nhac/                         máy chủ nhắc nhở (web push), Node 18 trở lên
deploy/nginx.conf.example     cấu hình mẫu cho nginx (gồm chuyển /api/nhac về máy chủ nhắc)
deploy/coi-nguon-viet-nhac.service   chạy máy chủ nhắc nền bằng systemd
```

## 1. Host trang web

- **Nên dùng subdomain riêng**, ví dụ `demo.tenmien.com`: app tính mọi đường dẫn từ gốc `/`.
- **nginx**: chép kho lên máy chủ, dùng `deploy/nginx.conf.example` (đổi `server_name`, `root` thành đường dẫn tới
  `web-host/web`), rồi `sudo nginx -t && sudo systemctl reload nginx`.
- **HTTPS là bắt buộc**: thông báo nhắc, thêm vào màn hình chính, nút chia sẻ, giữ màn hình sáng đều cần https.
  `sudo certbot --nginx -d demo.tenmien.com`.
- **Apache / cPanel**: chép toàn bộ nội dung trong `web/` (kể cả file ẩn `.htaccess`) vào thư mục gốc của subdomain.
  Máy chủ nhắc cần chạy được Node và chuyển tiếp (proxy) `/api/nhac`; hosting dùng chung thường không cho, khi đó dùng VPS + nginx.
- **Thử nhanh trên máy**: `npx serve -s web` rồi mở `http://localhost:3000` (không có máy chủ nhắc thì app vẫn chạy, chỉ không nhắc).

Máy chủ web cần:

1. Đường dẫn không có file thì trả `index.html` (app một trang). nginx: `try_files $uri $uri/ /index.html;` — Apache:
   `FallbackResource /index.html` (đã có trong `.htaccess`).
2. Nhận đúng kiểu file `.webp` (`image/webp`): thiếu thì người trong Phật đường không hiện. Máy chủ mới có sẵn.
3. `index.html`, `sw.js`, `manifest.json` không lưu đệm lâu (cập nhật xong là thấy); file JS và ảnh có mã băm trong tên lưu
   đệm lâu được. Mẫu nginx và `.htaccess` đã đặt sẵn.
4. Bật nén gzip / brotli cho JS.

## 2. Máy chủ nhắc (web push)

App trên điện thoại tự nhắc ngay trên máy. Trình duyệt thì không hẹn giờ được khi đã đóng trang, nên bản web gửi lịch nhắc
của từng máy lên máy chủ nhắc (`nhac/`), tới giờ máy chủ gửi thông báo về máy qua dịch vụ thông báo của trình duyệt
(Google cho Chrome / Android, Apple cho iPhone, Mozilla, Microsoft). Chạy trên chính máy chủ web:

```bash
cd /var/www/coi-nguon-viet/web-host/nhac
npm install --omit=dev                      # chỉ một thư viện: web-push
NHAC_LIEN_HE=mailto:ban@email.com node server.mjs   # thử chạy; Ctrl+C để tắt
```

Chạy nền, tự bật lại khi khởi động máy:

```bash
# sửa User, WorkingDirectory, NHAC_LIEN_HE trong file cho đúng máy của bạn
sudo cp ../deploy/coi-nguon-viet-nhac.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now coi-nguon-viet-nhac
journalctl -u coi-nguon-viet-nhac -f        # xem nhật ký
```

- `NHAC_LIEN_HE`: địa chỉ liên hệ của bạn (email hoặc trang web). **Apple cần địa chỉ thật** mới gửi thông báo tới iPhone.
- Máy chủ nhắc nghe ở `127.0.0.1:8787` (chỉ trong máy). nginx chuyển `/api/nhac` về đó (đã có trong mẫu). Apache: `.htaccess` có
  sẵn dòng chuyển (cần bật `mod_rewrite`, `mod_proxy`, `mod_proxy_http`).
- Kiểm tra: mở `https://demo.tenmien.com/api/nhac/khoa` thấy `{"key":"B..."}` là được.
- Chạy thử: `cd nhac && npm install && npm test` (11 bài thử: gửi đúng giờ, bỏ nhắc quá trễ, máy thôi nhận thì xoá, chặn địa chỉ
  lạ, mã hoá thật rồi giải mã ra đúng nội dung, đường dẫn mở khi bấm thông báo, báo "ảnh đã làm rõ xong" từ máy sửa ảnh).
- **Báo "ảnh đã làm rõ xong"** (Làm rõ ảnh AI, không bắt buộc): máy sửa ảnh (`may-sua-anh/`) gọi `POST /api/nhac/bao` để máy chủ
  gửi một thông báo tới máy đã gửi ảnh; bấm vào là mở thẳng trước / sau của ảnh đó (`/ban-tho?lamRo=<ảnh>`). Đặt
  `NHAC_KHOA_MAY` (chuỗi bí mật dài, vd. `openssl rand -hex 32`) trong `coi-nguon-viet-nhac.service`, và đúng chuỗi đó trong
  `.env` của máy sửa ảnh. Không đặt thì đường này tắt (trả 404); máy gửi sai khoá thì 401.
- Mỗi nhắc có thể kèm đường dẫn trong app (vd. nhắc tụng kinh: `/phong-tung?id=an-lac`; sinh nhật, kỷ niệm cưới: `/lich`): máy chủ gửi kèm trong thông báo, bấm vào
  thì mở thẳng Phật đường của chùa đó. Chỉ nhận đường dẫn bắt đầu bằng một "/" (không nhận trang ngoài); không có thì mở trang chủ.

Dữ liệu nằm ở `nhac/data/` (không đưa lên GitHub):

- `vapid.json`: khoá gửi thông báo, tạo một lần lúc chạy đầu. Giữ kín, đừng xoá: xoá thì mọi máy phải đăng ký lại (app tự làm khi
  người dùng mở lại).
- `nhac.json`: lịch nhắc của từng máy (giờ nhắc, tiêu đề như "Hôm nay giỗ Má"). Nhắc gửi xong là xoá; người dùng bấm "Xóa tài
  khoản" trong app thì xoá hẳn lịch của máy đó; máy gỡ app / tắt quyền thông báo thì cũng tự xoá.
- Máy chủ tắt một lúc rồi bật lại: nhắc quá giờ dưới 2 tiếng vẫn gửi, quá hơn thì bỏ (không nhắc muộn).

## 3. Dặn người xem

Trang tự chỉ cách (nút **Cài như app**): thẻ ở bước đầu, thanh nổi cuối trang chủ (bấm ✕ ẩn 3 ngày), dòng **Thêm vào màn hình
chính** trong mục Tôi. Android (Chrome, Edge, Samsung Internet) bấm **Cài app** là hiện đúng hộp cài; iPhone bấm **Xem cách**
có hướng dẫn kèm hình nút Chia sẻ; mở link trong Zalo / Messenger / Facebook thì trang nhắc mở bằng Safari / Chrome (Android có nút
mở thẳng Chrome), kèm nút chép link. Đã mở từ icon ngoài màn hình chính thì không hiện nữa. Trang phải chạy **https**: http thường
thì Chrome không cho cài (`not-from-secure-origin`) và tắt luôn phần nhận nhắc.

Cách làm bằng tay, để dặn thêm nếu cần.

**iPhone** (iOS 16.4 trở lên mới nhận được thông báo):

1. Mở link bằng **Safari** → nút Chia sẻ → **Thêm vào Màn hình chính**.
2. Mở app **từ icon cây đa** (không dùng tiếp trong Safari: dữ liệu trong Safari và trong icon là hai bản riêng).
3. Làm bước đầu, tới bước thông báo bấm **Bật thông báo và vào app** → **Cho phép**.

**Android**: mở link bằng Chrome → menu ⋮ → **Cài đặt ứng dụng** (hoặc Thêm vào màn hình chính) → mở từ icon.

## 4. Cập nhật

Bản mới được đẩy lên kho này. Trên máy chủ: `git pull`. Nếu thư mục `nhac/` có đổi:
`cd web-host/nhac && npm install --omit=dev && sudo systemctl restart coi-nguon-viet-nhac`.
Người xem: tải lại trang; trên iPhone đóng hẳn app (vuốt lên khỏi đa nhiệm) rồi mở lại. Link giữ nguyên nên dữ liệu người
xem đã nhập vẫn còn.

Không còn màn trắng sau khi cập nhật:

- `web/_expo/static/js/web` giữ thêm tệp JS của 12 bản trước, nên máy (hay Cloudflare, bộ đệm giữa đường) còn giữ
  `index.html` cũ vẫn mở được bản cũ, lần sau tự lên bản mới.
- Tệp JS của app không tải được, hay máy chủ trả HTML thay cho JS: trang tự tải lại một lần (đường dẫn thêm `?cnv=...`, app
  tự bỏ đi). Vẫn không được, hay app lỗi khi mở: hiện "Chưa mở được Cội Nguồn Việt", dòng lỗi và nút Tải lại. Mạng chậm:
  hiện "Đang tải", 20 giây thì thêm nút Tải lại. Phần này nằm trong `index.html` (mẫu ở `apps/mobile/public/index.html`).
- Muốn chắc lấy trang mới: mở `https://demo.tenmien.com/?cnv=1` (đổi thành tên miền của bạn).

## 5. Riêng tư

- `robots.txt` và header `X-Robots-Tag: noindex` chặn máy tìm kiếm. Muốn công khai thì xoá cả hai.
- Muốn chỉ người được mời mới xem: đặt mật khẩu (mẫu có sẵn trong `.htaccess` và `deploy/nginx.conf.example`). Lưu ý: đặt mật
  khẩu cho cả trang thì icon ngoài màn hình chính trên iPhone có thể phải nhập lại mật khẩu.
- Lịch nhắc (có tên người được giỗ) nằm trên máy chủ của bạn, ở `nhac/data/nhac.json`, chỉ để gửi thông báo.

## 6. Giới hạn của bản web

- App chưa nối máy chủ dữ liệu: dữ liệu giả, mỗi người dùng một bản riêng, lưu trong trình duyệt của họ (xoá dữ liệu trình
  duyệt hay mở tab ẩn danh là mất). Phật đường là người giả lập; hai người mở cùng lúc không thấy nhau.
- Ảnh thờ lưu được: thu nhỏ (cạnh dài 800) rồi cất trong bộ nhớ trình duyệt. Bộ nhớ này chừng 5 MB mỗi trang (vài chục ảnh);
  đầy thì app báo "Chưa lưu được ảnh".
- Mở trang cần có mạng (app trên điện thoại mở được khi không có mạng).
- Thông báo nhắc: iPhone chỉ nhận khi mở từ icon ngoài màn hình chính và iOS 16.4 trở lên; cần máy chủ nhắc đang chạy.
- Đã thử trên Chrome giả lập điện thoại; chưa thử trên Safari của iPhone thật. Mở thử trên iPhone trước khi gửi link cho người khác.
