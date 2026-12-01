# Cội Nguồn Việt

Gia đình - Tộc họ - Tín ngưỡng - Văn hoá. Ứng dụng cho người Việt hải ngoại: lịch âm và ngày giỗ, bàn thờ gia đình,
kết nối chùa, nhà thờ gần nhà, nhận thông báo, và **tụng kinh online hằng đêm** trong Phật đường ảo cùng người khác.

Dự án này chép từ `chua-app-3d` (giữ nguyên bản đó) rồi đổi trang chủ và các tab theo thiết kế Cội Nguồn Việt:
Trang chủ, Thờ phụng (bàn thờ), Tôn giáo (Phật giáo: chùa; Công giáo: nhà thờ, sắp có; Khác: cả hai), Lịch âm, Tôi.

## Đã có

| Phần | Trạng thái |
|---|---|
| `packages/lunar` | Lịch âm Việt (UTC+7), ngày lễ Phật giáo, tiết khí, can chi ngày, giờ hoàng đạo, 35 test. Xong. |
| `supabase/migrations/0001_init.sql` | Schema + RLS (15 bảng, 36 chính sách). Đã chạy thử trên Postgres 16, và đã chạy trên dự án Supabase thật (Postgres 17, PostGIS trong schema `extensions`). |
| `supabase/migrations/0002_ho_so_ton_giao.sql` | Hồ sơ theo màn đầu mới (giới tính, nhóm tuổi, xưng hô, pháp danh, tên thánh), tôn giáo + `da_chon_dao`, view thống kê và hàm cho quản trị viên (xem mục **Hồ sơ, tôn giáo và thống kê trong database**). |
| `supabase/migrations/0003_sua_anh.sql` | Làm rõ ảnh (AI): lượt miễn phí, hàng đợi cho máy sửa ảnh, kho ảnh tạm `sua-anh` (riêng tư), quyền của máy (xem **Làm rõ ảnh bằng AI** trong mục Bàn thờ). |
| `supabase/migrations/0004_khoa_ham_trigger.sql` | Hàm tạo hồ sơ (trigger trên `auth.users`) không gọi thẳng qua API được (trình kiểm tra bảo mật của Supabase). |
| `supabase/migrations/0005_loai_viec.sql` | Hai loại việc: làm sáng (miễn phí, không giới hạn) và sửa ảnh AI; máy sửa ảnh báo nó nhận loại nào. |
| `supabase/migrations/0006_ai_tren_card.sql` | Sửa AI chạy trên card máy Khoa (bỏ Runware): 10 lượt mỗi tài khoản, làm sáng đi trước sửa AI, máy báo còn chạy trong lúc sửa lâu, trả việc vì máy thì không tính lần thử. |
| `supabase/functions/xoa-tai-khoan` | Hàm xoá tài khoản trên máy chủ (xoá ảnh trong kho rồi xoá tài khoản). |
| `supabase/HUONG_DAN_SUA_ANH.md` | Cài Supabase (Free, Singapore), email gửi mã (Resend), Google, Apple, nối app. |
| `may-sua-anh/` | Máy sửa ảnh chạy trên máy Khoa: lấy việc trong hàng đợi, làm sáng hay sửa AI (Qwen-Image-Edit-2511 ngay trên card RTX 6000 Ada), trả kết quả, dọn kho. Python (Pillow; phần AI thêm torch + diffusers), chạy nền bằng systemd. |
| `supabase/seed.sql` | Dữ liệu mẫu GIẢ (3 chùa, 2 kinh chỗ giữ chỗ, lịch, 1 bài). |
| `supabase/tests` | 72 kiểm tra hành vi RLS/ràng buộc + 26 kiểm tra hồ sơ, tôn giáo, thống kê + 141 kiểm tra hàng đợi làm rõ ảnh. |
| `apps/mobile` | App Expo (SDK 58, expo-router) chạy bằng **dữ liệu giả trên máy**; riêng tạo hồ sơ (Apple / Google / email) và Làm rõ ảnh đã nối Supabase (ẩn khi chưa đặt khoá). Có màn đầu một trang (giới tính, nhóm tuổi, tên), Trang chủ Cội Nguồn Việt, 5 tab (Trang chủ, Thờ phụng, Tôn giáo, Lịch âm, Tôi), ngày giỗ, phòng tụng kinh với **Phật đường 3D** (Sen, người ra vào giả lập, mời bạn), **Phật đường online** và **Thánh đường online** (phòng chung, vào từ trang chủ), trình đọc kinh, Bàn thờ (bàn dưới chọn Gia tiên · Thần Tài · Ông Táo), tab Lịch âm kiểu lịch bloc (lịch tháng, đổi ngày, giờ đẹp, tiết khí, ngày lễ theo tôn giáo, giỗ và sự kiện gia đình). 489 test + typecheck + bundle iOS/Android đều qua. |
| Bản mẫu giao diện | Canvas 10 màn hình (xem artifact "Chùa App: giao diện phòng tụng kinh"). |
| Web dashboard cho chùa | Chưa làm. |

## Chạy kiểm tra

```bash
# Lịch âm
cd packages/lunar && npm install && npm test && npm run typecheck

# App (dữ liệu giả, không cần mạng cho logic)
npm install                      # chạy ở thư mục gốc (npm workspaces)
cd apps/mobile && npm test && npm run typecheck
npx expo start                   # mở bằng Expo Go hoặc development build

# Schema (cần một Postgres cục bộ, không cần PostGIS; xem ghi chú dưới)
cd supabase/tests && pip install psycopg2-binary
PGHOST=... PGPORT=... PGUSER=... python3 setup_db.py && python3 rls_tests.py && python3 ho_so_tests.py && python3 sua_anh_tests.py

# Máy sửa ảnh (không cần mạng)
cd may-sua-anh && pip install -r requirements.txt && python3 -m unittest test_may_sua_anh
```

`setup_db.py` chạy lần lượt mọi migration (0001 rồi 0002...) và thay cột `geography` bằng `text` chỉ trong môi trường kiểm tra
(PostGIS không có sẵn); file migration thật không bị đổi.

## Quyết định thiết kế đã chốt

- Đối tượng: người đi lễ thường xuyên; chùa Việt hải ngoại trước (thử Orange County), nhà thờ sau.
- Chùa như "store": có trang riêng, đăng thông báo (**chỉ ảnh**, tối đa 5 ảnh/bài), người dùng bấm **Kết nối** (trước đây "Theo dõi").
- Chỉ chùa đã **xác minh** (bạn duyệt tay) mới đăng bài được.
- Không bình luận. Miễn phí hoàn toàn. Đăng nhập ẩn danh; nhân vật (6: Anh, Chị, Chú, Cô, Ông, Bà; hình đại diện là ảnh nửa người cắt từ chính nhân vật 3D,
  `assets/avatar`, tổng ~100 KB) mặc định theo giới tính + nhóm tuổi, tên tùy chọn. Không chọn màu áo: nhân vật mặc áo gốc.
- **Màn đầu một trang** (Khoa chốt 29/11/2026, app nay đa tôn giáo): giới tính (Nam / Nữ), nhóm tuổi (Dưới 18, 18–24, 25–34,
  35–44, 45–54, 55–64, Từ 65; theo chuẩn khảo sát, để thống kê sau này) là bắt buộc, tên hiển thị không bắt buộc; bấm **Bắt đầu**
  là vào thẳng trang chủ. Nhân vật / xưng hô suy ra từ đó: dưới 35 Anh / Chị, 35–64 Chú / Cô, từ 65 Ông / Bà (`src/lib/hoSo.ts`),
  hiện luôn trên màn để người dùng thấy vì sao app hỏi. Mục Tôi → **Đổi** mở lại màn này để sửa (giữ nhân vật đã tự chọn nếu
  không đổi giới tính, tuổi; người dùng cũ chỉ có xưng hô vẫn sửa được). Không còn bước chọn chùa, bước thông báo:
  - bàn thờ mặc định **Ngũ tự**; lần đầu vào Thờ phụng hiện "Bàn thờ theo đạo của bạn: Phật giáo · Công giáo · Khác" ngay
    trên bàn thờ trên, chạm một lần là xong, đổi lại ở trang Tôn giáo (`ChonDao`, `daChonDao`). Lý do: người Mỹ gốc Việt khoảng
    37% Phật giáo, 36% Kitô giáo, 23% không tôn giáo (Pew), nên mặc định nào cũng sai với phần đông nếu không hỏi;
  - chọn nhân vật, ảnh, pháp danh (Phật giáo), tên thánh (Công giáo), chùa / nhà thờ: ở trang Tôn giáo;
  - xin quyền thông báo đúng lúc: khi đã có ngày giỗ đầu tiên hỏi "Nhắc trước 1 tuần và sáng hôm giỗ" (`HoiBatNhac`, hỏi một lần;
    bản web chưa nhận được nhắc thì dặn cách nhận), và nút **Bật thông báo trên máy này** trong mục Tôi khi máy chưa cho phép.
- Không gắn nhãn đạo cho người dùng: nhiều người chọn đạo hay vào chùa mà chưa chắc theo đạo. Chưa có tên thì hiện theo xưng
  hô (Anh, Chị...), kể cả trong Phật đường (trước đây hiện "Phật tử"); pháp danh, tên thánh đều không bắt buộc. Người ảo trong
  Phật đường chưa đặt tên cũng hiện theo xưng hô.
- Tụng kinh online: chùa tự live (YouTube), app nhúng link + bản kinh hôm nay để lật theo.
  Hội trường ảo (Phật đường 3D): ngồi tự do, người chỉ chuyển động, chạm hiện tên. Dùng Realtime Presence, không có bảng ghế.
- Tông giao diện ấm (kem, nâu, vàng đồng), có chế độ tối cho buổi tối.

## Trang chủ và các tab Cội Nguồn Việt (bản thử)

- Trang chủ theo ảnh thiết kế: ảnh tiêu đề (bản chốt: logo + khẩu hiệu "Gia đình - Tộc họ - Văn hoá") và nút cài đặt;
  ô **Âm lịch hôm nay** (ngày âm, năm can chi, ngày lễ sắp tới, chạm mở Lịch âm); ô **Ngày giỗ sắp tới** (giỗ gần nhất,
  chưa có thì mời thêm); hàng hai nút **Đi chùa online** / **Đi lễ online** (vào thẳng Phật đường online / Thánh đường online,
  xem mục dưới); **Thông báo mới** (3 thông báo mẫu, chùa đã kết nối sắp / đang tụng thì lên đầu; "Xem tất cả" mở thêm bài của
  các chùa đã kết nối); ô **Gia đình / Tộc họ / Văn hoá**; banner **Tuần lễ Di sản Việt**.
- **Mọi kích thước trang chủ tính sẵn** trong `src/lib/home.ts` (hàm thuần, có test) theo bề ngang, chiều cao, vùng an toàn
  và **cỡ chữ của máy**. Chữ trang chủ và thanh tab theo cỡ chữ của máy nhưng **tối đa 1,15 lần** (máy để cỡ chữ lớn
  không làm vỡ bố cục); các màn đọc (kinh, văn khấn) vẫn phóng to bình thường.
  - Ảnh tiêu đề: cây logo đặt ngay dưới thanh trạng thái (máy có Dynamic Island: sát đáy đảo), khoảng trắng phía trên
    dư thì cắt bớt, thiếu thì đẩy xuống. Ô Âm lịch đè 6 pt lên phần mờ ở đáy ảnh.
  - Ô Âm lịch: hai dòng bên phải ("Mùng 1 tháng 11:" / "còn 14 ngày (9/12)") luôn vừa một dòng: thiếu chỗ thì thu chữ bên
    phải (tối đa 15%), rồi tiêu đề bên trái. Tên lễ dài được rút gọn ("Vía Quan Âm").
  - Ô giỗ: cao theo 3 dòng chữ, không thấp hơn tỉ lệ ảnh mẫu. Hình bàn thờ giữ bề ngang, neo đáy; ảnh đã nối sẵn
    60 px nền phía trên nên ô cao lên không lộ mép. Vạch ngăn do app vẽ, luôn ở giữa. Chỗ hẹp thì bỏ năm ("13/12 • Còn 18 ngày").
  - Thông báo: chữ nhỏ hơn bản đầu ~13%, khoảng cách gọn hơn, giữ 3 thông báo. Gia đình / Tộc họ / Văn hoá: biểu tượng
    và chữ nhỏ hơn ~20%. Banner Di sản thấp hơn ~16% (cắt mép trên/dưới), cách hàng trên rộng hơn.
  - Màn hình đầu tiên luôn lộ ít nhất 40 pt hàng Gia đình / Tộc họ / Văn hoá. Máy thấp (iPhone SE, Android 640) hoặc chữ
    rất to thì thu gọn dần: mô tả thông báo 1 dòng → khoảng đệm gọn → bớt thông báo → chữ trang chủ không phóng theo máy →
    banner online gọn (xem mục Phật đường online).
