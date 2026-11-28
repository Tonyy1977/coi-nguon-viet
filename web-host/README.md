# Cội Nguồn Việt — bản web để tự host

Bản web của app Cội Nguồn Việt, dựng sẵn (chỉ là file tĩnh: HTML, JS, ảnh), chạy trong Safari / Chrome trên điện thoại.
Người xem không cài gì, chỉ mở link. Dựng từ dự án `coi-nguon-viet` ngày 28/11/2026 (đã có phân luồng Phật đường,
bái, cuốn kinh giữ chỗ, thảm lạy 3 chiều; ảnh thờ và ảnh đại diện lưu được trên web).

Thư mục này (`web-host/`) nằm trong kho mã nguồn Cội Nguồn Việt.

```
web/                         thư mục để host (trỏ máy chủ web vào đây)
  index.html, _expo/, assets/, favicon.ico
  .htaccess                  cấu hình sẵn cho Apache / hosting cPanel
  robots.txt                 không cho máy tìm kiếm lập chỉ mục (bản thử)
deploy/nginx.conf.example    cấu hình mẫu cho nginx
```

## Host

- **Nên dùng subdomain riêng**, ví dụ `demo.tenmien.com`: app tính mọi đường dẫn từ gốc `/`. Muốn để trong thư mục con
  (`tenmien.com/coinguon`) thì phải dựng lại bản web với đường dẫn gốc đó.
- **nginx**: chép kho lên máy chủ, dùng `deploy/nginx.conf.example` (đổi `server_name`, `root` thành đường dẫn tới `web-host/web`), rồi
  `sudo nginx -t && sudo systemctl reload nginx`. HTTPS: `sudo certbot --nginx -d demo.tenmien.com`.
- **Apache / cPanel**: chép toàn bộ nội dung trong `web/` (kể cả file ẩn `.htaccess`) vào thư mục gốc của subdomain.
- **Thử nhanh trên máy**: `npx serve -s web` rồi mở `http://localhost:3000`.

Máy chủ cần:

1. Đường dẫn không có file thì trả `index.html` (app một trang; thiếu thì mở thẳng `/phong-tung` báo 404).
   nginx: `try_files $uri $uri/ /index.html;` — Apache: `FallbackResource /index.html` (đã có trong `.htaccess`).
2. HTTPS: nút "Mời bạn" (chia sẻ), giữ màn hình sáng, chọn ảnh trên trình duyệt cần https.
3. Nhận đúng kiểu file `.webp` (`image/webp`): thiếu thì người trong Phật đường không hiện. Máy chủ mới có sẵn.
4. `index.html` không lưu đệm lâu (cập nhật xong là thấy); file JS và ảnh có mã băm trong tên nên lưu đệm lâu được.
5. Bật nén gzip / brotli cho JS.

## Cập nhật

Bản mới được đẩy lên kho này (thư mục `web-host/web`). Trên máy chủ: `git pull` (hoặc chép đè thư mục `web/`). Người xem tải lại trang là thấy
bản mới. Link giữ nguyên nên dữ liệu người xem đã nhập vẫn còn.

## Riêng tư

- `robots.txt` và header `X-Robots-Tag: noindex` chặn máy tìm kiếm. Muốn công khai thì xoá cả hai.
- Muốn chỉ người được mời mới xem: đặt mật khẩu (mẫu có sẵn trong `.htaccess` và `deploy/nginx.conf.example`).

## Giới hạn của bản web

- App chưa nối máy chủ: dữ liệu giả, mỗi người dùng một bản riêng, lưu trong trình duyệt của họ (xoá dữ liệu trình duyệt
  hay mở tab ẩn danh là mất). Phật đường là người giả lập; hai người mở cùng lúc không thấy nhau.
- Ảnh thờ lưu được: thu nhỏ (cạnh dài 800) rồi cất trong bộ nhớ trình duyệt. Bộ nhớ này chừng 5 MB mỗi trang (vài chục
  ảnh); đầy thì app báo "Chưa lưu được ảnh". Ảnh chỉ nằm trong trình duyệt đó, không qua app trên điện thoại.
- Không có thông báo nhắc giỗ, không phát được livestream YouTube (chùa mẫu chưa có link phát).
- Chưa thử trên Safari của iPhone thật; mở thử trước khi gửi link cho người khác.
