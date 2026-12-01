-- =====================================================================
-- Chua App: schema khởi tạo (Supabase / Postgres)
-- Chạy trong Supabase SQL editor hoặc qua `supabase db push`.
-- Ghi chú thiết kế:
--   * Người dùng thường dùng đăng nhập ẩn danh (auth.users có hàng, hồ sơ nhẹ).
--   * Chùa như "store": có thành viên quản lý (temple_members), chỉ chùa đã
--     xác minh (status = 'verified') mới đăng bài được.
--   * Lịch tụng/lễ lưu dạng QUY TẮC (schedules), tính ngày cụ thể ở client/server
--     bằng module lịch âm (@chua/lunar). Giờ lưu theo múi giờ của chùa.
--   * Hội trường ảo dùng Supabase Realtime Presence (không có bảng ghế).
-- =====================================================================

-- PostGIS nằm trong schema extensions như Supabase khuyên (để ở public thì bảng spatial_ref_sys lộ qua API, không có RLS).
create extension if not exists postgis with schema extensions;

-- ---------- Kiểu liệt kê ----------
create type public.temple_tradition as enum (
  'bac_tong', 'nam_tong', 'thien', 'tinh_do', 'khat_si', 'hoa_nghiem', 'other'
);
create type public.member_role as enum ('owner', 'editor');
create type public.verification_status as enum ('unclaimed', 'pending', 'verified', 'rejected');
create type public.claim_status as enum ('pending', 'approved', 'rejected');
create type public.post_kind as enum ('announcement', 'event', 'urgent', 'memorial');
create type public.avatar_type as enum ('man_young', 'man_old', 'woman_young', 'woman_old');
create type public.schedule_kind as enum ('chanting_online', 'service', 'open_hours', 'other');
create type public.recurrence as enum ('daily', 'weekly', 'lunar_day', 'lunar_annual');
create type public.rsvp_status as enum ('interested', 'going');
create type public.session_status as enum ('scheduled', 'live', 'ended');
create type public.report_target as enum ('post', 'profile', 'temple');
create type public.report_status as enum ('open', 'reviewed', 'dismissed');

-- ---------- Hàm dùng chung ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Quản trị viên ứng dụng: gán app_metadata.role = 'admin' cho tài khoản của bạn.
create or replace function public.is_app_admin()
returns boolean
language sql
stable
set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