- Thanh tab nổi (thẻ kem bo tròn, tab đang chọn là ô vàng nhạt): Trang chủ, **Thờ phụng** (màn Bàn thờ cũ), **Tôn giáo**,
  **Lịch âm** (lịch bloc, xem mục Tab Lịch âm), Tôi. Nhãn tự thu cho vừa ô. Ở tab Thờ phụng (nền tối) nền quanh thanh tab và chữ thanh trạng thái đổi theo.
- **Tôn giáo**: chọn Phật giáo, Công giáo hoặc Khác (lưu trên máy; chi tiết ở mục dưới). Phật giáo hiện danh sách chùa như tab
  Chùa cũ (vào chùa → Vào Phật đường); Công giáo hiện trang Nhà thờ "Sắp có"; Khác có nút gạt Chùa · Nhà thờ.
- Trang mới: **Gia đình** (gom ngày giỗ, bàn thờ, văn khấn đã có + cây gia phả sắp có), **Tộc họ** và **Văn hoá** (sắp có),
  **Thông báo** (xem tất cả).
- Hình trang chủ (`assets/home`): ảnh tiêu đề là file Khoa thiết kế (thu về 1320 px = 3x của 440 pt). Hình bàn thờ, chim Lạc,
  banner Di sản **tạm cắt từ ảnh thiết kế** nên chưa thật sắc; bản phát hành thay bằng PNG riêng độ phân giải cao.
  Cách làm lại các hình: `~/looks/home_assets.py`, `~/looks/home_assets2.py` (máy làm việc của Claude).
- Dữ liệu lưu riêng (khoá `coi-nguon-viet/state/v1`), không đụng dữ liệu của Chùa App 3D.
- Mã: `src/app/(tabs)/index.tsx`, `src/components/CoiTabBar.tsx`, `src/components/home/`, `src/app/(tabs)/ton-giao.tsx`,
  `src/components/ton-giao/ChuaList.tsx`, `src/lib/home.ts` (bố cục), `src/lib/textFit.ts` (đo chữ), `src/lib/tabs.ts`,
  `src/lib/thongBao.ts`. Test: `test/home.test.ts` (10 cỡ máy x 6 cỡ chữ: logo không bị che, chữ không xuống dòng,
  ô giỗ đủ 3 dòng, lộ hàng Gia đình / Tộc họ / Văn hoá; ngày 25/11/2026 khớp ảnh mẫu).

## Phật đường online và Thánh đường online (phòng chung)

Khoa chốt 29/11/2026: mỗi đạo có một phòng chung ai cũng vào được, không cần kết nối chùa / nhà thờ nào (lúc đầu ít chùa tham gia,
gom người về một sảnh thì mới đông; sau này phát 24/24). Phật đường riêng của từng chùa vẫn giữ như cũ.

- **Trang chủ, dưới ô giỗ:** hai **banner** chung một hàng **Đi chùa online** và **Đi lễ online** (Khoa 30/11/2026: cao gấp đôi
  hàng nút cũ, tên đậm, có dòng ghi chú, thiết kế cho thu hút), bấm là vào thẳng phòng, không qua trang trung gian.
  - Nền là ảnh bàn thờ Khoa thiết kế, tượng Phật Thích Ca / thánh giá đặt lệch phải để chữ không che mặt tượng, nửa dưới phủ nâu
    cho chữ trắng đọc rõ (`assets/home/online_chua.webp`, `online_le.webp`, cắt bằng `~/looks/online_banner.py`).
  - Góc trên trái là nhãn nhỏ: Phật đường online ghi giờ tụng "Tụng kinh 20:00", trong giờ tụng (20:00 tới trước 21:00, giờ trên
    máy) thành "Đang tụng kinh" nền cam, chấm nhấp nháy (`nhanChuaOnline` trong `src/lib/online.ts`, xét lại mỗi 30 giây);
    Thánh đường online ghi "Mở cửa 24/24". Dưới trái: tên đậm (tới 18 điểm) và ghi chú "Lạy Phật, tụng kinh" / "Dự lễ, cầu
    nguyện".
  - Mũi tên › ở góc phải dưới, ngang dòng ghi chú, trên nền nâu đậm của ảnh cho rõ (Khoa 30/11/2026, lúc đầu để giữa cạnh phải
    như thẻ ngày giỗ nhưng lẫn vào tượng); thêm một vệt tối lệch xuống 1 điểm cho nổi. Ghi chú tính cỡ chữ trong phần chừa mũi
    tên (`noteW`, `chevBottom` trong `onlinePlan`), không chạm mũi tên.
  - Cao 88 (máy rộng như Pro Max cao theo bề ngang, 97); máy thấp 80; máy rất thấp gọn 64 (bỏ nhãn nhỏ). Cỡ chữ tính sẵn cho
    vừa (`onlinePlan` trong `src/lib/home.ts`, có test cho 9 cỡ máy x 6 cỡ chữ).
  - Vẫn giữ luật lộ ít nhất 40 điểm hàng Gia đình / Tộc họ / Văn hoá ở màn đầu (`LEVELS`): máy thường chữ mặc định thường phải để
    mô tả thông báo 1 dòng (banner chiếm thêm 44 điểm); chữ to thì thêm khoảng đệm gọn; máy thấp còn 2 thông báo; máy rất thấp
    banner gọn; Android 640 còn 1 thông báo.
- **Phật đường online** (`/phong-tung?id=online`): y như Phật đường của chùa (cùng màn, Sen, mời bạn, kinh). Khung phát chưa có
  luồng 24/24 (nhúng link hay TikTok tính sau) nên hiện ảnh Phật đường mẫu; có link thì điền `livestreamUrl` của
  `PHAT_DUONG_ONLINE` trong `src/lib/online.ts`.
- **Thánh đường online** (`/thanh-duong`, `src/app/thanh-duong.tsx`): bản đơn giản chuyển từ bản thử Thanhduong3D. Khung phát
  chưa có Thánh lễ trực tiếp thì hiện bàn thờ Chúa Khoa thiết kế (ảnh `top_chua` + hai cây nến, cắt 16:9:
  `assets/thanh-duong/thanh-le.webp`); tab **Thánh đường** / **Bài đọc** (Bài đọc còn là chỗ giữ trước); sảnh 3 Khu x 32 chỗ ghế
  quỳ; chạm chỗ trống thì vào từ cửa, chấm nước thánh, lên lối giữa, cúi mình ở đầu hàng, vào chỗ, quay lên bàn thờ, quỳ cầu nguyện
  rồi ngồi; nút **Đứng / Quỳ / Ngồi** trong lúc lễ; **Rời chỗ**; chạm người khác hiện tên (Báo cáo · Chặn như Phật đường).
  - Nhân vật của mình theo hồ sơ (6 nhân vật, bản thử chỉ có Chị / Anh); tên như chỗ chung (tên thánh chỉ khi chọn Công giáo).
  - **Tạm** (Khoa đang chờ thiết kế động tác): người đi dùng khung đi / rẽ / ngồi của Phật đường (cùng bộ `assets/anim`, không tốn
    thêm dung lượng); cúi mình là co người lại, quỳ là khung giữa lúc ngồi xuống, chấm nước thánh là đứng lại một lúc. Có clip nhà
    thờ thì khai báo trong `src/lib/thanh-duong/anims.ts` (`cui`, `quyVao`, `quyNgoi`, `ngoiDung`, `nuocThanh`): màn tự dùng clip, không
    phải sửa đường đi. Ảnh sảnh (cung thánh, ghế quỳ, sàn đá, bình nước thánh) vẽ tạm trong `assets/thanh-duong`.
  - Chỉnh nhanh: đầu `src/app/thanh-duong.tsx` (`PRAY_MS`, `LEAVE_PRAY_MS`, `HOLY_MS`, `BOW`, `KNEEL_AT`, `AROUND_MS`),
    `src/lib/thanh-duong/layout.ts` (`CELL_W`, `CELL_H`, `LANE`, `AISLE`, `FRONT`, `ENTRY`, `DECOR`), `src/lib/thanh-duong/presence.ts`
    (tên mẫu, `INITIAL_FILL`). Đường đi dùng chung `src/lib/phat-duong/plan.ts`. Người ra vào là giả lập.
- **Thông báo chùa sắp tụng / đang tụng → vào thẳng Phật đường của chùa đó** (bài đăng ảnh của chùa thì vẫn mở trang chùa):
  - trong app: chùa đã kết nối có thông báo "… sắp tụng kinh" từ 15 phút trước giờ tụng, "… đang tụng kinh" tới 1 tiếng sau
    (giờ trên máy), lên đầu Thông báo mới ở trang chủ và trang Thông báo (`thongBaoTungKinh` trong `src/lib/thongBao.ts`);
  - nhắc "… sắp tụng kinh" (15 phút trước) có đường dẫn `/phong-tung?id=<chùa>`: app trên điện thoại gắn vào `data.url` của thông
    báo, bấm vào thì mở màn đó (`src/lib/moTuThongBao.ts`, theo mẫu của expo-notifications SDK 58, cả lúc app đang chạy lẫn lúc mở
    app bằng thông báo); bản web gửi đường dẫn lên máy chủ nhắc, máy chủ gửi kèm trong web push, `public/sw.js` mở đúng màn (trang
    đang mở sẵn thì nhắn sang trang, `src/lib/moTuThongBao.web.ts`). Chỉ nhận đường dẫn trong app (bắt đầu bằng một "/",
    `src/lib/duongDan.ts`, máy chủ kiểm lại trong `web-host/nhac/lich.mjs`).

## Tôn giáo và bàn thờ trên (Thờ phụng)

- Tab **Tôn giáo** có 3 lựa chọn: **Phật giáo**, **Công giáo**, **Khác** (Khoa đổi tên 29/11/2026; trước là "Không"; mã vẫn
  là `'khong'`). Người mới mặc định Khác. Ngay dưới là dòng **Bàn thờ:** theo lựa chọn (`ban` trong `src/lib/tonGiao.ts`):

  | Lựa chọn | Dòng ở tab Tôn giáo |
  |---|---|
  | Phật giáo | Bàn thờ: Phật, Quan Âm, Gia tiên |
  | Công giáo | Bàn thờ: Chúa, Đức Mẹ, Gia tiên |
  | Khác | Bàn thờ: Ngũ Vị Gia Thần, Gia tiên |

- **Đổi tôn giáo** là đổi cả bàn thờ trên, bàn thờ gia tiên (dải đồ thờ, nến / hương) và nghi thức (nút thắp, bài khấn / lời
  nguyện) ở Thờ phụng. Giữ nguyên dữ liệu gia tiên (ảnh thờ, tên, ngày giỗ) và danh sách chùa, nhà thờ đã kết nối. Đã thiết lập
  tôn giáo rồi (`daChonDao`) thì hỏi trước (câu chữ theo mẫu Khoa): "Thay đổi thiết lập tôn giáo? Bàn thờ và nghi thức thờ phụng sẽ
  được cập nhật theo …. Thông tin gia tiên và các kết nối của bạn vẫn được giữ nguyên." (Hủy / Xác nhận). Chưa thiết lập thì đổi
  ngay, không hỏi.
