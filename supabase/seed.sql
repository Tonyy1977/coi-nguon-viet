-- =====================================================================
-- DỮ LIỆU MẪU CHO DEMO. Toàn bộ là GIẢ (tên, địa chỉ, giờ giấc), không phải
-- chùa thật. Thay bằng chùa thật sau khi đã được chùa đồng ý.
-- Tọa độ nằm quanh khu Little Saigon (Westminster, CA) chỉ để demo bản đồ.
-- Nội dung kinh là CHỖ GIỮ CHỖ; cần thay bằng bản được cấp phép sử dụng.
-- =====================================================================

insert into public.temples
  (id, slug, name, name_en, tradition, description, address, city, region, country,
   location, languages, timezone, status)
values
  ('00000000-0000-0000-0000-0000000000a1', 'chua-demo-an-lac', 'Chùa Demo An Lạc', 'An Lac Demo Temple',
   'tinh_do', 'Chùa mẫu dùng để thử giao diện (dữ liệu giả).', '123 Đường Mẫu', 'Westminster', 'CA', 'US',
   st_setsrid(st_makepoint(-117.9939, 33.7511), 4326)::geography, array['vi', 'en'], 'America/Los_Angeles', 'verified'),
  ('00000000-0000-0000-0000-0000000000a2', 'chua-demo-bo-de', 'Chùa Demo Bồ Đề', 'Bo De Demo Temple',
   'thien', 'Chùa mẫu thứ hai (dữ liệu giả).', '456 Đường Mẫu', 'Garden Grove', 'CA', 'US',
   st_setsrid(st_makepoint(-117.9414, 33.7739), 4326)::geography, array['vi'], 'America/Los_Angeles', 'unclaimed'),
  ('00000000-0000-0000-0000-0000000000a3', 'chua-demo-tu-quang', 'Chùa Demo Từ Quang', 'Tu Quang Demo Temple',
   'bac_tong', 'Chùa mẫu thứ ba (dữ liệu giả).', '789 Đường Mẫu', 'Santa Ana', 'CA', 'US',
   st_setsrid(st_makepoint(-117.8678, 33.7455), 4326)::geography, array['vi', 'en'], 'America/Los_Angeles', 'unclaimed');

-- Thư viện kinh chung (chỗ giữ chỗ).
insert into public.liturgies (id, slug, temple_id, title, language, description, source_note, is_published)
values
  ('00000000-0000-0000-0000-0000000000b1', 'kinh-mau-1', null, 'Kinh mẫu 1 (chỗ giữ chỗ)', 'vi',
   'Bản mẫu để thử trình đọc.', 'Thay bằng bản kinh được cấp phép sử dụng.', true),
  ('00000000-0000-0000-0000-0000000000b2', 'kinh-mau-2', null, 'Kinh mẫu 2 (chỗ giữ chỗ)', 'vi',
   'Bản mẫu thứ hai.', 'Thay bằng bản kinh được cấp phép sử dụng.', true);

insert into public.liturgy_sections (liturgy_id, position, heading, body)
values
  ('00000000-0000-0000-0000-0000000000b1', 0, 'Phần 1', '[Nội dung kinh mẫu: thay bằng bản được cấp phép. Đoạn này chỉ để thử cỡ chữ và cuộn.]'),
  ('00000000-0000-0000-0000-0000000000b1', 1, 'Phần 2', '[Nội dung kinh mẫu, phần hai.]'),
  ('00000000-0000-0000-0000-0000000000b1', 2, 'Phần 3', '[Nội dung kinh mẫu, phần ba.]'),
  ('00000000-0000-0000-0000-0000000000b2', 0, 'Phần 1', '[Nội dung kinh mẫu thứ hai, phần một.]'),
  ('00000000-0000-0000-0000-0000000000b2', 1, 'Phần 2', '[Nội dung kinh mẫu thứ hai, phần hai.]');

-- Lịch mẫu cho chùa demo 1 (giờ theo múi giờ của chùa).
insert into public.schedules
  (temple_id, kind, title, recurrence, weekdays, lunar_days, lunar_month, start_time, duration_minutes, liturgy_id)
values
  ('00000000-0000-0000-0000-0000000000a1', 'chanting_online', 'Tụng kinh tối', 'daily',
   null, null, null, '20:00', 60, '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000a1', 'service', 'Lễ rằm và mùng 1', 'lunar_day',
   null, array[1, 15]::smallint[], null, '10:00', 120, null),
  ('00000000-0000-0000-0000-0000000000a1', 'service', 'Khóa lễ Chủ nhật', 'weekly',
   array[0]::smallint[], null, null, '09:00', 90, null),
  ('00000000-0000-0000-0000-0000000000a1', 'service', 'Lễ Vu Lan', 'lunar_annual',
   null, array[15]::smallint[], 7, '10:00', 180, null);

-- Thông báo mẫu.
insert into public.posts (temple_id, kind, title, body)
values
  ('00000000-0000-0000-0000-0000000000a1', 'announcement', 'Thông báo mẫu',
   'Đây là thông báo mẫu để thử bảng tin (dữ liệu giả).');