-- ---------- Hồ sơ người dùng ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (display_name is null or char_length(btrim(display_name)) between 1 and 30),
  avatar public.avatar_type,
  avatar_color text check (avatar_color is null or avatar_color in
    ('lam', 'nau', 'xam', 'trang', 'xanh_reu', 'den', 'hong_nhat')),
  language text not null default 'vi' check (language in ('vi', 'en')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Tự tạo hồ sơ khi có tài khoản mới (kể cả ẩn danh).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index push_tokens_user_idx on public.push_tokens (user_id);
create trigger push_tokens_updated_at before update on public.push_tokens
  for each row execute function public.set_updated_at();

-- ---------- Chùa ----------
create table public.temples (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  name_en text,
  tradition public.temple_tradition not null default 'other',
  description text,
  address text,
  city text,
  region text,
  country text not null default 'US',
  location geography (point, 4326),
  phone text,
  email text,
  website text,
  facebook_url text,
  -- Link live cố định (ví dụ youtube.com/@kenh/live) để chùa dán một lần.
  live_url text,
  -- Video giới thiệu (YouTube, do quản trị app thêm tay).
  intro_video_url text,
  cover_image_url text,
  languages text[] not null default array['vi'],
  -- Múi giờ IANA của chùa: mọi giờ lễ trong schedules hiểu theo múi giờ này.
  timezone text not null default 'America/Los_Angeles',
  status public.verification_status not null default 'unclaimed',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index temples_location_idx on public.temples using gist (location);
create index temples_place_idx on public.temples (country, region, city);
create trigger temples_updated_at before update on public.temples
  for each row execute function public.set_updated_at();

-- Chỉ quản trị app (hoặc ngữ cảnh không có người dùng: SQL editor, service role)
-- mới được đổi trạng thái xác minh.
create or replace function public.protect_temple_status()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is not null
     and not public.is_app_admin()
     and new.status is distinct from old.status then
    raise exception 'only app admins can change temple verification status';
  end if;
  return new;
end;
$$;
create trigger temples_protect_status before update on public.temples
  for each row execute function public.protect_temple_status();

create table public.temple_members (
  temple_id uuid not null references public.temples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'editor',
  created_at timestamptz not null default now(),
  primary key (temple_id, user_id)
);
create index temple_members_user_idx on public.temple_members (user_id);

create or replace function public.is_temple_member(
  p_temple_id uuid,
  p_roles public.member_role[] default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.temple_members m
    where m.temple_id = p_temple_id
      and m.user_id = auth.uid()
      and (p_roles is null or m.role = any (p_roles))
  )
$$;

-- Yêu cầu nhận quyền quản lý một chùa (bạn duyệt tay rồi thêm vào temple_members).
create table public.temple_claims (
  id uuid primary key default gen_random_uuid(),
  temple_id uuid not null references public.temples (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  contact_name text not null,
  contact_phone text,
  note text,
  status public.claim_status not null default 'pending',
  created_at timestamptz not null default now()
);
create index temple_claims_temple_idx on public.temple_claims (temple_id);

-- ---------- Kinh ----------
-- temple_id null = thư viện chung do quản trị app quản lý.
create table public.liturgies (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  temple_id uuid references public.temples (id) on delete cascade,
  title text not null,
  language text not null default 'vi',
  description text,
  -- Nguồn bản dịch/phiên âm và tình trạng giấy phép sử dụng.
  source_note text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index liturgies_temple_idx on public.liturgies (temple_id);
create trigger liturgies_updated_at before update on public.liturgies
  for each row execute function public.set_updated_at();

create table public.liturgy_sections (
  id uuid primary key default gen_random_uuid(),
  liturgy_id uuid not null references public.liturgies (id) on delete cascade,
  position integer not null check (position >= 0),
  heading text,
  body text not null,
  unique (liturgy_id, position)
);

-- ---------- Lịch ----------
-- Quy tắc lặp. Giờ (start_time) hiểu theo temples.timezone.
create table public.schedules (
  id uuid primary key default gen_random_uuid(),
  temple_id uuid not null references public.temples (id) on delete cascade,
  kind public.schedule_kind not null default 'service',
  title text not null,
  description text,
  recurrence public.recurrence not null,
  -- 0 = Chủ nhật .. 6 = Thứ bảy (recurrence = 'weekly')
  weekdays smallint[],
  -- Ngày âm (1..30) cho 'lunar_day' (mỗi tháng) và 'lunar_annual' (mỗi năm)
  lunar_days smallint[],
  lunar_month smallint check (lunar_month is null or lunar_month between 1 and 12),
  start_time time not null,
  duration_minutes integer check (duration_minutes is null or duration_minutes > 0),
  -- Kinh mặc định của lịch này (chùa có thể đổi theo từng đêm qua live_sessions).
  liturgy_id uuid references public.liturgies (id) on delete set null,
  stream_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedules_weekly_ck check (
    recurrence <> 'weekly'
    or (weekdays is not null and cardinality(weekdays) > 0 and weekdays <@ array[0,1,2,3,4,5,6]::smallint[])
  ),
  constraint schedules_lunar_day_ck check (
    recurrence <> 'lunar_day'
    or (
      lunar_days is not null
      and cardinality(lunar_days) > 0
      and lunar_days <@ array[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30]::smallint[]
    )
  ),
  constraint schedules_lunar_annual_ck check (
    recurrence <> 'lunar_annual'
    or (lunar_month is not null and lunar_days is not null and cardinality(lunar_days) = 1)
  )
);
create index schedules_temple_idx on public.schedules (temple_id);
create trigger schedules_updated_at before update on public.schedules
  for each row execute function public.set_updated_at();

-- Sự kiện một lần (khóa tu, lễ lớn...).
create table public.events (
  id uuid primary key default gen_random_uuid(),
  temple_id uuid not null references public.temples (id) on delete cascade,
  title text not null,
  description text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  location_note text,
  stream_url text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index events_temple_time_idx on public.events (temple_id, starts_at);

create table public.event_rsvps (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status public.rsvp_status not null default 'interested',
  created_at timestamptz not null default now(),
  primary key (event_id, user_id)
);

-- Một buổi tụng cụ thể (ví dụ đêm nay), chùa chọn kinh cho buổi đó.
create table public.live_sessions (
  id uuid primary key default gen_random_uuid(),
  temple_id uuid not null references public.temples (id) on delete cascade,
  schedule_id uuid references public.schedules (id) on delete set null,
  liturgy_id uuid references public.liturgies (id) on delete set null,
  title text not null,
  stream_url text,
  starts_at timestamptz not null,
  ended_at timestamptz,
  status public.session_status not null default 'scheduled',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index live_sessions_temple_time_idx on public.live_sessions (temple_id, starts_at desc);

-- ---------- Thông báo ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  temple_id uuid not null references public.temples (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  kind public.post_kind not null default 'announcement',
  title text not null check (char_length(title) <= 150),
  body text check (body is null or char_length(body) <= 5000),
  -- Chỉ ảnh, tối đa 5 ảnh mỗi bài (không có video do chùa tải lên).
  images text[] not null default '{}' check (cardinality(images) <= 5),
  pinned boolean not null default false,
  publish_at timestamptz not null default now(),
  push_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_temple_publish_idx on public.posts (temple_id, publish_at desc);
create trigger posts_updated_at before update on public.posts
  for each row execute function public.set_updated_at();

-- ---------- Theo dõi, tham dự, báo cáo ----------
create table public.follows (
  user_id uuid not null references auth.users (id) on delete cascade,
  temple_id uuid not null references public.temples (id) on delete cascade,
  notify boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (user_id, temple_id)
);
create index follows_temple_idx on public.follows (temple_id);

-- Lịch sử tham dự riêng của từng người (không công khai, không xếp hạng).
create table public.attendances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  temple_id uuid not null references public.temples (id) on delete cascade,
  live_session_id uuid references public.live_sessions (id) on delete set null,
  attended_on date not null,
  seconds integer not null default 0 check (seconds >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, temple_id, attended_on)
);
create index attendances_user_idx on public.attendances (user_id, attended_on desc);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references auth.users (id) on delete set null,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null check (char_length(reason) <= 1000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now()
);

-- ---------- Hàm truy vấn ----------
-- Chùa gần một vị trí, sắp theo khoảng cách. RLS áp dụng theo người gọi.
create or replace function public.nearby_temples(
  p_lat double precision,
  p_lng double precision,
  p_radius_km double precision default 50,
  p_limit integer default 50
)
returns table (
  id uuid,
  slug text,
  name text,
  tradition public.temple_tradition,
  city text,
  region text,
  status public.verification_status,
  distance_m double precision
)
language sql
stable
set search_path = public, extensions
as $$
  select t.id, t.slug, t.name, t.tradition, t.city, t.region, t.status,
         st_distance(t.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) as distance_m
  from public.temples t
  where t.location is not null
    and st_dwithin(t.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, p_radius_km * 1000)
  order by distance_m
  limit least(greatest(p_limit, 1), 200)
$$;

-- Số người đã tham dự một chùa trong một ngày (chỉ số tổng hợp, không lộ danh sách).
create or replace function public.attendance_count(p_temple_id uuid, p_date date)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.attendances a
  where a.temple_id = p_temple_id and a.attended_on = p_date
$$;

-- ---------- Bảo mật cấp hàng (RLS) ----------
alter table public.profiles enable row level security;
alter table public.push_tokens enable row level security;
alter table public.temples enable row level security;
alter table public.temple_members enable row level security;
alter table public.temple_claims enable row level security;
alter table public.liturgies enable row level security;
alter table public.liturgy_sections enable row level security;
alter table public.schedules enable row level security;
alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;
alter table public.live_sessions enable row level security;
alter table public.posts enable row level security;
alter table public.follows enable row level security;
alter table public.attendances enable row level security;
alter table public.reports enable row level security;

-- profiles: chỉ chủ hồ sơ đọc/sửa. Xóa tài khoản = xóa auth.users (cascade).
create policy profiles_select_own on public.profiles
  for select using (id = (select auth.uid()));
create policy profiles_insert_own on public.profiles
  for insert with check (id = (select auth.uid()));
create policy profiles_update_own on public.profiles
  for update using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_delete_own on public.profiles
  for delete using (id = (select auth.uid()));

-- push_tokens
create policy push_tokens_own on public.push_tokens
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- temples: ai cũng xem được (trừ chùa bị từ chối); chỉ thành viên sửa; chỉ admin tạo/xóa.
create policy temples_select on public.temples
  for select using (
    status <> 'rejected'
    or public.is_app_admin()
    or public.is_temple_member(id)
  );
create policy temples_insert_admin on public.temples
  for insert with check (public.is_app_admin());
create policy temples_update_members on public.temples
  for update
  using (public.is_app_admin() or public.is_temple_member(id, array['owner', 'editor']::public.member_role[]))
  with check (public.is_app_admin() or public.is_temple_member(id, array['owner', 'editor']::public.member_role[]));
create policy temples_delete_admin on public.temples
  for delete using (public.is_app_admin());

-- temple_members
create policy temple_members_select on public.temple_members
  for select using (
    user_id = (select auth.uid())
    or public.is_app_admin()
    or public.is_temple_member(temple_id, array['owner']::public.member_role[])
  );
create policy temple_members_insert on public.temple_members
  for insert with check (
    public.is_app_admin()
    or public.is_temple_member(temple_id, array['owner']::public.member_role[])
  );
create policy temple_members_delete on public.temple_members
  for delete using (
    public.is_app_admin()
    or public.is_temple_member(temple_id, array['owner']::public.member_role[])
  );

-- temple_claims: người gửi tạo và xem yêu cầu của mình; admin duyệt.
create policy temple_claims_insert_own on public.temple_claims
  for insert with check (user_id = (select auth.uid()));
create policy temple_claims_select on public.temple_claims
  for select using (user_id = (select auth.uid()) or public.is_app_admin());
create policy temple_claims_update_admin on public.temple_claims
  for update using (public.is_app_admin()) with check (public.is_app_admin());

-- liturgies: đã xuất bản thì ai cũng đọc; admin quản lý thư viện chung; chùa quản lý kinh riêng.
create policy liturgies_select on public.liturgies
  for select using (
    is_published
    or public.is_app_admin()
    or (temple_id is not null and public.is_temple_member(temple_id))
  );
create policy liturgies_write_admin on public.liturgies
  for all using (public.is_app_admin()) with check (public.is_app_admin());
create policy liturgies_write_temple on public.liturgies
  for all
  using (temple_id is not null and public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]))
  with check (temple_id is not null and public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]));

create policy liturgy_sections_select on public.liturgy_sections
  for select using (
    exists (select 1 from public.liturgies l where l.id = liturgy_sections.liturgy_id)
  );
create policy liturgy_sections_write on public.liturgy_sections
  for all
  using (
    exists (
      select 1 from public.liturgies l
      where l.id = liturgy_sections.liturgy_id
        and (public.is_app_admin()
             or (l.temple_id is not null
                 and public.is_temple_member(l.temple_id, array['owner', 'editor']::public.member_role[])))
    )
  )
  with check (
    exists (
      select 1 from public.liturgies l
      where l.id = liturgy_sections.liturgy_id
        and (public.is_app_admin()
             or (l.temple_id is not null
                 and public.is_temple_member(l.temple_id, array['owner', 'editor']::public.member_role[])))
    )
  );

-- schedules / events / live_sessions: đọc công khai, thành viên chùa ghi.
create policy schedules_select on public.schedules
  for select using (exists (select 1 from public.temples t where t.id = schedules.temple_id));
create policy schedules_write on public.schedules
  for all
  using (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]))
  with check (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]));