- Danh sách bên dưới: Phật giáo là **Chùa của bạn**; Công giáo là **Nhà thờ của bạn** (sắp có); Khác có nút gạt **Chùa · Nhà thờ**
  (không theo đạo vẫn có người muốn đi chùa, đi lễ ở chùa / nhà thờ gần nhà). Nút **Kết nối** / **Đã kết nối** (trước đây Theo dõi /
  Đang theo dõi), nhóm "ĐÃ KẾT NỐI", "… người kết nối". Bấm **Kết nối** là kết nối ngay; bấm **Đã kết nối** thì hỏi "Hủy kết nối?
  Bạn sẽ không còn nhận thông báo từ chùa này. Bạn có thể kết nối lại bất cứ lúc nào." (Giữ kết nối / Hủy kết nối, chữ đỏ), ở cả
  danh sách lẫn trang chùa (`src/components/ton-giao/hoiHuyKetNoi.ts`). Kết nối chùa, nhà thờ chỉ phục vụ đi chùa, đi lễ (thông
  báo, vào Phật đường): **không** đổi bàn thờ hay văn khấn, những thứ đó vẫn theo lựa chọn tôn giáo.
- Dưới lựa chọn là dòng **Bạn trong Phật đường** (khi xem chùa: Phật giáo, hoặc Khác → Chùa) hoặc **Tên thánh** (Công giáo), mở
  màn `src/app/nhan-vat.tsx`:
  - nhân vật (6 hình), ảnh của bạn; **pháp danh chỉ có ở Phật giáo**. Khác → Chùa không có ô pháp danh, Khác → Nhà thờ không có
    dòng tên thánh. Pháp danh / tên thánh đã nhập vẫn giữ trong máy khi đổi đạo, chỉ không hiện (`tenTrongPhatDuong`,
    `tenHienThi` trong `src/lib/hoSo.ts`);
  - đổi nhân vật chỉ đổi hình / xưng hô, **không** đổi giới tính và nhóm tuổi đã khai (hai thứ này chỉ sửa ở màn đầu, mục Tôi → Đổi);
  - chú thích ảnh: "Ảnh chỉ hiển thị khi người khác xem thông tin nhân vật của bạn."
- Bàn thờ trên theo tôn giáo (`src/lib/banTho.ts`, mỗi đạo nhớ vị đã chọn riêng):

  | Tôn giáo | Vị thờ | Thắp | Hào quang | Câu dưới ảnh (tạm) |
  |---|---|---|---|---|
  | Phật giáo | Thích Ca, Quan Âm | hương | tia sáng xoay | Nam mô … (3 lần) |
  | Công giáo | Chúa, Đức Mẹ | **nến** (app vẽ cây nến, cháy ngắn dần) | sáng dịu | Lạy Chúa Giêsu… / Lạy Mẹ Maria… |
  | Khác | Ngũ tự (thờ Ngũ Vị Gia Thần) | hương | không | Kính lạy Ngũ Vị Gia Thần… |

- Nút trên bàn thờ: Công giáo là "Thắp nến" và "Cầu nguyện"; bàn gia tiên có ba nút "Thắp nến", "Thắp hương" và
  "Cầu cho ông bà" / "Cầu nguyện giỗ …" (nến và hương thắp, cháy riêng). Ba nút chia nhau đúng hàng hai nút cũ, không cao thêm:
  chữ nhỏ hơn một cỡ (14), đang cháy thì nút ghi gọn "Đang cháy", nút cầu nguyện rộng hơn chút; nhãn dài (giỗ) xuống tối đa 2 dòng
  trong nút (`Actions` trong `src/components/ban-tho3d/ui.tsx`).
  Nến cháy 7 phút ở mọi bàn có nến, hương 3 phút. Nến do app tự vẽ như nén hương (ảnh nền chỉ có chân nến): cây nến tách từ
  ảnh thiết kế (`assets/ban-tho/nen_*.webp`), thắp lên thì ngắn dần, phần đầu có tim và ngọn lửa tụt xuống theo; cháy hết thì tắt,
  còn mẩu nến (20% thân), bấm "Thắp lại" là cây nến mới (`Candles`, `thanNenConLai` trong `src/lib/huong.ts`).
- Bài khấn theo tôn giáo (`src/lib/vankhan.ts`): Phật giáo giữ nguyên; Công giáo là lời nguyện (Dấu Thánh Giá, cầu cho ông bà,
  cầu nguyện ngày giỗ, kết Amen, ghi ngày dương kèm ngày âm, không cần họ tên / địa chỉ gia chủ); Khác là khấn thần linh
  (Ngũ Vị Gia Thần) và khấn gia tiên, giỗ bỏ câu niệm Phật. Công giáo gọi mục này là "Lời nguyện". **Các câu chữ là bản tạm, Khoa sửa sau.**
- **Ngũ tự** dùng ảnh Khoa thiết kế (bài vị "Ngũ Vị Gia Thần", bát hương sứ, hai đèn lồng đỏ): nối hai bên bằng khung gỗ kéo dài,
  4 mép nhoè và tối dần vào màu gỗ của tầng (`~/looks/ngutu_asset.py`). App vẽ quầng sáng mềm cho hai đèn lồng và 3 nén hương trong bát.
- **Chúa, Đức Mẹ** dùng ảnh Khoa thiết kế (28/11/2026; khung gỗ vòm, hai đèn treo có thánh giá, hai chân nến đồng, hoa ly
  trong bình sứ xanh; Chúa là thánh giá INRI với Kinh Thánh mở, Đức Mẹ đứng trên mây với vòng 12 ngôi sao). Ảnh gốc 1199 × 1312
  cắt bớt thân bàn ở hàng 900 (còn tới dưới mép bàn như mẫu Phật), phóng cao 1254 rồi nối hai bên, mép nhoè vào màu gỗ
  (`~/looks/cong_asset.py`). Hai ảnh chung khung nên chung vị trí nến, đèn (`KHAM_CONG` trong `src/lib/ban-tho-skin.ts`); hào quang dịu
  riêng: Đức Mẹ quanh vòng sao, Chúa sau đầu và thanh ngang. Thay ảnh khác: sửa toạ độ ảnh gốc trong `cong_asset.py` rồi chạy lại.
  Cây nến (cả bàn trên lẫn bàn gia tiên) đã xoá khỏi ảnh: bàn trên vẽ lại vách gỗ phía sau (lấy hai bên soi gương rồi hoà dần, vân
  gỗ dọc liền mạch), dải gia tiên để trong suốt; cây nến tách thành `nen_*.webp` cho app vẽ và cho cháy ngắn dần.

## Bàn thờ gia tiên theo tôn giáo (Thờ phụng, tầng dưới)

- **Chạm một ảnh thờ** (Khoa 30/11/2026): hiện các nút ‹ Trước, Sau ›, Sửa, Xóa và dưới đó nút **Thay hình** (ảnh chưa có
  hình: **Thêm hình**). Thay hình: điện thoại hỏi chọn thư viện hay chụp, web mở thẳng ô chọn ảnh (trình duyệt tự cho chụp),
  lưu luôn vào ảnh đó, không qua hộp sửa (`layAnh` trong `src/components/ban-tho3d/layAnh.ts`, dùng chung với hộp thêm / sửa).
  - **Tên người** nằm ở **góc trái trên của ảnh** (Khoa 30/11/2026), trên nền tối mờ (`TenAnh` trong
    `src/components/ban-tho3d/ui.tsx`): xa bát hương, khói, hoa sen ở dưới (trước đây tên ở đáy ảnh, đụng nén hương, khói, hoa);
    nằm trên ảnh đã tải lên, đọc được cả trên ảnh nền trắng / xanh nhạt; tên dài thì cắt bằng "…". Đang chọn ảnh thì các nút vẽ
    ở lớp trên cùng, trên dải bàn và hương khói, bỏ chọn là ẩn. Trước đây nén hương vẽ đè lên nút "Sau ›", "Sửa", và vùng chạm
    thắp hương nằm đè lên các nút đó.
- **Chỉnh ảnh thờ** (Khoa 30/11/2026: chụp lại ảnh hay bị lệch, nghiêng, không vuông vức): chọn / chụp ảnh xong (hộp thêm ảnh,
  nút Thay hình) là qua màn **Chỉnh ảnh thờ** (`src/components/ban-tho3d/SuaAnh.tsx`): khung đúng 3:4 có lưới chia ba, kéo để
  dời, hai ngón để phóng to, thước **Nghiêng** (±20°, nấc 0,5°) cho mặt người thẳng theo lưới, thước **Phóng to** (tới 400%),
  nút **Xoay 90°**, **Đặt lại**; Xong là cắt đúng khung đang thấy, lưu rộng tối đa 900. Hộp thêm / sửa ảnh có thêm nút **Chỉnh
  ảnh** để chỉnh lại ảnh đang có. Không dùng khung cắt của hệ máy nữa (iPhone chỉ cắt vuông, web không có).
  - Làm hết trên máy bằng `expo-image-manipulator` (gói Expo, có sẵn trong Expo Go; bản tự dựng bằng EAS cần dựng lại vì gói
    có mã native). Toán cắt / xoay / giữ khung không lộ góc trống: `src/lib/suaAnh.ts`, bài thử `test/sua-anh.test.ts`.
  - Bản web: `resize` chỉ đưa bề ngang (bản web của thư viện coi `height: null` là cao 0 rồi lỗi).
  - **Làm rõ ảnh thờ** (Khoa chốt 30/11/2026): nút **Làm rõ ảnh** dưới ảnh thờ đang chọn và trong hộp thêm / sửa ảnh, mở màn
    chọn một trong hai cách:
    - **Làm sáng ảnh**: miễn phí, không giới hạn. Máy Khoa chỉnh sáng tối, làm nét nhẹ, giữ nguyên màu, vài giây là xong.
    - **Sửa ảnh bằng AI**: mỗi hồ sơ 10 lượt miễn phí, giao ảnh xong mới trừ. Máy sửa ảnh chạy mô hình **Qwen-Image-Edit-2511**
      (giấy phép Apache 2.0) ngay trên card RTX 6000 Ada của máy Khoa, không trả tiền dịch vụ nào theo ảnh (Khoa chốt bỏ Runware
      30/11/2026), để xoá vết trầy, bụi, bóng loá, giữ nguyên khuôn mặt. Vài phút một ảnh. Không làm đẹp, không đổi mặt. Ảnh
      đen trắng giữ đen trắng (máy tự nhận ra). Lệnh đầu tiên chỉ làm sạch nền, để nguyên đốm trên mặt; lệnh mới (1/12/2026) nói
      thẳng phải xoá gì; so lệnh cũ / mới trên cùng ảnh: `bo_qwen.py so` (`may-sua-anh/README.md`).
    - Ảnh cũ giữ nguyên tới khi người dùng xem trước / sau rồi chọn **Dùng ảnh mới**.
    - Vào app dùng mọi thứ không cần đăng nhập (App Store 5.1.1(v)). Bấm **Làm rõ ảnh** lần đầu là mời tạo hồ sơ ngay cho
      người dùng tò mò: **Apple**, **Google** (một chạm), hoặc **email** gửi mã 6 số gõ ngay trong app (không bấm link: trên iPhone
      link mở Safari, không vào app ở màn hình chính). Chỉ hiện cách đã bật trên Supabase (app đọc `/auth/v1/settings`): chưa làm
      xong Apple thì không có nút Apple, bật trên trang Supabase là tự hiện. Email gửi qua Resend (gói Free) lúc thử; host thật
      chuyển Amazon SES. Mục Tôi có thêm phần **Hồ sơ** (tạo hồ sơ, còn mấy lượt, đăng xuất).
    - Hồ sơ trên máy chủ chỉ lấy tên hiển thị, giới tính, nhóm tuổi, xưng hô, pháp danh, tên thánh, tôn giáo đã nhập (không bắt
      gõ lại); ảnh thờ, ngày giỗ, địa chỉ, tên gia chủ vẫn chỉ nằm trên máy.
    - Bản web: đăng nhập Apple / Google là rời trang; hộp đang dở (tên, ngày giỗ, ảnh mới chọn) được cất lại rồi mở lại đúng chỗ
      khi quay về (`src/lib/nhapAnh.ts`, `/ban-tho?nhapAnh=1`).
    - **Hàng đợi trên Supabase** (dự án Free, vùng Singapore: người dùng chủ yếu ở Việt Nam, rồi Mỹ), app không gọi thẳng máy Khoa:
      ảnh gốc vào kho tạm riêng tư `sua-anh`, tạo việc; máy sửa ảnh (`may-sua-anh/`, trên máy Khoa) tự kết nối ra nhận việc, sửa,
      trả kết quả. Máy tắt / mất điện thì ảnh nằm chờ (app báo "Máy sửa ảnh đang nghỉ"), bật lại tự làm; làm dở quá 15 phút thì trả
      lại hàng chờ, thử tối đa 3 lần (trả về vì máy thì không tính); mỗi người tối đa 3 ảnh đang chờ (cả hai loại). Làm sáng (vài
      giây) đi trước sửa AI (vài phút). Máy chưa cài phần AI, chưa tải mô hình, hay card đang bận việc khác thì chỉ nhận làm
      sáng; app báo "Sửa ảnh AI đang tạm nghỉ". Ảnh chỉ nằm tạm: lấy kết quả xong, lỗi / huỷ quá 1 giờ, hay quá 7 ngày là máy xoá.
    - Đóng app lúc đang chờ: mở lại bàn thờ thì báo "Ảnh ... đã làm rõ xong" (Để sau / Xem), nút dưới ảnh thành **Xem ảnh đã làm
      rõ**. Bản web có thêm **Báo cho tôi khi xong**: máy sửa ảnh nhờ máy chủ nhắc gửi thông báo, bấm vào mở thẳng trước / sau
      (`/ban-tho?lamRo=<ảnh>`). App điện thoại dựng riêng: thông báo đẩy để sau (cần dựng EAS có khoá APNs / FCM).
    - **Xóa tài khoản và dữ liệu** (mục Tôi): có hồ sơ thì xoá luôn trên máy chủ (hàm `supabase/functions/xoa-tai-khoan`: xoá ảnh
      trong kho rồi xoá tài khoản; hồ sơ, lượt, việc xoá theo), rồi mới xoá trên máy.
    - Tiền: chỉ tốn điện máy Khoa. Làm sáng gần như không tốn gì; sửa AI card chạy hết sức 2–3 phút một ảnh, khoảng 0,0125 kWh,
      tức 1.000 ảnh cỡ 4–5 USD tiền điện (qua dịch vụ trả theo ảnh cỡ 50 USD). Cài đặt: `may-sua-anh/README.md`.
    - Không xác nhận số điện thoại: một tin SMS xác nhận về Việt Nam đã $0.12–0.34; Zalo ZNS rẻ nhưng cần công ty ở Việt Nam.
    - Cài đặt: `supabase/HUONG_DAN_SUA_ANH.md`. Chưa đặt `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY` thì app ẩn phần
      này, mọi thứ khác như cũ.
    - **Dự án Supabase đã tạo** (30/11/2026): `coi-nguon-viet`, mã `jnipwsipasynlewedjam`, gói Free, vùng Singapore; đã chạy SQL
      0001–0006, có hàm `xoa-tai-khoan`, kho `sua-anh`; đã thử quyền thẳng trên database thật. Khoa cài xong Auth (email qua
      Resend, Google, địa chỉ quay về `coinguonviet.tabx.app`), khoá báo xong của máy chủ nhắc, và máy sửa ảnh đang chạy (làm
      sáng); bản web host có khoá nên nút Làm rõ ảnh đã bật. Còn: cài phần AI + tải mô hình trên máy sửa ảnh
      (`may-sua-anh/README.md`, mục Sửa ảnh AI trên card), Apple khi có Apple Developer.
    - Thử: `supabase/tests/sua_anh_tests.py` (228 kiểm tra), `may-sua-anh/test_may_sua_anh.py` (60, có mô hình giả, không cần
      card), `test/lam-ro.test.ts` (35), và chạy thử tự động trên trình duyệt thật cả đường đi, 46 bước (Supabase giả dựng trên
      PostgREST thật + Postgres 16, máy sửa ảnh thật với bộ AI thật, chỉ mô hình là giả): mời tạo hồ sơ, mã email, sửa AI khi máy
      nghỉ rồi bật lại, đang sửa ("thường mất vài phút"), trước / sau, trừ lượt, Google rời trang rồi quay về đúng chỗ, làm sáng
      cả khi hết lượt AI (không trừ lượt, không gọi mô hình), huỷ, báo xong khi mở lại, bấm thông báo, xoá tài khoản.
    - Để sau: sao lưu ảnh thờ, ngày giỗ lên tài khoản (khi người dùng đã quen app); quét ảnh tự nắn thẳng (VisionKit / ML Kit); nút
      Apple của chính máy (`expo-apple-authentication`) khi đưa app lên App Store; Google Play cần thêm một trang web để yêu cầu xoá
      tài khoản.
- Đồ thờ trên bàn gia tiên đổi theo lựa chọn ở tab Tôn giáo (`BOTTOM_SKIN` trong `src/lib/ban-tho-skin.ts`).
  Ảnh thờ, tên, ngày giỗ, bài khấn giữ nguyên; chỉ đổi dải đồ thờ và hiệu ứng.

  | Tôn giáo | Ảnh dải | Đồ thờ | Nút thắp |
  |---|---|---|---|
  | Phật giáo | `ban_tien.webp` (Khoa thiết kế) | 2 bình sứ xanh cắm sen, 2 đèn hoa sen trên chân đồng (app thêm quầng ấm), 2 chén trà, bát hương sứ xanh hoa sen (app cắm 3 nén hương) | Thắp hương |
  | Khác | `ban_tien_khong.webp` (Khoa thiết kế) | án thư, 2 đèn lồng đỏ cột rồng ở hai đầu bàn (app vẽ quầng sáng), bình sứ hoa lam cắm cúc vàng, ly trắng, lan vàng, 2 chén có nắp, bát hương sứ rồng (app cắm 3 nén hương), mâm ngũ quả sứ | Thắp hương |
  | Công giáo | `ban_tien_cong.webp` (Khoa thiết kế) | 2 bình sứ xanh cắm ly trắng, 2 nến trên chân đồng (app vẽ nến, cháy ngắn dần), bát sứ có thánh giá (app cắm 3 nén hương) | Thắp nến, Thắp hương (hai nút riêng; nến 7 phút, hương 3 phút) |

- Công giáo thắp cả nến và hương ở bàn gia tiên: hướng dẫn của HĐGM Việt Nam cho phép bàn thờ tổ tiên có nến, hương, hoa,
  trái cây, ảnh người đã khuất (không đặt hồn bạch, linh vị), đặt dưới bàn thờ Chúa.
- Dải Công giáo là ảnh Khoa thiết kế (1536 × 1024 nền trong suốt), cắt từ trên ngọn hoa tới hết gờ mặt bàn, bỏ thân tủ
  (`~/looks/cong_asset.py`). Hoa ly cao nên dải cao hơn dải chuẩn: 528/1280 thay vì 427/1280 (`ratio` trong `BOTTOM_SKIN.cong`);
  ảnh thờ vẫn giữ cỡ như dải chuẩn (Khoa: hoa chỉ che phần thân ảnh, không che mặt).
- Dải Phật giáo là ảnh Khoa thiết kế (28/11/2026; 1536 × 1024 nền trong suốt, thay dải cũ rối mắt), cắt như dải Công giáo: từ
  trên ngọn sen tới hết gờ mặt bàn, bỏ thân tủ (`~/looks/phat_asset.py`), nên cao hơn dải chuẩn một chút: 470/1280; ảnh thờ vẫn giữ
  cỡ chuẩn. Quầng sáng vẽ sẵn quanh hai đèn sen bị vỡ ô vuông (thấy rõ trên nền gỗ tối) nên được làm mịn lại, đồ vật giữ nguyên;
  app thêm quầng ấm thở chậm phía sau dải (không còn tia sáng xoay như dải cũ).
- Dải Khác là ảnh Khoa thiết kế (bản 4, 29/11/2026; 1774 × 887 nền trong suốt; bát hương thu nhỏ, bình hoa hạ thấp cho cân với
  các bàn khác). Bàn có diềm chạm hoa văn và chân bên dưới mặt bàn: cắt tới hết gờ mặt bàn (gồm bậc mỏng dưới gờ), bỏ diềm và chân
  như các dải khác, rồi thu về bề ngang 1280 (`~/looks/khong_asset.py`): dải 497/1280, ảnh thờ giữ cỡ chuẩn, nén hương dài như các
  bàn kia.
- Cỡ đồ thờ so với bề ngang ảnh (để thiết kế dải mới cho cân): bát hương rộng 14.8% (Phật) / 18.0% (Công giáo) / 17.2% (Khác),
  cao 12.4% / 12.6% / 12.7%; thân bình hoa rộng 8.1% / 10.0% / 8.1%, cao 13.2% / 16.7% / 16.3%; bình + hoa cao 30.6% / 35.4% / 30.9%.
- Khung mẫu để thiết kế (thư mục `design/`):
  - `mau-day-ban-gia-tien.png`: dải bàn gia tiên, PNG nền trong suốt 2560 x 854 (hoặc 1280 x 427). Toạ độ theo khổ 1280 x 427:
    vùng ảnh thờ x 280..1000, y 0..190 để trống; mặt bàn y 330..405, chân ảnh thờ y = 338, chân đồ vật y = 362;
    bát hương giữa x = 640 (miệng y ≈ 225); đèn / nến x = 340 và 940; hoa, mâm quả hai bên (x 18..272, 1008..1262);
    chén / đĩa nhỏ x 405..522, 758..875.
  - `mau-ban-tho-tren.png`: bàn thờ trên Công giáo, ảnh vuông 1254 x 1254 như khám Phật: tim nến (459, 886), (794, 886);
    tâm hào quang (627, 255); đèn treo (90, 310), (1162, 310).
  - Đặt đồ khác vị trí mẫu cũng được: khi có ảnh, đo lại toạ độ và ghi vào `BOTTOM_SKIN` / `TOP_SKIN`.

## Tab Lịch âm (lịch bloc, lịch tháng, ngày lễ theo tôn giáo, sự kiện gia đình)

Khoa phác hoạ và chốt 29/11/2026 (thay bản có mục đổi ngày nằm trên cùng làm cùng ngày). Từ trên xuống:

- **Thẻ ngày** kiểu lịch bloc (`src/components/lich/TheNgay.tsx`): "CHỦ NHẬT · THÁNG 11/2026", số dương to, "Ngày 21 tháng 10 âm
  lịch", "Năm Bính Ngọ · Tiết Tiểu Tuyết", lễ / giỗ / sự kiện của ngày đó (nếu có), rồi một câu ca dao, tục ngữ về cội nguồn,
  gia đình (49 câu dân gian, mỗi ngày một câu theo ngày Julian, `CA_DAO` trong `src/lib/lichThang.ts`).
- **Lịch tháng** (`LichThang.tsx`): tuần bắt đầu thứ Hai, số dương to và số âm nhỏ (mùng 1 ghi kèm tháng "1/10", tháng nhuận
  "1/6N"), Chủ nhật màu gạch, mùng 1 và Rằm nền vàng nhạt, hôm nay nền vàng đậm. Chấm dưới số: vàng là ngày lễ (theo tôn giáo),
  nâu đỏ là giỗ / sự kiện gia đình. **Chạm một ngày thì thẻ ngày đổi sang ngày đó**, có nút Hôm nay (cạnh số to) để về. Mũi tên
  đổi tháng.