create policy events_select on public.events
  for select using (exists (select 1 from public.temples t where t.id = events.temple_id));
create policy events_write on public.events
  for all
  using (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]))
  with check (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]));

create policy event_rsvps_own on public.event_rsvps
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy live_sessions_select on public.live_sessions
  for select using (exists (select 1 from public.temples t where t.id = live_sessions.temple_id));
create policy live_sessions_write on public.live_sessions
  for all
  using (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]))
  with check (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]));

-- posts: ai cũng đọc bài đã đến giờ đăng; chỉ chùa đã xác minh mới đăng được.
create policy posts_select on public.posts
  for select using (
    (publish_at <= now() and exists (select 1 from public.temples t where t.id = posts.temple_id))
    or public.is_temple_member(temple_id)
    or public.is_app_admin()
  );
create policy posts_insert on public.posts
  for insert with check (
    author_id = (select auth.uid())
    and public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[])
    and exists (select 1 from public.temples t where t.id = posts.temple_id and t.status = 'verified')
  );
create policy posts_update on public.posts
  for update
  using (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]))
  with check (public.is_app_admin() or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[]));
create policy posts_delete on public.posts
  for delete using (
    public.is_app_admin()
    or public.is_temple_member(temple_id, array['owner', 'editor']::public.member_role[])
  );

-- follows, attendances: của riêng từng người.
create policy follows_own on public.follows
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy attendances_own on public.attendances
  for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- reports: ai đăng nhập cũng gửi được; chỉ admin đọc và xử lý.
create policy reports_insert on public.reports
  for insert with check ((select auth.uid()) is not null and reporter_id = (select auth.uid()));
create policy reports_admin_select on public.reports
  for select using (public.is_app_admin());
create policy reports_admin_update on public.reports
  for update using (public.is_app_admin()) with check (public.is_app_admin());