- **4 ô**: Đổi ngày (`/doi-ngay`) · Giờ đẹp (`/gio-dep`, ngày đang chọn) · Văn khấn (Công giáo là Lời nguyện) · Tiết khí
  (`/tiet-khi`). **Công giáo không có ô Giờ đẹp** (giáo lý Công giáo, số 2116, bác bỏ bói toán, xem điềm). Chữ trong ô tự nhỏ lại
  cho vừa máy hẹp. Bỏ nút Văn khấn ở góc trên vì đã có ô.
- **Ngày lễ sắp tới**: 90 ngày tới theo tôn giáo, mỗi dòng có thứ ("T4, 09/12/2026", lễ âm lịch thêm ngày âm) và đếm ngược bên
  phải ("10 ngày", "Hôm nay"). 4 dòng đầu, có Xem thêm. Bấm một lễ thì lịch nhảy tới ngày đó.
- **Ngày giỗ & sự kiện gia đình**: thẻ SẮP TỚI là mục gần nhất (giỗ hay sự kiện), rồi danh sách gộp; giỗ có nút Văn khấn. Nút
  **+ Thêm ngày nhắc**.
- Cạnh tiêu đề "Lịch âm" có nút **Ngày giỗ & kỷ niệm** (Khoa 30/11/2026) đi tắt: bấm là cuộn xuống mục Ngày giỗ & sự kiện gia đình.
  Chữ nút tự nhỏ lại cho vừa máy hẹp.

**Đổi ngày** (`src/components/lich/DoiNgay.tsx`, phần tính `src/lib/doiNgay.ts`): mở sẵn chiều **Âm → Dương** (dương sang âm thì
chạm ngày trên lịch là thấy). Nút gạt hai chiều, ba ô Ngày / Tháng / Năm, gõ tới đâu đổi tới đó; kết quả kèm thứ, can chi, cách hôm
nay. Đổi chiều thì kết quả thành ngày nhập của chiều kia. Tháng nhuận chỉ hỏi khi năm âm đó nhuận đúng tháng đang nhập (năm Ất Tỵ 2025
có hai tháng 6). Báo ngày không có (31/4, 29/2 năm không nhuận, ngày 30 của tháng thiếu), thiếu ô, năm ngoài 1900–2100. Ô số bôi đen
khi chạm, gõ xong ô ngày, ô tháng thì tự sang ô sau (cả khi gõ lại đúng số đang có).

**Giờ đẹp** (`src/app/gio-dep.tsx`): 6 giờ hoàng đạo của ngày theo chi của ngày (bảng truyền thống, `gioHoangDao` trong
`packages/lunar`), các giờ còn lại, can chi ngày; mũi tên đổi ngày. Ghi rõ "để tham khảo". Đã đối chiếu: 17/2/2026 ngày Nhâm Tuất
(Dần, Thìn, Tỵ, Thân, Dậu, Hợi), 29/11/2026 ngày Đinh Mùi (Dần, Mão, Tỵ, Thân, Tuất, Hợi).

**Tiết khí** (`src/app/tiet-khi.tsx`): thẻ "Đang là tiết" (ngày bắt đầu, tiết sau) rồi 24 tiết của năm, ngày bắt đầu theo giờ
Việt Nam và nghĩa (Tiểu Tuyết: tuyết nhỏ...). Tính theo kinh độ Mặt Trời (`tietKhi`, `tietKhiTrongNam` trong `packages/lunar`), ngày
tiết bắt đầu đã tính là tiết mới; cả 24 ngày năm 2026 khớp lịch đã in.

**Ngày lễ theo tôn giáo** (`src/lib/ngayLe.ts`): Phật giáo thấy lễ Phật (kể cả mùng 1, Rằm) và lễ chung; Công giáo thấy lễ Công giáo
và lễ chung; Khác thấy cả hai.
- Lễ chung: Tết Nguyên Đán, Giỗ Tổ Hùng Vương (10/3 âm), Tết Trung Thu (15/8 âm).
- Lễ Công giáo theo lịch Phụng vụ Việt Nam: Mẹ Thiên Chúa, Hiển Linh (Chúa nhật 2–8/1), mồng Hai Tết kính nhớ Tổ tiên và Ông bà Cha
  mẹ, Lễ Tro, Thánh Giuse, Truyền Tin, Lễ Lá, Thứ Sáu Tuần Thánh, Phục Sinh, Thăng Thiên (Chúa nhật VII Phục Sinh), Hiện Xuống, Mình
  Máu Thánh Chúa (Chúa nhật sau Chúa Ba Ngôi), Phêrô Phaolô, Đức Mẹ Lên Trời, Các Thánh, Cầu cho các tín hữu đã qua đời, Chúa Kitô Vua,
  Các Thánh Tử Đạo Việt Nam (24/11), Chúa nhật I Mùa Vọng, Vô Nhiễm Nguyên Tội, Giáng Sinh, Thánh Gia Thất. Ngày Phục Sinh tính theo
  công thức; lễ dời ngày theo luật phụng vụ (Giuse, Truyền Tin rơi vào Tuần Thánh / Chúa nhật Mùa Chay; Vô Nhiễm rơi vào Chúa nhật).
  Cả năm 2026 khớp lịch Phụng vụ Việt Nam trên gcatholic.org.
- Mùng 1 / Rằm trùng lễ âm lịch lớn (Tết, Vu Lan, Trung Thu...) thì danh sách chỉ ghi lễ lớn.
- Cùng lọc ở: ô Âm lịch hôm nay trên Trang chủ (tên lễ Công giáo dài có tên ngắn), nhắc ngày lễ 19:00 tối hôm trước. Mục Tôi của
  Công giáo: "Ngày lễ lớn", không có "Mùng 1 và Rằm". Trang chùa vẫn dùng lễ Phật giáo.

**Sự kiện gia đình** (`src/lib/suKien.ts`, form `src/components/lich/FormSuKien.tsx`): màn **Thêm ngày nhắc** (`/gio/them`) có
hàng chọn Giỗ · Sinh nhật · Kỷ niệm cưới · Khác.
- Giỗ như cũ (âm lịch, văn khấn, ảnh thờ). Sinh nhật, Kỷ niệm cưới chọn **ngày dương**; Khác tự đặt tên, chọn âm hay dương. Năm
  không bắt buộc: có thì ghi "tròn 60 tuổi", "36 năm", "lần thứ 7". Sinh 29/2 thì năm không nhuận tính 28/2.
- Lưu riêng ở `suKien` (giỗ vẫn ở `gio`). Mở từ chỗ chỉ dành cho giỗ (Gia đình, ô giỗ Trang chủ: `?loai=gio`) hoặc sửa một mục thì
  không hiện hàng chọn loại.
- Nhắc như giỗ: trước 1 tuần lúc 9:00 ("Còn 1 tuần nữa là sinh nhật Má") và 7:00 sáng hôm đó ("Hôm nay sinh nhật Má", "Tròn 60
  tuổi"); bấm vào mở tab Lịch âm. Hộp hỏi bật nhắc cũng hiện khi mới có sự kiện (chưa có giỗ).
- **Xưng hô khi khấn** (Khoa 30/11/2026): thêm **Em**, **Tôi** (Con, Cháu, Em, Tôi) ở Thông tin gia chủ (mặc định) và ở từng ngày
  giỗ; câu hướng dẫn ở Thông tin gia chủ: "Khi khấn ông bà, tổ tiên, người đã khuất bạn xưng là". Bài điền theo xưng đã chọn
  ("Em kính lạy…", "Tín chủ tôi là…", "Chúng tôi lễ bạc…"); trước Phật luôn xưng "con", cả câu lạy chư Phật đầu bài giỗ (trước đây
  câu này theo xưng của ngày giỗ).
- **Thêm ảnh thờ, lấy từ Ngày giỗ** (Khoa 30/11/2026): người đã nhập ở Ngày giỗ mà chưa có ảnh thì hiện thành nút "Ông nội · giỗ
  12/3" trong hộp thêm ảnh; chọn là điền sẵn tên, tên húy, năm sinh, ngày giỗ, năm mất, lưu thì ảnh gắn vào đúng ngày giỗ đó
  (giữ nhắc nhở, xưng hô đã chọn), không tạo ngày giỗ trùng; chọn lại lần nữa là bỏ chọn (`gioChuaCoAnh` trong `src/lib/banTho.ts`).

Mã: `src/app/(tabs)/lich.tsx`, `src/components/lich/`, `src/lib/lichThang.ts` (ô lịch tháng, chấm giỗ / sự kiện, tiết đang là, ca
dao), `src/lib/ngayLe.ts`, `src/lib/suKien.ts`. Test: `test/lich-thang.test.ts`, `test/ngay-le.test.ts`, `test/su-kien.test.ts`,
`test/doi-ngay.test.ts`, thêm ở `test/nhac.test.ts`, `test/home.test.ts`; `packages/lunar/test/lunar.test.ts` (tiết khí 2026, can
chi ngày, giờ hoàng đạo).

## Bàn Thần Tài và bàn Ông Táo (Thờ phụng, tầng dưới)

Khoa chốt 29/11/2026. Thần Tài, Ông Táo là tín ngưỡng dân gian: nhà theo Phật hay không theo đạo đều thờ; Công giáo không thờ.

- **Chọn bàn:** tầng dưới có hàng nút **Gia tiên · Thần Tài · Ông Táo** ở mép trên (chọn qua lại như Thích Ca / Quan Âm; `ChonBanDuoi`
  trong `src/app/(tabs)/ban-tho.tsx`). Chỉ Phật giáo và Khác có; Công giáo chỉ có Gia tiên, không hiện hàng nút. Góc trái vẫn là nút
  ··· (quản lý ảnh thờ, chỉ ở bàn Gia tiên); chữ hàng nút thu lại nếu máy hẹp để không đè nút ···. Ngày giỗ có hàng nút thì nút
  "Tất cả ảnh / Chỉ ảnh giỗ" xuống cạnh dòng "Hôm nay giỗ …".
- **Mở bàn nào:** bàn chọn lần trước (lưu `banTho.banDuoi`); hôm nay là ngày giỗ thì tự mở Gia tiên, trừ khi hôm nay đã tự chọn bàn
  khác (`banDuoiHienTai` trong `src/lib/banTho.ts`, có test). Bấm thông báo nhắc cúng thì mở đúng bàn (`/ban-tho?ban=than-tai`,
  `/ban-tho?ban=ong-tao`).
- **Ảnh:** ảnh Khoa thiết kế (nền trong suốt) `assets/ban-tho/ban_than_tai.webp` (miếu, tượng Thần Tài và Ông Địa) và
  `ban_ong_tao.webp` (bài vị Định Phúc Táo Quân trên kệ), làm sạch alpha và cắt sát bằng `~/looks/ban_than_tao.py`; bàn Ông Táo đã cắt
  hai chân kệ (ảnh dừng ở mép dưới tấm kệ). Cả bàn là một ảnh, đặt giữa trên nền gian thờ, đáy sát hàng nút như dải bàn gia tiên,
  lớn hết mức còn chỗ (dưới hàng chọn bàn, không quá bề ngang: máy thường bàn Ông Táo rộng hết màn). Toạ độ bát hương và đèn:
  `BAN_RIENG_TOA_DO` trong `src/lib/banTho.ts`.
- **Thắp hương:** mỗi bàn một trạng thái hương riêng (thắp bàn này không tắt bàn kia, đổi bàn qua lại vẫn còn), cháy 3 phút như bàn
  gia tiên; nén hương cỡ theo bát như các bàn khác. Hai đèn kính có quầng ấm thở chậm như đèn bàn gia tiên (cùng màu, nhịp, độ lớn
  quầng; ảnh kín sau đèn nên quầng vẽ đè lên). Không có nến.
- **Khấn:** nút **Khấn Thần Tài** / **Khấn ông Táo**, bài tự điền ngày và gia chủ (bản tham khảo như các bài khác, chưa qua thầy duyệt):
  Thần Tài ghi theo ngày (mùng 2, 16, mùng 1, Rằm, vía Thần Tài mùng 10 tháng Giêng); Ông Táo ngày 23 tháng Chạp là bài tiễn ông
  Táo về trời. Phật giáo mở và kết bằng câu niệm Phật, Khác khấn thần linh. Hai bài cũng có trong mục Văn khấn (trừ Công giáo).
- **Nhắc** (mặc định tắt vì không phải ai cũng thờ): lần đầu mở bàn Thần Tài / Ông Táo thì hỏi một lần có muốn nhắc không
  (`HoiNhacBan`), bật / tắt ở mục Tôi (Công giáo không hiện). Thần Tài: 7:00 sáng mùng 2 và 16 âm lịch hàng tháng (cả tháng nhuận),
  19:00 tối hôm trước vía Thần Tài; Ông Táo: 19:00 tối hôm trước ngày 23 tháng Chạp. Mùng 1, Rằm đã có nhắc chung. Chọn Công giáo thì
  không nhắc hai bàn này dù đã bật (`lichNhac` trong `src/lib/nhac.ts`, có test).

## Hồ sơ, tôn giáo và thống kê trong database (`0002_ho_so_ton_giao.sql`)

App chưa nối Supabase (dữ liệu vẫn trên máy); migration này chuẩn bị sẵn cột và thống kê để khi nối là dùng được.

- Cột thêm vào `profiles` (tên trong app → cột):

  | App (`src/lib/store.tsx`) | Cột `profiles` | Ghi chú |
  |---|---|---|
  | `profile.ten` | `display_name` (đã có) | không bắt buộc, 1–30 ký tự |
  | `profile.gioiTinh` | `gioi_tinh` (`nam`, `nu`) | màn đầu, bắt buộc |
  | `profile.nhomTuoi` | `nhom_tuoi` (`duoi18`, `18-24`, `25-34`, `35-44`, `45-54`, `55-64`, `65+`) | màn đầu, bắt buộc |
  | `profile.xungHo` | `xung_ho` (`anh` … `ba`) | nhân vật; đổi nhân vật chỉ đổi cột này |
  | `profile.phapDanh` | `phap_danh` | Phật giáo, không bắt buộc, 1–30 ký tự |
  | `profile.tenThanh` | `ten_thanh` | Công giáo, không bắt buộc, 1–30 ký tự |
  | `tonGiao` | `ton_giao` (`phat`, `cong`, `khong` = Khác) | mặc định `khong` |
  | `daChonDao` | `da_chon_dao` | đã tự thiết lập tôn giáo chưa: chỉ để app biết hỏi lần đầu / xác nhận khi đổi, **không** phải nhóm thống kê |

  Chùa, nhà thờ đã kết nối vẫn ở bảng `follows` (có từ 0001). Cột `avatar` cũ của bản Chùa App không còn dùng.
- **Thống kê** (view `thong_ke_ho_so`): tổng theo giới tính và 7 nhóm tuổi, mỗi nhóm tách số người và tỷ lệ Phật giáo / Công
  giáo / Khác. Người chưa thiết lập tôn giáo (`da_chon_dao = false`) tính vào **Khác**. Chỉ đếm người đã qua màn đầu (có giới tính
  và nhóm tuổi). Mỗi người một hàng `profiles` nên không đếm trùng; view tính trực tiếp nên người dùng đổi lựa chọn là số liệu đổi
  theo, không cần chạy lại gì.

  | Cột | Nghĩa |
  |---|---|
  | `theo` | `tong` (toàn bộ), `gioi_tinh`, `nhom_tuoi`, `gioi_tinh_va_nhom_tuoi` (từng ô Nam / Nữ × nhóm tuổi) |
  | `so_nguoi`, `ty_le_tren_tong` | số người của nhóm, phần trăm trên toàn bộ |
  | `phat_giao`, `cong_giao`, `khac` | số người theo tôn giáo trong nhóm |
  | `ty_le_phat_giao`, `ty_le_cong_giao`, `ty_le_khac` | phần trăm trong nhóm (làm tròn 1 số lẻ) |

- Ai xem được: view chỉ cấp cho `service_role` (bảng điều khiển Supabase, máy chủ). Tài khoản quản trị
  (`app_metadata.role = 'admin'`) gọi `select * from thong_ke_ho_so_admin()`; người dùng thường và khách bị từ chối.
- Thử: `supabase/tests/ho_so_tests.py` (26 kiểm tra: mặc định, RLS tự sửa hồ sơ, ràng buộc, đếm và tỷ lệ, không đếm trùng, tự cập
  nhật khi đổi đạo, đổi nhân vật không đổi nhóm, quyền xem).

## Phật đường 3D (chuyển từ bản thử Phatduong3D)

- Nhân vật là khung hình quay từ video AI (nền trong suốt): thanh niên **Anh / Chị**, trung niên **Chú / Cô**, già **Ông / Bà**.
  Mỗi nhân vật đi lên, xuống, trái, phải, rẽ góc theo đường cong, đứng lên / ngồi xuống, lạy 3 lạy.
  Chiều cao theo chiều cao trung bình người Việt từng lứa tuổi (so với Chị: Cô 0.98, Bà 0.95, Chú 1.04, Ông 1.01, Anh 1.08).
- **Phân luồng** (chuyển từ bản thử Phatduong3D PhanLuong): lối giữa trên thảm rộng 90 chia 3 làn: làn giữa chỉ đi lên
  (từ cửa lên thảm lạy), hai làn bên chỉ đi xuống (lạy xong về chỗ, ra cửa), mỗi làn sát khối nệm bên đó. Thảm lạy 5 chỗ:
  2 chỗ trái cho khối trái, 2 chỗ phải cho khối phải, **chỗ giữa dành cho mình**; hết chỗ bên mình thì đứng chờ dưới thảm.
  Giữa hai dãy nệm: vào chỗ đi sát lưng dãy, rời chỗ đi giữa hai dãy. Không bao giờ len qua giữa hai người đang ngồi.
- Vào: từ dưới mép sảnh đi lên (hiện dần từ đầu xuống), làn giữa lên thảm, lạy 3 lạy, quay người, xuống làn bên, vào chỗ,
  xoay lưng ngồi. Rời chỗ: đứng dậy, **bái 3 bái tại chỗ** (clip bái riêng từng nhân vật, phát nhanh gấp rưỡi, ~7,5 giây),
  quay người, ra làn bên, đi qua mép dưới sảnh tới khi khuất hẳn cả đầu. **Không đổi chỗ**: đang ngồi mà chạm chỗ khác thì
  nhắc "Rời chỗ" trước. Đang ngồi chạm thảm lạy thì lên lạy rồi về đúng chỗ của mình.
- Bấm lúc avatar còn đang đi (chọn nệm xong đi vào, lạy rồi mới ngồi: chừng 33 giây; đang ngồi lên lạy rồi về; rời chỗ ra cửa)
  thì có câu báo thay vì im lặng: "Rời chỗ" -> "Bạn đang lên lạy Phật, về ngồi xong mới rời chỗ được." (đang ra cửa:
  "Bạn đang rời chỗ."); chọn nệm, chạm thảm lạy, Ngồi cạnh, đổi Sen -> "Bạn đang lên lạy Phật, chờ về ngồi xong nhé." (đang ra
  cửa: "Bạn đang ra cửa, chờ chút rồi chọn chỗ mới nhé."). Chưa ngồi mà bấm "Rời chỗ" -> "Bạn chưa ngồi chỗ nào."
- "Ra ngoài" và mũi tên quay lại: đi từ trang chùa vào thì về trang chùa; mở thẳng Phật đường (link mời, trang web tải lại,
  icon ngoài màn hình chính) thì về trang chủ.
- **Đỉnh hương và nút Thắp hương** (Khoa chốt 30/11/2026): đỉnh hương đồng hai quai rồng, ba chân sư tử (ảnh Khoa gửi, bỏ làn
  khói có sẵn để khói chỉ hiện khi thắp, `~/looks/dinh_huong.py` -> `assets/hall/dinh.webp`) đứng giữa lối, chân trên nửa trong
  thảm lạy, thân che chân bậc thềm, đầu rồng cao hơn bậc trên cùng (vị trí, độ to theo hình mẫu Khoa gửi; `DINH` trong
  `src/components/phat-duong/art.ts`). Chạm vào đỉnh là chạm xuống thảm lạy (đỉnh không nhận chạm). Người lạy trên thảm vẽ
  đè lên đỉnh (đứng trước đỉnh).
  - Nút **Thắp hương** đầu hàng nút chân trang (nền vàng): bấm là cháy ngay 3 nén (không đi lên), cháy 3 phút như bàn thờ
    (nén ngắn dần, đầu hương lóe, khói bay; vẽ bằng `Censer` của bàn thờ, nén mảnh hơn, hạt khói to hơn cho liền dải). Đang cháy
    thì nút ghi thời gian còn lại "Còn 2:41", bấm thì nhắc còn mấy phút; cháy hết thì "Thắp lại".
  - Hương của ai người nấy thấy: chỉ trên máy, không gửi cho người khác; người trong sảnh (giả lập) không thắp. Nhớ lúc thắp theo
    từng phòng trong lúc app còn mở (ra ngoài rồi vào lại trong 3 phút vẫn thấy hương đang cháy); đồng hồ đếm chạy riêng trong nút
    và nén hương, không vẽ lại cả sảnh mỗi giây.
  - Hai tab **Phật đường / Kinh** (và Thánh đường / Bài đọc): tab đang xem nằm trên cùng (`zIndex`). Trên web, chữ trong tab ẩn
    vẫn nhận chạm dù lớp ngoài `pointerEvents none`: máy nhỏ (iPhone SE) chữ "Trang trước" của tab Kinh nằm đúng chỗ nút chân
    trang của sảnh, bấm "Mời bạn" thành lật trang kinh.
- Nhân vật của mình mặc định theo giới tính + nhóm tuổi (đổi ở trang Tôn giáo), mặc áo gốc. Người ngồi xung quanh có thêm 3 màu áo tông lam / đà mỗi nhân vật.
- Người khác **đi trọn đường** theo cùng luật (tối đa 3 người đi cùng lúc; đông hơn thì người đến sau chờ tới lượt: người vào
  thì chỗ vẫn trống, người ra thì vẫn ngồi đó; giả lập tạm ngưng thêm người khi đã có 2 người chờ). Đi có nhường: giữ khoảng cách,
  chậm lại / đứng chờ người phía trước (kể cả avatar của mình); nhập làn thì chờ người đang đi qua; hai người (hay một vòng người)
  chờ nhau thì người tới trước đi trước. Người ở thấp hơn (gần mắt nhìn hơn) luôn vẽ đè lên người ở cao hơn.
- **Giữ chỗ**: chạm nệm trống thì vòng vàng hiện, gửi "giữ chỗ" lên máy chủ (chưa nối máy chủ: giả lập 0,4 giây), được rồi
  avatar mới bắt đầu đi từ cửa; chọn trùng (người khác tới trước) thì báo "Chỗ này vừa có người khác chọn trước. Bạn chọn chỗ
  khác nhé", avatar đứng yên. Nệm đã có người giữ mà người đó chưa về tới (đang lên lạy, đang chờ tới lượt vào, hay mình đang
  ngồi mà lên lạy) thì có **cuốn kinh** bìa đỏ trên nệm; sắp bước lên nệm thì cầm kinh lên rồi ngồi. Chạm nệm đó thì báo
  "Chỗ của ..., đang lên lạy Phật rồi về ngồi". Người rời chỗ bái xong, bước khỏi nệm vài bước (30 điểm) là nệm trống lại ngay.
- Khung theo 3 màu áo phụ nằm ở `assets/crowd` (đi lên, đi xuống, đi ngang, lạy, bái, quay, ngồi; 4.353 khung, thu nhỏ còn 0,55,
  ~31 MB). Đi sang trái thì lật ngang lúc vẽ. Mỗi người đang đi chỉ nạp nhóm khung sắp dùng, dùng xong thì gỡ.
  Làm lại: `~/looks/crowd_full.py` rồi `~/looks/pl_crowd_ts.py` (máy làm việc của Claude).
  Mã: `src/components/phat-duong/CrowdWalker.tsx`, `src/lib/phat-duong/lanes.ts` (đường đi theo làn),
  `src/lib/phat-duong/traffic.ts` (đi có nhường), `crowdDiff` / `seatFree` / `seatNear` trong `src/lib/presence.ts`.
- Giao diện sảnh (đã chốt): sàn gỗ sồi sáng, thảm đỏ rượu vang #781F25 hai chỉ viền vàng champagne, nệm lạy thêu sen, bồ đoàn vàng nghệ dịu.
  Có chiều sâu: thảm lạy nằm trên sàn (góc bo dẹt, bề dày mỏng có dây viền vàng, mép trong phía bàn thờ ngắn hơn mép ngoài 10%,
  sen thêu nằm dẹt theo mặt thảm); thảm lối giữa hẹp ở đầu giáp thảm lạy (82), rộng hơn 10% ở cửa (90,2), người vẫn đi làn thẳng.
  Ảnh vẽ bằng `~/looks/mat3d.py`, `~/looks/carpet3d.py`.
  Chỗ của mình có vòng vàng; chạm người khác hiện vòng kem + khung tên (Báo cáo · Chặn).
- Sơ đồ chung cho mọi máy: **4 hàng x 8 chỗ** (32 chỗ mỗi Sen), lối giữa 3 làn, thảm lạy 5 chỗ phía trên, cửa ở mép dưới.
- Vừa mọi cỡ màn (iOS, Android): mỗi lần mở, app đo vùng dưới khung phát rồi co giãn đều cả sảnh cho vừa (không méo, không cuộn);
  chênh lệch tỉ lệ dồn vào khoảng cách ghế (giãn tối đa 15%) và giữa các hàng (thêm tối đa 12), dư nữa là sàn. Không tốn thêm dữ liệu.
- Dòng "Tối nay: Kinh..." gộp vào hàng nút Sen (2 dòng, cao bằng nút) để sảnh rộng chỗ hơn.
- Ảnh trang trí (bậc thềm phát sáng, đèn lồng, chậu sen; Khoa thiết kế) nối khung phát với sảnh thành một khối:
  nằm trên nền, dưới chữ, nút và người; chân bậc thềm ngay trên nệm lạy; hàng nút Sen nằm trên phần tường tối, trên đèn lồng.
  Mép trên mờ vào nền tối, mép dưới mờ dần (gradient trong suốt) vào sàn gỗ, đã làm sẵn trong `assets/hall/decor.webp`.
- Máy màn thấp (như iPhone SE): khung phát tự thu nhỏ (vẫn 16:9, nằm giữa, không dưới 70% bề ngang) để sảnh đủ lớn; máy thường giữ nguyên.
  Cỡ khung phát tính từ chiều cao sân khấu lúc khung phát đủ cỡ (đã sửa lỗi dấu cộng làm khung co qua co lại liên tục).
- Chuyển qua lại tab Kinh / Phật đường: tab đang ẩn vẫn giữ nguyên (chỉ trong suốt), không ẩn bằng `display: 'none'`
  (kiến trúc mới của React Native gỡ hẳn khung bị ẩn, quay lại phải nạp lại mọi ảnh). Vài trăm khung hình của người đi
  được gắn sau khi sảnh hiện chừng 1 giây để sàn, thảm, nệm lạy, trang trí hiện trước.
- Mã: `src/app/phong-tung.tsx` (màn + người đi + điều phối), `src/components/phat-duong/` (vẽ người, ảnh sảnh),
  `src/lib/phat-duong/` (`anims.ts` tạo tự động, `plan.ts` lập đường cong / tốc độ, `layout.ts` bố cục + lớp vẽ, `lanes.ts`, `traffic.ts`).
  Ảnh: `assets/anim` (2.218 khung WebP, ~32 MB, có clip bái), `assets/crowd` (~31 MB), `assets/hall`.
  Test: `test/phat-duong.test.ts`, `test/phan-luong.test.ts`.
- Chỉnh nhanh:

  | Ở đâu | Hằng số | Nghĩa |
  |---|---|---|
  | `src/app/phong-tung.tsx` | `FULL_MAX = 3` | số người đi cùng lúc (người khác chờ tới lượt) |
  | | `PENDING_MAX = 2` | giả lập ngưng thêm người ra vào khi đã có bấy nhiêu người chờ |
  | | `BOWS = 3` | số lạy trên thảm, số bái tại chỗ |
  | | `BAI_SPEED = 1.5` | bái tại chỗ nhanh hơn clip gốc mấy lần |
  | | `CLAIM_MS = 400` | giả lập thời gian máy chủ trả lời "giữ chỗ" (bỏ khi nối máy chủ) |
  | `src/lib/phat-duong/layout.ts` | `FREE_DIST = 30`, `PICK_DIST = 24` | rời chỗ cách bấy nhiêu thì nệm trống; vào chỗ cách bấy nhiêu thì cầm kinh lên |
  | | `AISLE = 90`, `LANE_DX = 30`, `SPOT_DX = 46` | lối giữa, khoảng cách làn, khoảng cách chỗ lạy |
  | `src/lib/phat-duong/traffic.ts` | `RA = 30`, `RB_SIDE = 24`, `RB_DEPTH = 12` | vùng giữ khoảng cách với người phía trước |

## Icon app

- Cây đa (Khoa vẽ): ảnh gốc `design/icon-cay-da.png`. Các cỡ xuất bằng `~/looks/icon_khoa.py` (máy làm việc của Claude):
  app `assets/icon.png` (nền kem tràn khung, iPhone tự bo góc), icon thích ứng Android (`android-icon-background/foreground/
  monochrome.png`, cây và mặt trời thu vào vùng an toàn; icon một màu chỉ có cây), `favicon.png`; web `public/apple-touch-icon.png`,
  `public/icons/` (192, 512, maskable, badge thông báo). Màu nền icon Android trong `app.json`: `#FCF5E6`.

## Bản web (cho bạn bè xem thử, không cần cài)

- Bản web dựng sẵn để tự host nằm ở `web-host/` (trỏ máy chủ vào `web-host/web`; cách host, cập nhật, máy chủ nhắc, cấu hình
  nginx / Apache xem `web-host/README.md`).
- Chạy y như app, cùng mã. Chỗ nào điện thoại làm được mà trình duyệt không thì có bản web riêng theo quy ước `.web.ts(x)` của
  React Native (chỉ dùng khi dựng bản web; iOS / Android vẫn dùng file cũ, không đổi gì):
  - `src/components/Pressable.web.tsx` (Phật đường, tab Kinh, hộp thoại): nút chạy ngay lúc nhấc ngón tay. react-native-web chỉ
    chạy nút khi trình duyệt gửi "click"; Safari iPhone giữ "click" lại (coi lần chạm đầu là rê chuột) nếu ngay lúc chạm có hình
    mới hiện ra, mà Phật đường đổi khung người đi 40-80 lần mỗi giây, nên phải chạm 2 lần. Chạy lúc nhấc tay rồi báo trình duyệt
    khỏi gửi "click" theo sau (không chạy 2 lần, không bấm nhầm thứ vừa mở ra); kéo ngón tay quá 10 điểm thì không tính.
    Màn có hoạt ảnh chạy liên tục làm sau này (vd. Thánh đường) cũng nên dùng `Pressable` từ `@/components/Pressable`.
  - `src/components/AlertHost.web.tsx`: react-native-web để `Alert.alert` trống, nên trên web 13 hộp thoại của app không hiện
    (xoá giỗ, gỡ ảnh thờ, xoá bài văn khấn, xoá tài khoản, báo cáo / chặn...). Bản web hiện hộp thoại như iPhone: 2 nút nằm
    ngang, Hủy bên trái; 1 hoặc từ 3 nút xếp dọc, Hủy dưới cùng; nút xoá chữ đỏ; hộp gọi sau hiện tiếp. Mọi chỗ vẫn gọi
    `Alert.alert` như cũ (`<AlertHost />` gắn ở `src/app/_layout.tsx`, điện thoại không vẽ gì).
  - `src/lib/notify.web.ts` + `public/sw.js` + máy chủ nhắc `web-host/nhac`: nhắc giỗ (trước 1 tuần 9:00, sáng hôm giỗ 7:00),
    mùng 1 / rằm / ngày vía (19:00 tối hôm trước), tụng kinh tối (trước 15 phút), cúng Thần Tài, ông Táo (nếu bật) y như app; lịch tính chung trong
    `src/lib/nhac.ts`. Trình duyệt không hẹn giờ được khi đã đóng trang, nên lịch nhắc gửi lên máy chủ nhắc, tới giờ máy chủ gửi
    thông báo về máy (web push). iPhone cần iOS 16.4 trở lên và phải mở từ icon ngoài màn hình chính; máy chưa nhận được thì
    bước đầu và trang Tôi có câu dặn cách bật. Xoá tài khoản thì máy chủ xoá lịch của máy đó (app trên điện thoại cũng bỏ hết
    nhắc đã hẹn, trước đây vẫn nhắc giỗ của dữ liệu đã xoá).
  - `src/components/StatusBar.web.tsx`: màu thanh trạng thái theo màn đang hiện (thẻ `theme-color`): màn tối (Phật đường, tab
    Thờ phụng, văn khấn nền tối) nền tối, còn lại nền kem.
  - `src/components/YouTubeFrame.web.tsx`: khung phát trực tiếp dùng iframe (WebView không chạy trên web).
  - Khói hương (`Censer`) và tia sáng quay (`Rays`): vòng lặp chỉ gồm một `Animated.timing` tắt `useNativeDriver` trên web.
    react-native-web không có bộ chạy native nhưng `Animated.loop` vẫn hỏi theo cấu hình nên giao cho "vòng lặp native", bản JS
    chạy đúng một vòng rồi dừng: khói đứng hình sau 5 đến 12 giây (Khoa báo 30/11/2026). Vòng lặp `Animated.sequence` không bị.
  - `src/lib/anh.web.ts`: ảnh thờ thu nhỏ (cạnh dài 800) rồi cất trong bộ nhớ trình duyệt (chừng 5 MB mỗi trang, vài chục
    ảnh; đầy thì báo "Chưa lưu được ảnh"). Bản điện thoại `anh.ts` chép ảnh vào thư mục của app như cũ.
  - `src/lib/anhDaiDien.web.ts`: ảnh đại diện ở bước đầu thu nhỏ còn 320 (để nguyên ảnh gốc vài MB thì bộ nhớ trình duyệt
    đầy, app không lưu được gì). Bản điện thoại `anhDaiDien.ts` giữ nguyên đường dẫn như cũ.
- Thêm vào màn hình chính thì mở như app: `public/index.html` (trang mẫu: mở toàn màn hình cả trên iPhone đời cũ, màu thanh
  trạng thái, `viewport-fit=cover` để app tự chừa chỗ tai thỏ / thanh home như trên điện thoại), `public/manifest.json` (tên,
  mở toàn màn hình, màu nền), icon trong `public/`.
- Nút **Cài như app** (`src/components/CaiApp.web.tsx`, bản điện thoại `CaiApp.tsx` không hiện gì): thẻ ở bước đầu (iPhone nên
  thêm trước rồi mới bắt đầu vì app ngoài màn hình chính giữ dữ liệu riêng với Safari), thanh nổi cuối trang chủ (✕ ẩn 3 ngày),
  dòng trong mục Tôi. Android (Chrome, Edge, Samsung Internet): bấm là bật hộp cài của trình duyệt (`public/index.html` giữ sẵn
  sự kiện `beforeinstallprompt` vì nó tới trước khi app chạy). iPhone: hướng dẫn có hình nút Chia sẻ / Thêm vào MH chính. Mở trong
  Zalo, Messenger, Facebook... (các app này không cho thêm vào màn hình chính): hướng dẫn mở bằng Safari / Chrome, Android có nút
  mở thẳng Chrome, kèm nút chép link. Đã mở từ màn hình chính hoặc trên máy tính thì không hiện. Xét máy và trình duyệt ở
  `src/lib/caiAppXet.ts` (hàm thuần, có bài thử `test/cai-app.test.ts`).
- Link mời ở bản web là địa chỉ trang web đang mở (người nhận bấm là vào thẳng Phật đường); máy không có khung chia sẻ thì
  chép link và báo "Đã chép link mời".
- Mở thẳng một màn thì trang chủ vẫn nằm dưới (`unstable_settings.anchor = '(tabs)'` trong `src/app/_layout.tsx`): nút quay
  lại và "Ra ngoài" về được trang chủ. App trên điện thoại cũng vậy khi mở bằng link mời.
- **Bàn phím không che ô đang gõ** (Khoa 30/11/2026), mọi màn có ô gõ: thêm / sửa ngày giỗ, sự kiện, Thông tin gia chủ, soạn văn
  khấn, thêm ảnh thờ, thêm chùa, bước đầu, đổi nhân vật, Đổi ngày, tìm chùa. Cùng một cách cho iOS, Android, web: màn (`Screen` trong
  `src/components/ui.tsx`) và hộp thêm ảnh thờ đo xem bàn phím che mất bao nhiêu ở đáy rồi chừa đúng chừng đó, nên ô cuối form và
  nút Lưu nằm ngay trên bàn phím (`useBanPhimChe`; phép tính chung `src/lib/banPhim.ts`, có bài thử `test/ban-phim.test.ts`).
  - iOS / Android (`src/components/banPhim.ts`): như KeyboardAvoidingView (đo khung trong cửa sổ, so mép trên bàn phím; iOS chạy
    cùng nhịp bàn phím) nhưng chỉ trả con số: KeyboardAvoidingView kiểu `padding` đè mất lề dưới sẵn có của màn (chỗ thanh home)
    nên trước đây trên iOS mọi màn mất lề dưới. App Expo vẽ tràn viền trên Android nên cửa sổ không tự co khi bàn phím mở
    (docs.expo.dev/guides/keyboard-handling): trước đây Android không né gì. Màn có ScrollView tự né trên iOS
    (`automaticallyAdjustKeyboardInsets`) dùng `avoidKeyboard="scroll"`: iOS để ScrollView lo, Android và web chừa lề.
  - Web (`src/components/banPhim.web.ts`): trình duyệt di động không co trang khi bàn phím mở, chỉ làm nhỏ vùng nhìn thấy
    (`visualViewport`); Safari chưa hỗ trợ `interactive-widget=resizes-content`. Đang gõ thì chừa lề dưới theo vùng thấy (cả khi
    Safari đã tự đẩy trang lên), bàn phím mở xong mà ô còn bị che thì cuộn khung cuộn gần nhất cho ô lên, chừa 24 điểm; rời ô là
    thôi (không tin cỡ vùng thấy Safari báo sau khi bàn phím đóng).
  - Web không cất bàn phím khi cuộn (`KEO_CAT_BAN_PHIM`): react-native-web coi mọi lần cuộn là kéo (`keyboardDismissMode
    on-drag`), cả lúc trình duyệt tự cuộn tới ô vừa chạm, nên ô bị bỏ chọn ngay, gõ được một chữ là mất. iOS / Android vẫn kéo là
    cất bàn phím.
- Sửa nhỏ cho web mà điện thoại không đổi: nút ảnh ở bước đầu `flex: 0` -> `flexShrink: 0` (trên web `flex: 0` làm nút co
  lại, chữ xuống từng dòng); ba ô ngày / tháng / năm mất trong màn thêm ảnh thờ thêm `minWidth: 0` (ô nhập trên web có bề
  ngang tối thiểu nên bị tràn).
- Bản web còn khác app: mở trang cần có mạng (app mở được khi không có mạng). Dữ liệu nằm trong trình duyệt của từng người.
- `apps/mobile` khai báo gói chạy web đúng bản Expo SDK 58: `react-dom` 19.3.0 (bằng `react`) và `react-native-web` ~0.21.4.
  Trước 30/11/2026 thiếu `react-dom`, npm tự kéo react-dom 19.3.1 về trong khi app dùng react 19.3.0: dựng web từ mã nguồn
  (`npm ci` rồi `npx expo export -p web`) ra trang chết ngay lúc mở, lỗi React #527. Đã thử dựng lại từ đầu bằng lockfile mới:
  chỉ còn 19.3.0, trang mở được. Bản web trong `web-host/web` dựng ở máy làm việc của Claude (`~/looks/web_host.sh`, cần đặt
  `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_KEY`: chép `src`, `assets`, `public`, thêm bản cỡ gốc cho ảnh sảnh chỉ có
  @2x / @3x) rồi chép vào `web-host/web`. Tự dựng từ mã nguồn thì cũng phải thêm bản cỡ gốc đó (chép `<tên>@2x.<đuôi>` thành
  `<tên>.<đuôi>` trong `assets/hall` và `assets/thanh-duong`), không thì trên web sảnh Phật đường / Thánh đường thiếu ảnh (lỗi 404).

## Giới hạn đã biết (cần đọc)

**App Expo (bản dữ liệu giả)**

- Lịch Công giáo: lễ Các Thánh Tử Đạo Việt Nam ghi ngày 24/11 (ngày lễ trọng), nhiều giáo xứ mừng bên ngoài vào Chúa nhật trước đó;
  lễ trùng nhau hiếm gặp (vd. mồng Hai Tết trùng Lễ Tro năm 2026) thì app ghi cả hai. Giờ hoàng đạo là lịch truyền thống, để tham khảo.
- Cần thử kỹ trên máy thật: bố cục các màn, thông báo cục bộ, nhúng YouTube, giữ màn hình sáng.
- Phật đường 3D: bộ khung hình ~32 MB nằm sẵn trong app, thêm ~31 MB khung người xung quanh theo màu áo (đi, lạy, bái, ngồi).
- Avatar của mình không nhường ai (người khác nhường mình): đi sau một người đi chậm trên cùng làn thì có lúc đi xuyên qua.
- Thánh đường online: nhân vật và động tác nhà thờ còn tạm (xem mục Phật đường online và Thánh đường online); người ra vào
  giả lập; chưa có nút mời bạn, chưa có Bài đọc thật. Vào chỗ / rời chỗ khá lâu (Bà chừng 20–25 giây: đi chậm, chấm nước thánh,
  cúi mình, quỳ cầu nguyện), chỉnh ở đầu `src/app/thanh-duong.tsx` nếu cần.
- Thông báo "sắp tụng / đang tụng" và nhắc tụng kinh tính theo giờ trên máy, chưa theo múi giờ của chùa (như nhắc tụng kinh).
- Hội trường: người ra vào là **giả lập** (`lib/presence.ts`), "Minh Tâm" là người quen mẫu. Bản thật dùng
  Supabase Realtime Presence; quy tắc khi hai người chọn cùng chỗ: ai tới máy chủ trước được chỗ. "Giữ chỗ" đang giả lập
  trên máy (`claimSeat`). Muốn "chọn xong mới đi" chắc chắn thì máy chủ phải trả lời dứt khoát được / không được, nên khi
  nối Supabase sẽ cần một bảng giữ chỗ nhỏ (mỗi nệm một dòng), khác với quyết định "không có bảng ghế": sẽ hỏi lại Khoa lúc
  làm phần mạng. Khi người thật đông, người chờ tới lượt đi có thể chờ lâu (không ngưng người thật được): lúc đó tăng `FULL_MAX`.
- Chùa mẫu không có link phát trực tiếp, nên khung video chỉ là chỗ giữ chỗ. `livestreamUrl` nhận link
  `watch?v=`, `youtu.be/`, `embed/`; link dạng `@kênh/live` **chưa nhúng được** (cần ID video, sẽ lấy qua máy chủ).
- Nhắc nhở chạy bằng thông báo cục bộ (`lib/notify.ts`), đặt lại mỗi khi cài đặt đổi. Giờ tụng tính theo
  múi giờ máy, chưa theo múi giờ của chùa. App dùng "nhắc trước 15 phút"; bản mẫu giao diện ghi 10 phút.
- Tính năng ảnh người dùng nằm sau công tắc `lib/flags.ts` (`PHOTO_UPLOAD`). **Chưa có** quét ảnh, nút báo cáo
  ảnh, trang gỡ ảnh. Chưa nên bật ở bản phát hành. Ảnh hiện chỉ lưu đường dẫn trên máy.
- Nút Báo cáo và Chặn chỉ hiện thông báo, chưa ghi vào bảng `reports`. Xóa tài khoản xoá dữ liệu trên máy, và cả trên máy chủ
  khi đã tạo hồ sơ.
- Lịch (tab) chưa có lưới tháng, chỉ có danh sách ngày lễ sắp tới và ngày giỗ. Hồ sơ "Đổi" mở lại màn đầu để sửa.
- Ngày giỗ: lưu ngày/tháng âm, tháng nhuận tính vào tháng thường, ngày 30 gặp tháng 29 ngày thì lùi về 29
  (chỉ khi tính, số lưu không đổi). Có test.

**Phần còn lại**

- **Độ chính xác lịch âm**: đối chiếu 1.225 lần trăng mới 2000-2098 bằng thư viện thiên văn, chỉ 2 lần
  lệch (2072, 2077), đều cách nửa đêm chưa tới 2 phút. 2025-2060 không lệch. Với các ngày rằm/mùng 1
  quan trọng, vẫn nên đối chiếu thêm lịch chính thức khi phát hành.
- Danh sách ngày vía trong `observances.ts` là mặc định tham khảo; mỗi chùa có thể khác.
  Cần một vị trong ban hộ tự xác nhận. (Vía Địa Tạng 30/7 chưa đưa vào vì tháng thiếu không có ngày 30.)
- `nearby_temples()` và cột `geography` đã tạo được trên Supabase thật (PostGIS 3.3.7 trong schema `extensions`), **chưa chạy
  với dữ liệu chùa thật** (môi trường kiểm tra cục bộ không có PostGIS).
- **Seed là dữ liệu giả.** Không dùng địa chỉ/giờ giấc của chùa thật khi chưa được chùa đồng ý.
- **Nội dung kinh là chỗ giữ chỗ.** Bản dịch/phiên âm thường có bản quyền; cần bản được phép dùng.
- Chỗ ngồi hội trường: app đã có luồng giữ chỗ (chọn trùng thì báo chọn lại), còn thiếu phía máy chủ (bảng giữ chỗ, tự nhả khi rời nệm / rớt mạng).
- Gửi push (FCM/Expo) và tạo `live_sessions` theo lịch cần một job phía server, chưa viết.
- Cần nhớ cho App Store: nút báo cáo (có bảng `reports`) và xóa tài khoản (xóa `auth.users` đã cascade).

## Bước tiếp theo đề xuất

1. Chạy app trên điện thoại thật, sửa bố cục theo bản mẫu. Kiểm tra nhúng YouTube có phát được khi tắt màn hình không.
2. Tạo dự án Supabase theo `supabase/HUONG_DAN_SUA_ANH.md` (tạo hồ sơ + Làm rõ ảnh đã sẵn), chọn mô hình AI thật. Sau đó nối
   phần còn lại: `follows`, `attendances`, Realtime Presence cho hội trường.
3. Web dashboard mỏng cho chùa (đăng thông báo, chọn kinh tối nay, dán link live) và job gửi push.
4. Quét ảnh + báo cáo thật trước khi bật `PHOTO_UPLOAD`.
4. Web dashboard mỏng cho chùa (đăng thông báo, chọn kinh hôm nay, dán link live).
