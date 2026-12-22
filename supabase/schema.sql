-- Spider Web bản full: HTML/CSS/JavaScript thuần + Supabase.
-- Chạy toàn bộ file này trong Supabase SQL Editor.
-- File chạy lại nhiều lần được: không xóa dữ liệu tuần 3,
-- policy/trigger/index cũ được bỏ trước khi tạo lại để không lỗi trùng.

create extension if not exists pgcrypto;

-- ============================================================
-- 1. Bảng tuần 3, mở rộng thêm cột cho bản full
-- ============================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  github_url text,
  linkedin_url text,
  portfolio_url text,
  avatar_url text,
  account_type text not null default 'student'
    check (account_type in ('student', 'lecturer')),
  school_name text,
  lecturer_code text,
  lecturer_verified boolean not null default false,
  is_admin boolean not null default false,
  lecturer_verification_status text not null default 'not_applicable'
    check (lecturer_verification_status in ('not_applicable', 'pending', 'approved', 'rejected')),
  created_at timestamptz default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  subject text,
  description text,
  role text,
  status text not null default 'draft' check (status in ('draft', 'completed')),
  visibility text not null default 'private'
    check (visibility in ('private', 'public')),
  skills jsonb not null default '[]'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.skill_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  skill text not null,
  proposed_level int check (proposed_level between 0 and 3),
  confirmed_level int check (confirmed_level between 0 and 3),
  unique (user_id, skill)
);

-- Nếu database đã có bảng tuần 3 thì chỉ thêm cột còn thiếu.
alter table public.profiles add column if not exists account_type text default 'student';
alter table public.profiles add column if not exists school_name text;
alter table public.profiles add column if not exists lecturer_code text;
alter table public.profiles add column if not exists lecturer_verified boolean default false;
alter table public.profiles add column if not exists is_admin boolean default false;
alter table public.profiles add column if not exists lecturer_verification_status text default 'not_applicable';
alter table public.profiles add column if not exists avatar_url text;
alter table public.projects add column if not exists visibility text default 'private';

update public.profiles set account_type = 'student' where account_type is null;
update public.profiles set lecturer_verified = false where lecturer_verified is null;
update public.profiles set is_admin = false where is_admin is null;
update public.profiles set lecturer_verification_status = case
  when account_type = 'lecturer' and lecturer_verified then 'approved'
  when account_type = 'lecturer' then 'pending'
  else 'not_applicable' end
where lecturer_verification_status is null or lecturer_verification_status = 'not_applicable' and account_type = 'lecturer';
update public.projects set visibility = 'private' where visibility is null;

alter table public.profiles alter column account_type set default 'student';
alter table public.profiles alter column account_type set not null;
alter table public.profiles alter column lecturer_verified set default false;
alter table public.profiles alter column lecturer_verified set not null;
alter table public.profiles alter column is_admin set default false;
alter table public.profiles alter column is_admin set not null;
alter table public.profiles alter column lecturer_verification_status set default 'not_applicable';
alter table public.profiles alter column lecturer_verification_status set not null;
alter table public.projects alter column visibility set default 'private';
alter table public.projects alter column visibility set not null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_account_type_check'
  ) then
    alter table public.profiles
      add constraint profiles_account_type_check
      check (account_type in ('student', 'lecturer'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'projects_visibility_check'
  ) then
    alter table public.projects
      add constraint projects_visibility_check
      check (visibility in ('private', 'public'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'profiles_lecturer_verification_status_check') then
    alter table public.profiles add constraint profiles_lecturer_verification_status_check
      check (lecturer_verification_status in ('not_applicable', 'pending', 'approved', 'rejected'));
  end if;

  -- Avatar là link HTTPS ngắn hoặc data URL ảnh nhỏ đã nén ở frontend.
  -- Nếu database cũ đã có avatar sai định dạng thì không làm schema
  -- chạy lại bị lỗi; guard_profile vẫn chặn mọi lần ghi mới.
  if not exists (select 1 from pg_constraint where conname = 'profiles_avatar_url_check')
    and not exists (
      select 1 from public.profiles
      where avatar_url is not null
        and not (
          char_length(avatar_url) <= 180000
          and (
            avatar_url ~ '^https://[^[:space:]]+$'
            or avatar_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
          )
        )
    ) then
    alter table public.profiles add constraint profiles_avatar_url_check
      check (
        avatar_url is null
        or (
          char_length(avatar_url) <= 180000
          and (
            avatar_url ~ '^https://[^[:space:]]+$'
            or avatar_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
          )
        )
      );
  end if;
end $$;

-- Database cũ có thể chưa có khóa ngoại profiles -> auth.users.
-- Chỉ thêm khi không còn hồ sơ mồ côi; không tự xóa dữ liệu tuần 3.
-- Nếu còn mồ côi, schema vẫn chạy và RPC công khai ở dưới ẩn các hồ sơ đó.
do $$
declare
  orphan_count int;
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_id_auth_users_fk'
      and conrelid = 'public.profiles'::regclass
  ) and not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'f'
      and conkey = array[
        (select attnum from pg_attribute
         where attrelid = 'public.profiles'::regclass and attname = 'id')
      ]::smallint[]
  ) then
    select count(*) into orphan_count
    from public.profiles p
    left join auth.users u on u.id = p.id
    where u.id is null;

    if orphan_count = 0 then
      alter table public.profiles
        add constraint profiles_id_auth_users_fk
        foreign key (id) references auth.users(id) on delete cascade;
    else
      raise notice 'Spider Web: còn % hồ sơ mồ côi, chưa thêm khóa ngoại profiles -> auth.users. Hãy sao lưu và kiểm tra thủ công, schema không tự xóa các hồ sơ này.', orphan_count;
    end if;
  end if;
end $$;

-- Nếu chạy lại schema, tạm bỏ trigger kiểm tra đồ án trước khi cấp id minh chứng.
drop trigger if exists validate_project_trigger on public.projects;

-- Minh chứng tuần 3 chưa có id ổn định thì cấp id mới, giữ nguyên thứ tự.
-- Id này giúp thành viên/giảng viên chấm đúng từng minh chứng.
update public.projects p
set evidence = coalesce((
  select jsonb_agg(
    case
      when coalesce(item ->> 'id', '') ~
        '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
      then item
      else item || jsonb_build_object('id', gen_random_uuid()::text)
    end
    order by ord
  )
  from jsonb_array_elements(p.evidence) with ordinality as e(item, ord)
), '[]'::jsonb)
where jsonb_typeof(p.evidence) = 'array'
  and exists (
    select 1
    from jsonb_array_elements(p.evidence) as e(item)
    where coalesce(item ->> 'id', '') !~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
  );

-- ============================================================
-- 2. Bảng mới của bản full
-- ============================================================
create table if not exists public.project_invites (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  invited_email text not null,
  invited_role text not null check (invited_role in ('member', 'lecturer')),
  inviter_id uuid not null references auth.users(id) on delete cascade,
  invitee_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'rejected', 'revoked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.evidence_grades (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  evidence_id uuid not null,
  evaluator_id uuid not null references auth.users(id) on delete cascade,
  evaluator_role text not null check (evaluator_role in ('member', 'lecturer')),
  score int not null check (score between 0 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (evidence_id, evaluator_id)
);

create table if not exists public.lecturer_project_reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  lecturer_id uuid not null references auth.users(id) on delete cascade,
  level int not null check (level between 0 and 3),
  comment text not null check (btrim(comment) <> ''),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, lecturer_id)
);

-- Bảng gốc bình luận ẩn danh: người dùng không đọc trực tiếp được.
-- Chỉ RPC ở dưới trả nội dung của đúng hồ sơ đang xem, không trả người viết.
create table if not exists public.anonymous_profile_comments (
  id uuid primary key default gen_random_uuid(),
  writer_id uuid not null references auth.users(id) on delete cascade,
  target_user_id uuid not null references auth.users(id) on delete cascade,
  comment text not null check (btrim(comment) <> '' and char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (writer_id, target_user_id),
  check (writer_id <> target_user_id)
);

create table if not exists public.portfolios (
  user_id uuid primary key references auth.users(id) on delete cascade,
  share_code text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.portfolio_projects (
  portfolio_user_id uuid not null references public.portfolios(user_id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (portfolio_user_id, project_id)
);

create table if not exists public.user_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('invite', 'grade', 'review')),
  title text not null,
  body text not null default '',
  project_id uuid references public.projects(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists user_notifications_user_created_idx
  on public.user_notifications (user_id, created_at desc);
-- Bản demo chỉ có một tài khoản quản trị đầu tiên.
create unique index if not exists profiles_one_admin_idx
  on public.profiles ((is_admin)) where is_admin = true;

create index if not exists projects_user_visibility_status_idx
  on public.projects (user_id, visibility, status);
create index if not exists project_invites_project_idx
  on public.project_invites (project_id, status);
create index if not exists project_invites_invitee_idx
  on public.project_invites (invitee_id, status);
create index if not exists project_invites_email_idx
  on public.project_invites (lower(invited_email), status);
-- Không có hai lời mời đang chờ/đã chấp nhận cho cùng email trong một đồ án.
create unique index if not exists project_invites_one_active_idx
  on public.project_invites (project_id, lower(invited_email))
  where status in ('pending', 'accepted');
create index if not exists evidence_grades_project_idx
  on public.evidence_grades (project_id, evidence_id);
create index if not exists lecturer_reviews_project_idx
  on public.lecturer_project_reviews (project_id);
create index if not exists anonymous_comments_target_idx
  on public.anonymous_profile_comments (target_user_id, updated_at desc);
create index if not exists portfolio_projects_project_idx
  on public.portfolio_projects (project_id);

-- ============================================================
-- 3. Hàm phụ dùng cho RLS, RPC và tính điểm
-- ============================================================
create or replace function public.current_email()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  );
$$;

create or replace function public.is_verified_lecturer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.account_type = 'lecturer'
      and p.lecturer_verified = true
  );
$$;

create or replace function public.has_accepted_invite(
  p_project_id uuid,
  p_role text default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.project_invites i
    where i.project_id = p_project_id
      and i.invitee_id = auth.uid()
      and i.status = 'accepted'
      and (p_role is null or i.invited_role = p_role)
  );
$$;

create or replace function public.can_access_project(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.projects p
    where p.id = p_project_id
      and (
        (p.visibility = 'public' and p.status = 'completed')
        or p.user_id = auth.uid()
        or public.has_accepted_invite(p.id, null)
      )
  );
$$;

-- Kiểm tra URL ở database, không phụ thuộc frontend.
-- Chỉ nhận http/https, hostname có dấu chấm hoặc localhost/IPv6,
-- không nhận khoảng trắng, ftp:, javascript: hay https://?.
create or replace function public.is_valid_evidence_url(url_text text)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
declare
  parts text[];
  port_text text;
  host_text text;
  ipv4_parts text[];
  ipv4_part text;
begin
  parts := regexp_match(
    btrim(coalesce(url_text, '')),
    '^https?://(\[[0-9a-f:.]+\]|localhost|[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+)(:([0-9]+))?([/?#][^[:space:]]*)?$',
    'i'
  );
  if parts is null then
    return false;
  end if;

  host_text := lower(parts[1]);
  if host_text like '[%]' then
    -- Để PostgreSQL kiểm tra IPv6 thật, ví dụ [::::] sẽ bị từ chối.
    begin
      if family(substring(host_text from 2 for char_length(host_text) - 2)::inet) <> 6 then
        return false;
      end if;
    exception when others then
      return false;
    end;
  elsif host_text ~ '^[0-9.]+$' then
    -- Chỉ nhận IPv4 chuẩn 4 số 0–255, khớp frontend.
    ipv4_parts := string_to_array(host_text, '.');
    if array_length(ipv4_parts, 1) is distinct from 4 then
      return false;
    end if;
    foreach ipv4_part in array ipv4_parts
    loop
      if ipv4_part !~ '^(0|[1-9][0-9]{0,2})$'
        or ipv4_part::int > 255 then
        return false;
      end if;
    end loop;
  end if;

  -- Cổng có thể viết thêm số 0 ở đầu, ví dụ :0443, nhưng giá trị
  -- thật vẫn phải nằm trong phạm vi cổng URL hợp lệ 1–65535.
  port_text := ltrim(coalesce(parts[6], ''), '0');
  if parts[6] is not null and (
    port_text = ''
    or char_length(port_text) > 5
    or port_text::int > 65535
  ) then
    return false;
  end if;
  return true;
end;
$$;

-- Chuẩn hóa chỉ để so link trùng, không sửa URL gốc.
-- Scheme/hostname viết hoa hay thường như nhau, bỏ cổng mặc định
-- và dấu / ở cuối đường dẫn.
create or replace function public.normalize_evidence_url(url_text text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  parts text[];
  port_parts text[];
  scheme text;
  authority text;
  path text;
  suffix text;
  port_number int;
begin
  parts := regexp_match(
    btrim(coalesce(url_text, '')),
    '^(https?)://([^/?#]+)([^?#]*)(\?[^#]*)?(#.*)?$',
    'i'
  );
  if parts is null then
    return lower(btrim(coalesce(url_text, '')));
  end if;

  scheme := lower(parts[1]);
  authority := lower(parts[2]);
  path := regexp_replace(coalesce(parts[3], ''), '/+$', '');
  suffix := coalesce(parts[4], '') || coalesce(parts[5], '');

  -- Chuẩn hóa cổng như new URL() ở frontend: :0443 thành cổng 443,
  -- cổng mặc định bị bỏ, cổng khác bỏ số 0 thừa ở đầu.
  port_parts := regexp_match(authority, '^(.*):([0-9]+)$');
  if port_parts is not null then
    port_number := coalesce(nullif(ltrim(port_parts[2], '0'), ''), '0')::int;
    if (scheme = 'http' and port_number = 80)
      or (scheme = 'https' and port_number = 443) then
      authority := port_parts[1];
    else
      authority := port_parts[1] || ':' || port_number::text;
    end if;
  end if;

  return scheme || '://' || authority || path || suffix;
end;
$$;

create or replace function public.is_valid_evidence(item jsonb)
returns boolean
language sql
immutable
set search_path = public
as $$
  select public.is_valid_evidence_url(item ->> 'url')
    and btrim(coalesce(item ->> 'description', '')) <> '';
$$;

-- Điểm minh chứng: Tự khai 20%, thành viên 30%, giảng viên 50%.
-- Nguồn chưa chấm bị bỏ ra và trọng số được chia lại, không tính là 0.
create or replace function public.evidence_final_score(
  p_project_id uuid,
  item jsonb
)
returns numeric
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  self_score numeric;
  member_average numeric;
  lecturer_average numeric;
  weighted_total numeric;
  total_weight numeric;
begin
  if coalesce(item ->> 'selfScore', '') ~ '^[0-9]+(\.[0-9]+)?$' then
    self_score := (item ->> 'selfScore')::numeric;
  else
    self_score := 0;
  end if;

  select avg(g.score)
  into member_average
  from public.evidence_grades g
  join public.project_invites i
    on i.project_id = g.project_id
   and i.invitee_id = g.evaluator_id
   and i.invited_role = 'member'
   and i.status = 'accepted'
  where g.project_id = p_project_id
    and g.evidence_id::text = coalesce(item ->> 'id', '')
    and g.evaluator_role = 'member';

  select avg(g.score)
  into lecturer_average
  from public.evidence_grades g
  join public.project_invites i
    on i.project_id = g.project_id
   and i.invitee_id = g.evaluator_id
   and i.invited_role = 'lecturer'
   and i.status = 'accepted'
  join public.profiles p
    on p.id = g.evaluator_id
   and p.account_type = 'lecturer'
   and p.lecturer_verified = true
  where g.project_id = p_project_id
    and g.evidence_id::text = coalesce(item ->> 'id', '')
    and g.evaluator_role = 'lecturer';

  weighted_total := self_score * 0.2;
  total_weight := 0.2;
  if member_average is not null then
    weighted_total := weighted_total + member_average * 0.3;
    total_weight := total_weight + 0.3;
  end if;
  if lecturer_average is not null then
    weighted_total := weighted_total + lecturer_average * 0.5;
    total_weight := total_weight + 0.5;
  end if;
  return weighted_total / total_weight;
end;
$$;

create or replace function public.user_skill_scores(p_user_id uuid)
returns table (skill text, score numeric, level int)
language sql
stable
security definer
set search_path = public
as $$
  with skill_list(skill, sort_order) as (
    values
      ('Chuyên môn', 1),
      ('Giải quyết vấn đề', 2),
      ('Làm việc nhóm', 3),
      ('Quản lý thời gian', 4),
      ('Giao tiếp/Thuyết trình', 5),
      ('Tự học/Nghiên cứu', 6)
  ),
  eligible_projects as (
    select p.*
    from public.projects p
    where p.user_id = p_user_id
      and p.visibility = 'public'
      and p.status = 'completed'
  ),
  evidence_rows as (
    select
      p.id as project_id,
      item ->> 'skill' as skill,
      public.evidence_final_score(p.id, item) as final_score,
      row_number() over (
        partition by p.id, item ->> 'skill'
        order by ord
      ) as evidence_number
    from eligible_projects p
    cross join lateral jsonb_array_elements(
      case
        when jsonb_typeof(p.evidence) = 'array' then p.evidence
        else '[]'::jsonb
      end
    ) with ordinality as e(item, ord)
    where public.is_valid_evidence(item)
      and jsonb_typeof(p.skills) = 'array'
      and p.skills ? (item ->> 'skill')
  ),
  project_scores as (
    select project_id, skill, avg(final_score) as score
    from evidence_rows
    where evidence_number <= 2
    group by project_id, skill
  ),
  skill_scores as (
    select skill, avg(score) as score
    from project_scores
    group by skill
  )
  select
    s.skill,
    coalesce(ss.score, 0)::numeric as score,
    case
      when coalesce(ss.score, 0) <= 0 then 0
      when ss.score < 1.5 then 1
      when ss.score < 2.5 then 2
      else 3
    end as level
  from skill_list s
  left join skill_scores ss on ss.skill = s.skill
  order by s.sort_order;
$$;

-- ============================================================
-- 4. Trigger bảo vệ dữ liệu
-- ============================================================
create or replace function public.guard_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.avatar_url := nullif(btrim(coalesce(new.avatar_url, '')), '');
  if new.avatar_url is not null and not (
    char_length(new.avatar_url) <= 180000
    and (
      new.avatar_url ~ '^https://[^[:space:]]+$'
      or new.avatar_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$'
    )
  ) then
    raise exception 'Ảnh đại diện chỉ nhận link HTTPS hoặc ảnh PNG/JPG/WebP nhỏ đã nén.';
  end if;

  if tg_op = 'INSERT' then
    new.account_type := coalesce(new.account_type, 'student');
    if auth.uid() is not null then
      new.lecturer_verified := false;
      new.is_admin := false;
      new.email := lower(coalesce(auth.jwt() ->> 'email', new.email));
    end if;
    if new.account_type = 'lecturer' then
      new.lecturer_verification_status := 'pending';
      new.lecturer_verified := false;
    else
      new.lecturer_verification_status := 'not_applicable';
      new.lecturer_verified := false;
    end if;
    return new;
  end if;

  if auth.uid() is not null then
    if new.is_admin is distinct from old.is_admin then
      raise exception 'Không được thay đổi quyền quản trị từ ứng dụng.';
    end if;
    if not public.is_admin() then
      if new.id <> old.id
        or new.email is distinct from old.email
        or new.account_type is distinct from old.account_type
        or new.lecturer_verified is distinct from old.lecturer_verified
        or new.lecturer_verification_status is distinct from old.lecturer_verification_status then
        raise exception 'Không được tự đổi email, loại tài khoản hoặc trạng thái xác thực giảng viên.';
      end if;
      if old.lecturer_verified
        and (new.school_name is distinct from old.school_name
          or new.lecturer_code is distinct from old.lecturer_code) then
        raise exception 'Giảng viên đã xác thực không tự đổi trường/khoa hoặc mã giảng viên.';
      end if;
    end if;
  end if;

  if new.account_type = 'student' then
    new.lecturer_verified := false;
    new.lecturer_verification_status := 'not_applicable';
  end if;
  return new;
end;
$$;

create or replace function public.validate_project()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  item jsonb;
  seen_ids text[] := '{}';
  seen_urls text[] := '{}';
  clean_url text;
  distinct_skill_count int;
begin
  new.visibility := coalesce(new.visibility, 'private');

  if jsonb_typeof(new.skills) <> 'array'
    or jsonb_array_length(new.skills) < 2
    or jsonb_array_length(new.skills) > 3 then
    raise exception 'Mỗi đồ án cần chọn 2-3 kỹ năng.';
  end if;

  select count(distinct value)
  into distinct_skill_count
  from jsonb_array_elements_text(new.skills);
  if distinct_skill_count <> jsonb_array_length(new.skills) then
    raise exception 'Kỹ năng của đồ án không được trùng nhau.';
  end if;

  if exists (
    select 1
    from jsonb_array_elements_text(new.skills) as s(chosen_skill)
    where chosen_skill not in (
      'Chuyên môn',
      'Giải quyết vấn đề',
      'Làm việc nhóm',
      'Quản lý thời gian',
      'Giao tiếp/Thuyết trình',
      'Tự học/Nghiên cứu'
    )
  ) then
    raise exception 'Đồ án chỉ được dùng 6 kỹ năng cố định của Spider Web.';
  end if;

  if jsonb_typeof(new.evidence) <> 'array' then
    raise exception 'Minh chứng phải là một danh sách.';
  end if;

  for item in select value from jsonb_array_elements(new.evidence)
  loop
    if jsonb_typeof(item) <> 'object' then
      raise exception 'Mỗi minh chứng phải là một mục dữ liệu hợp lệ.';
    end if;
    if coalesce(item ->> 'id', '') !~
      '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
      raise exception 'Mỗi minh chứng cần một id ổn định.';
    end if;
    if (item ->> 'id') = any(seen_ids) then
      raise exception 'Id minh chứng bị trùng trong cùng đồ án.';
    end if;
    seen_ids := array_append(seen_ids, item ->> 'id');

    if not (new.skills ? coalesce(item ->> 'skill', '')) then
      raise exception 'Minh chứng phải thuộc kỹ năng đã chọn cho đồ án.';
    end if;
    if jsonb_typeof(item -> 'selfScore') <> 'number'
      or (item ->> 'selfScore')::numeric < 0
      or (item ->> 'selfScore')::numeric > 3
      or (item ->> 'selfScore')::numeric
        <> trunc((item ->> 'selfScore')::numeric) then
      raise exception 'Điểm Tự khai của minh chứng phải là số nguyên từ 0 đến 3.';
    end if;

    clean_url := btrim(coalesce(item ->> 'url', ''));
    if clean_url <> '' then
      if not public.is_valid_evidence_url(clean_url) then
        raise exception 'Link minh chứng không hợp lệ. Chỉ chấp nhận http/https có tên miền đúng định dạng.';
      end if;
      if public.normalize_evidence_url(clean_url) = any(seen_urls) then
        raise exception 'Link minh chứng bị trùng trong cùng đồ án.';
      end if;
      seen_urls := array_append(
        seen_urls,
        public.normalize_evidence_url(clean_url)
      );
    end if;
  end loop;

  if exists (
    select 1
    from jsonb_array_elements(new.evidence) as e(evidence_item)
    group by evidence_item ->> 'skill'
    having count(*) > 2
  ) then
    raise exception 'Mỗi đồ án/kỹ năng tối đa 2 minh chứng.';
  end if;

  if new.status = 'completed' and not exists (
    select 1
    from jsonb_array_elements(new.evidence) as e(evidence_item)
    where public.is_valid_evidence(evidence_item)
  ) then
    raise exception 'Đồ án Hoàn chỉnh cần ít nhất một minh chứng hợp lệ.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.guard_evidence_grade()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
begin
  select p.user_id into owner_id
  from public.projects p
  where p.id = new.project_id;
  if owner_id is null then
    raise exception 'Không tìm thấy đồ án của minh chứng.';
  end if;
  if owner_id = new.evaluator_id then
    raise exception 'Chủ đồ án không được chấm thay thành viên hoặc giảng viên.';
  end if;
  if auth.uid() is not null and new.evaluator_id <> auth.uid() then
    raise exception 'Chỉ được lưu điểm chấm của chính mình.';
  end if;
  if not exists (
    select 1
    from public.projects p
    cross join lateral jsonb_array_elements(
      case
        when jsonb_typeof(p.evidence) = 'array' then p.evidence
        else '[]'::jsonb
      end
    ) as e(item)
    where p.id = new.project_id
      and item ->> 'id' = new.evidence_id::text
  ) then
    raise exception 'Minh chứng không thuộc đồ án này.';
  end if;

  if new.evaluator_role = 'member' then
    if not exists (
      select 1
      from public.project_invites i
      join public.profiles p on p.id = new.evaluator_id
      where i.project_id = new.project_id
        and i.invitee_id = new.evaluator_id
        and i.invited_role = 'member'
        and i.status = 'accepted'
        and p.account_type = 'student'
    ) then
      raise exception 'Chỉ thành viên đã chấp nhận lời mời mới chấm được.';
    end if;
  elsif new.evaluator_role = 'lecturer' then
    if not exists (
      select 1
      from public.project_invites i
      join public.profiles p on p.id = new.evaluator_id
      where i.project_id = new.project_id
        and i.invitee_id = new.evaluator_id
        and i.invited_role = 'lecturer'
        and i.status = 'accepted'
        and p.account_type = 'lecturer'
        and p.lecturer_verified = true
    ) then
      raise exception 'Chỉ giảng viên đã xác thực và đã chấp nhận lời mời mới chấm được.';
    end if;
  else
    raise exception 'Vai trò người chấm không hợp lệ.';
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.guard_lecturer_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
begin
  select p.user_id into owner_id
  from public.projects p
  where p.id = new.project_id;
  if owner_id is null then
    raise exception 'Không tìm thấy đồ án cần đánh giá.';
  end if;
  if owner_id = new.lecturer_id then
    raise exception 'Chủ đồ án không được tự đánh giá tổng thể như giảng viên.';
  end if;
  if auth.uid() is not null and new.lecturer_id <> auth.uid() then
    raise exception 'Chỉ được lưu đánh giá tổng thể của chính mình.';
  end if;
  if btrim(coalesce(new.comment, '')) = '' then
    raise exception 'Đánh giá tổng thể bắt buộc có bình luận.';
  end if;
  if not exists (
    select 1
    from public.project_invites i
    join public.profiles p on p.id = new.lecturer_id
    where i.project_id = new.project_id
      and i.invitee_id = new.lecturer_id
      and i.invited_role = 'lecturer'
      and i.status = 'accepted'
      and p.account_type = 'lecturer'
      and p.lecturer_verified = true
  ) then
    raise exception 'Chỉ giảng viên đã xác thực và đã chấp nhận lời mời mới đánh giá tổng thể được.';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Khi chủ đồ án xóa một minh chứng, xóa luôn điểm chấm của đúng
-- evidence_id đó. Minh chứng còn lại giữ nguyên id nên không mất điểm
-- khi chỉ sửa URL hoặc mô tả.
create or replace function public.cleanup_removed_evidence_grades()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.evidence_grades g
  where g.project_id = new.id
    and not exists (
      select 1
      from jsonb_array_elements(
        case
          when jsonb_typeof(new.evidence) = 'array' then new.evidence
          else '[]'::jsonb
        end
      ) as e(item)
      where item ->> 'id' = g.evidence_id::text
    );
  return new;
end;
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_profile_trigger on public.profiles;
create trigger guard_profile_trigger
before insert or update on public.profiles
for each row execute function public.guard_profile();

drop trigger if exists validate_project_trigger on public.projects;
create trigger validate_project_trigger
before insert or update on public.projects
for each row execute function public.validate_project();

drop trigger if exists cleanup_removed_evidence_grades_trigger on public.projects;
create trigger cleanup_removed_evidence_grades_trigger
after update of evidence on public.projects
for each row execute function public.cleanup_removed_evidence_grades();

-- Dọn điểm mồ côi đã tồn tại từ trước khi có trigger trên.
-- Chỉ xóa điểm mà evidence_id không còn trong đồ án của nó.
delete from public.evidence_grades g
where not exists (
  select 1
  from public.projects p
  cross join lateral jsonb_array_elements(
    case
      when jsonb_typeof(p.evidence) = 'array' then p.evidence
      else '[]'::jsonb
    end
  ) as e(item)
  where p.id = g.project_id
    and item ->> 'id' = g.evidence_id::text
);

drop trigger if exists guard_evidence_grade_trigger on public.evidence_grades;
create trigger guard_evidence_grade_trigger
before insert or update on public.evidence_grades
for each row execute function public.guard_evidence_grade();

drop trigger if exists guard_lecturer_review_trigger on public.lecturer_project_reviews;
create trigger guard_lecturer_review_trigger
before insert or update on public.lecturer_project_reviews
for each row execute function public.guard_lecturer_review();

drop trigger if exists touch_project_invites_trigger on public.project_invites;
create trigger touch_project_invites_trigger
before update on public.project_invites
for each row execute function public.touch_updated_at();

drop trigger if exists touch_portfolios_trigger on public.portfolios;
create trigger touch_portfolios_trigger
before update on public.portfolios
for each row execute function public.touch_updated_at();

create or replace function public.notify_new_project_invite()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recipient_id uuid;
  project_label text;
begin
  select pr.id into recipient_id
  from public.profiles pr
  where lower(coalesce(pr.email, '')) = lower(new.invited_email)
  limit 1;
  select p.name into project_label from public.projects p where p.id = new.project_id;
  if recipient_id is not null then
    insert into public.user_notifications(user_id, type, title, body, project_id)
    values (recipient_id, 'invite', 'Bạn có lời mời đồ án mới',
      'Bạn được mời tham gia đồ án: ' || coalesce(project_label, 'Đồ án'), new.project_id);
  end if;
  return new;
end;
$$;

create or replace function public.notify_pending_invites_for_profile()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  invite_row record;
begin
  for invite_row in
    select i.id, i.project_id, p.name
    from public.project_invites i
    join public.projects p on p.id = i.project_id
    where lower(i.invited_email) = lower(new.email) and i.status = 'pending'
  loop
    insert into public.user_notifications(user_id, type, title, body, project_id)
    values (new.id, 'invite', 'Bạn có lời mời đồ án mới',
      'Bạn được mời tham gia đồ án: ' || coalesce(invite_row.name, 'Đồ án'), invite_row.project_id);
  end loop;
  return new;
end;
$$;

create or replace function public.notify_project_grade()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  project_label text;
begin
  if tg_op = 'UPDATE' and new.score is not distinct from old.score then return new; end if;
  select p.user_id, p.name into owner_id, project_label
  from public.projects p where p.id = new.project_id;
  if owner_id is not null then
    insert into public.user_notifications(user_id, type, title, body, project_id)
    values (owner_id, 'grade', 'Có điểm minh chứng mới',
      'Một minh chứng trong đồ án ' || coalesce(project_label, '') || ' vừa được chấm/cập nhật.', new.project_id);
  end if;
  return new;
end;
$$;

create or replace function public.notify_lecturer_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_id uuid;
  project_label text;
begin
  if tg_op = 'UPDATE' and new.level is not distinct from old.level
    and new.comment is not distinct from old.comment then return new; end if;
  select p.user_id, p.name into owner_id, project_label
  from public.projects p where p.id = new.project_id;
  if owner_id is not null then
    insert into public.user_notifications(user_id, type, title, body, project_id)
    values (owner_id, 'review', 'Có đánh giá tổng thể mới',
      'Giảng viên vừa gửi/cập nhật đánh giá cho đồ án ' || coalesce(project_label, '') || '.', new.project_id);
  end if;
  return new;
end;
$$;


drop trigger if exists notify_project_invite_trigger on public.project_invites;
create trigger notify_project_invite_trigger after insert on public.project_invites
for each row execute function public.notify_new_project_invite();
drop trigger if exists notify_pending_invites_profile_trigger on public.profiles;
create trigger notify_pending_invites_profile_trigger after insert on public.profiles
for each row execute function public.notify_pending_invites_for_profile();
drop trigger if exists notify_project_grade_trigger on public.evidence_grades;
create trigger notify_project_grade_trigger after insert or update on public.evidence_grades
for each row execute function public.notify_project_grade();
drop trigger if exists notify_lecturer_review_trigger on public.lecturer_project_reviews;
create trigger notify_lecturer_review_trigger after insert or update on public.lecturer_project_reviews
for each row execute function public.notify_lecturer_review();

-- Thông báo nội bộ: không phụ thuộc email/Edge Function.
-- ============================================================
-- 5. RLS: bật mọi bảng, cấp quyền tối thiểu
-- ============================================================
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.skill_assessments enable row level security;
alter table public.project_invites enable row level security;
alter table public.evidence_grades enable row level security;
alter table public.lecturer_project_reviews enable row level security;
alter table public.anonymous_profile_comments enable row level security;
alter table public.portfolios enable row level security;
alter table public.portfolio_projects enable row level security;
alter table public.user_notifications enable row level security;

revoke all on public.profiles from public, anon, authenticated;
revoke all on public.projects from public, anon, authenticated;
revoke all on public.skill_assessments from public, anon, authenticated;
revoke all on public.project_invites from public, anon, authenticated;
revoke all on public.evidence_grades from public, anon, authenticated;
revoke all on public.lecturer_project_reviews from public, anon, authenticated;
revoke all on public.anonymous_profile_comments from public, anon, authenticated;
revoke all on public.portfolios from public, anon, authenticated;
revoke all on public.portfolio_projects from public, anon, authenticated;
revoke all on public.user_notifications from public, anon, authenticated;

grant select, insert, update on public.profiles to authenticated;
grant select on public.projects to anon;
grant select, insert, update, delete on public.projects to authenticated;
grant select, insert, update, delete on public.skill_assessments to authenticated;
-- Lời mời chỉ đọc trực tiếp; tạo/chấp nhận/thu hồi đi qua RPC kiểm tra chặt.
grant select on public.project_invites to authenticated;
grant select, insert, update on public.evidence_grades to authenticated;
grant select on public.lecturer_project_reviews to anon;
grant select, insert, update, delete on public.lecturer_project_reviews to authenticated;
-- Không cấp quyền nào cho bảng gốc bình luận ẩn danh.
grant select on public.portfolios to authenticated;
grant select on public.portfolio_projects to authenticated;
grant select on public.user_notifications to authenticated;

-- Bỏ policy tuần 3 và policy bản full cũ trước khi tạo lại.
drop policy if exists "profiles own" on public.profiles;
drop policy if exists "profiles select own" on public.profiles;
drop policy if exists "profiles insert own" on public.profiles;
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles select own" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "profiles update own" on public.profiles
  for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "projects own" on public.projects;
drop policy if exists "projects public guest" on public.projects;
drop policy if exists "projects select allowed" on public.projects;
drop policy if exists "projects insert own" on public.projects;
drop policy if exists "projects update own" on public.projects;
drop policy if exists "projects delete own" on public.projects;
create policy "projects public guest" on public.projects
  for select to anon
  using (visibility = 'public' and status = 'completed');
create policy "projects select allowed" on public.projects
  for select to authenticated
  using (
    user_id = auth.uid()
    or (visibility = 'public' and status = 'completed')
    or public.has_accepted_invite(id, null)
  );
create policy "projects insert own" on public.projects
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  );
create policy "projects update own" on public.projects
  for update to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  );
create policy "projects delete own" on public.projects
  for delete to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  );

drop policy if exists "assessments own" on public.skill_assessments;
drop policy if exists "assessments select own" on public.skill_assessments;
drop policy if exists "assessments insert own" on public.skill_assessments;
drop policy if exists "assessments update own" on public.skill_assessments;
drop policy if exists "assessments delete own" on public.skill_assessments;
create policy "assessments select own" on public.skill_assessments
  for select to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  );
create policy "assessments insert own" on public.skill_assessments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  );
create policy "assessments update own" on public.skill_assessments
  for update to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  )
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  );
create policy "assessments delete own" on public.skill_assessments
  for delete to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_type = 'student'
    )
  );

drop policy if exists "invites select related" on public.project_invites;
create policy "invites select related" on public.project_invites
  for select to authenticated
  using (
    invitee_id = auth.uid()
    or lower(invited_email) = public.current_email()
    or exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );

drop policy if exists "grades select project people" on public.evidence_grades;
drop policy if exists "grades insert own" on public.evidence_grades;
drop policy if exists "grades update own" on public.evidence_grades;
create policy "grades select project people" on public.evidence_grades
  for select to authenticated
  using (
    public.has_accepted_invite(project_id, null)
    or exists (
      select 1 from public.projects p
      where p.id = project_id and p.user_id = auth.uid()
    )
  );
create policy "grades insert own" on public.evidence_grades
  for insert to authenticated with check (evaluator_id = auth.uid());
create policy "grades update own" on public.evidence_grades
  for update to authenticated
  using (evaluator_id = auth.uid()) with check (evaluator_id = auth.uid());

drop policy if exists "lecturer reviews public guest" on public.lecturer_project_reviews;
drop policy if exists "lecturer reviews select allowed" on public.lecturer_project_reviews;
drop policy if exists "lecturer reviews insert own" on public.lecturer_project_reviews;
drop policy if exists "lecturer reviews update own" on public.lecturer_project_reviews;
drop policy if exists "lecturer reviews delete own" on public.lecturer_project_reviews;
create policy "lecturer reviews public guest" on public.lecturer_project_reviews
  for select to anon
  using (exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.visibility = 'public'
      and p.status = 'completed'
  ));
create policy "lecturer reviews select allowed" on public.lecturer_project_reviews
  for select to authenticated
  using (
    public.has_accepted_invite(project_id, null)
    or exists (
      select 1 from public.projects p
      where p.id = project_id
        and (
          p.user_id = auth.uid()
          or (p.visibility = 'public' and p.status = 'completed')
        )
    )
  );
create policy "lecturer reviews insert own" on public.lecturer_project_reviews
  for insert to authenticated with check (lecturer_id = auth.uid());
create policy "lecturer reviews update own" on public.lecturer_project_reviews
  for update to authenticated
  using (lecturer_id = auth.uid()) with check (lecturer_id = auth.uid());
create policy "lecturer reviews delete own" on public.lecturer_project_reviews
  for delete to authenticated using (lecturer_id = auth.uid());

-- anonymous_profile_comments cố ý không có policy đọc/ghi trực tiếp.

drop policy if exists "portfolios select own" on public.portfolios;
create policy "portfolios select own" on public.portfolios
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "portfolio projects select own" on public.portfolio_projects;
create policy "portfolio projects select own" on public.portfolio_projects
  for select to authenticated using (portfolio_user_id = auth.uid());

drop policy if exists "notifications select own" on public.user_notifications;
create policy "notifications select own" on public.user_notifications
  for select to authenticated using (user_id = auth.uid());

-- Bật Realtime cho thông báo; kiểm tra trước để schema chạy lại không lỗi trùng.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public' and tablename = 'user_notifications'
    ) then
    alter publication supabase_realtime add table public.user_notifications;
  end if;
end $$;

-- ============================================================
-- 6. RPC công khai và RPC sau đăng nhập
-- ============================================================
-- Đổi kiểu trả về để thêm avatar_url nên bỏ hàm cũ trước khi tạo lại.
drop function if exists public.search_public_profiles(text);
create function public.search_public_profiles(p_search_text text)
returns table (id uuid, display_name text, avatar_url text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  -- Tìm hồ sơ là chức năng sau đăng nhập. Khách vẫn mở trực tiếp
  -- được hồ sơ công khai bằng link #/profile/<user-id>.
  if auth.uid() is null then
    raise exception 'Đăng nhập để tìm hồ sơ sinh viên.';
  end if;

  return query
  select p.id, p.display_name, p.avatar_url
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.account_type = 'student'
    and char_length(btrim(coalesce(p_search_text, ''))) >= 2
    and position(
      lower(btrim(p_search_text)) in lower(coalesce(p.display_name, ''))
    ) > 0
  order by p.display_name
  limit 20;
end;
$$;

create or replace function public.get_public_profile(p_user_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  profile_row public.profiles%rowtype;
  project_list jsonb;
  score_list jsonb;
begin
  select p.* into profile_row
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.id = p_user_id and p.account_type = 'student';
  if not found then
    return null;
  end if;

  select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc), '[]'::jsonb)
  into project_list
  from public.projects p
  where p.user_id = p_user_id
    and p.visibility = 'public'
    and p.status = 'completed';

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'skill', s.skill,
      'score', s.score,
      'level', s.level
    )
  ), '[]'::jsonb)
  into score_list
  from public.user_skill_scores(p_user_id) s;

  return jsonb_build_object(
    'profile', jsonb_build_object(
      'id', profile_row.id,
      'display_name', profile_row.display_name,
      'github_url', profile_row.github_url,
      'linkedin_url', profile_row.linkedin_url,
      'portfolio_url', profile_row.portfolio_url,
      'avatar_url', profile_row.avatar_url
    ),
    'skill_scores', score_list,
    'projects', project_list
  );
end;
$$;

create or replace function public.get_project_detail(p_project_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  project_row public.projects%rowtype;
  owner_row public.profiles%rowtype;
  evidence_list jsonb;
  review_list jsonb;
  my_role text;
  is_owner boolean;
  can_scoreboard boolean;
  can_grade boolean;
  can_review boolean;
  lecturer_is_verified boolean;
begin
  select * into project_row
  from public.projects p
  where p.id = p_project_id;
  if not found or not public.can_access_project(p_project_id) then
    return null;
  end if;

  select * into owner_row
  from public.profiles p
  where p.id = project_row.user_id;

  select i.invited_role into my_role
  from public.project_invites i
  where i.project_id = p_project_id
    and i.invitee_id = auth.uid()
    and i.status = 'accepted'
  limit 1;

  is_owner := auth.uid() is not null and auth.uid() = project_row.user_id;
  can_scoreboard := is_owner or my_role is not null;
  lecturer_is_verified := public.is_verified_lecturer();
  can_grade := my_role = 'member'
    or (my_role = 'lecturer' and lecturer_is_verified);
  can_review := my_role = 'lecturer' and lecturer_is_verified;

  select coalesce(jsonb_agg(
    item || jsonb_build_object(
      'final_score', public.evidence_final_score(project_row.id, item)
    )
    order by ord
  ), '[]'::jsonb)
  into evidence_list
  from jsonb_array_elements(
    case
      when jsonb_typeof(project_row.evidence) = 'array' then project_row.evidence
      else '[]'::jsonb
    end
  ) with ordinality as e(item, ord);

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', r.id,
      'lecturer_id', r.lecturer_id,
      'lecturer_name', p.display_name,
      'level', r.level,
      'comment', r.comment,
      'created_at', r.created_at,
      'updated_at', r.updated_at
    )
    order by r.updated_at desc
  ), '[]'::jsonb)
  into review_list
  from public.lecturer_project_reviews r
  join public.profiles p on p.id = r.lecturer_id
  where r.project_id = p_project_id;

  return jsonb_build_object(
    'project', to_jsonb(project_row),
    'owner', jsonb_build_object(
      'id', owner_row.id,
      'display_name', owner_row.display_name,
      'github_url', owner_row.github_url,
      'linkedin_url', owner_row.linkedin_url,
      'portfolio_url', owner_row.portfolio_url,
      'avatar_url', owner_row.avatar_url
    ),
    'evidence', evidence_list,
    'overall_reviews', review_list,
    'is_owner', is_owner,
    'my_invite_role', my_role,
    'can_view_scoreboard', can_scoreboard,
    'can_grade', can_grade,
    'can_overall_review', can_review,
    'lecturer_verified', lecturer_is_verified
  );
end;
$$;

create or replace function public.get_evidence_scoreboard(p_project_id uuid)
returns table (
  evidence_id uuid,
  evaluator_id uuid,
  evaluator_name text,
  evaluator_role text,
  score int,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để xem bảng chấm.';
  end if;
  if not (
    public.has_accepted_invite(p_project_id, null)
    or exists (
      select 1 from public.projects p
      where p.id = p_project_id and p.user_id = auth.uid()
    )
  ) then
    raise exception 'Chỉ chủ đồ án và người được mời đã chấp nhận mới xem được bảng chấm.';
  end if;

  return query
  select
    g.evidence_id,
    g.evaluator_id,
    p.display_name,
    g.evaluator_role,
    g.score,
    g.updated_at
  from public.evidence_grades g
  join public.profiles p on p.id = g.evaluator_id
  join public.project_invites i
    on i.project_id = g.project_id
   and i.invitee_id = g.evaluator_id
   and i.invited_role = g.evaluator_role
   and i.status = 'accepted'
  where g.project_id = p_project_id
    and exists (
      select 1
      from public.projects project_row
      cross join lateral jsonb_array_elements(
        case
          when jsonb_typeof(project_row.evidence) = 'array'
            then project_row.evidence
          else '[]'::jsonb
        end
      ) as e(item)
      where project_row.id = g.project_id
        and item ->> 'id' = g.evidence_id::text
    )
    and (
      g.evaluator_role = 'member'
      or (p.account_type = 'lecturer' and p.lecturer_verified = true)
    )
  order by g.updated_at desc;
end;
$$;

create or replace function public.get_my_evidence_grades()
returns table (
  project_id uuid,
  evidence_id uuid,
  evaluator_id uuid,
  evaluator_role text,
  score int,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để tải điểm chấm.';
  end if;
  return query
  select
    g.project_id,
    g.evidence_id,
    g.evaluator_id,
    g.evaluator_role,
    g.score,
    g.updated_at
  from public.evidence_grades g
  join public.projects project_row
    on project_row.id = g.project_id
   and project_row.user_id = auth.uid()
  join public.profiles p on p.id = g.evaluator_id
  join public.project_invites i
    on i.project_id = g.project_id
   and i.invitee_id = g.evaluator_id
   and i.invited_role = g.evaluator_role
   and i.status = 'accepted'
  where exists (
      select 1
      from jsonb_array_elements(
        case
          when jsonb_typeof(project_row.evidence) = 'array'
            then project_row.evidence
          else '[]'::jsonb
        end
      ) as e(item)
      where item ->> 'id' = g.evidence_id::text
    )
    and (
      g.evaluator_role = 'member'
      or (p.account_type = 'lecturer' and p.lecturer_verified = true)
    );
end;
$$;

create or replace function public.get_my_invites()
returns table (
  id uuid,
  project_id uuid,
  project_name text,
  owner_id uuid,
  owner_name text,
  invited_email text,
  invited_role text,
  inviter_id uuid,
  invitee_id uuid,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để xem lời mời.';
  end if;
  return query
  select
    i.id,
    i.project_id,
    p.name,
    p.user_id,
    owner_profile.display_name,
    i.invited_email,
    i.invited_role,
    i.inviter_id,
    i.invitee_id,
    i.status,
    i.created_at,
    i.updated_at
  from public.project_invites i
  join public.projects p on p.id = i.project_id
  join public.profiles owner_profile on owner_profile.id = p.user_id
  where i.invitee_id = auth.uid()
     or lower(i.invited_email) = public.current_email()
  order by i.created_at desc;
end;
$$;

create or replace function public.get_project_invites(p_project_id uuid)
returns table (
  id uuid,
  project_id uuid,
  invited_email text,
  invited_role text,
  inviter_id uuid,
  invitee_id uuid,
  status text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.user_id = auth.uid()
  ) then
    raise exception 'Chỉ chủ đồ án mới xem được lời mời của đồ án.';
  end if;
  return query
  select
    i.id,
    i.project_id,
    i.invited_email,
    i.invited_role,
    i.inviter_id,
    i.invitee_id,
    i.status,
    i.created_at,
    i.updated_at
  from public.project_invites i
  where i.project_id = p_project_id
  order by i.created_at desc;
end;
$$;

create or replace function public.create_project_invite(
  p_project_id uuid,
  p_invited_email text,
  p_invited_role text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_email text := lower(btrim(coalesce(p_invited_email, '')));
  owner_email text;
  new_invite_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để mời thành viên.';
  end if;
  if p_invited_role not in ('member', 'lecturer') then
    raise exception 'Vai trò được mời không hợp lệ.';
  end if;
  if clean_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Email người được mời không hợp lệ.';
  end if;
  if not exists (
    select 1 from public.projects p
    where p.id = p_project_id and p.user_id = auth.uid()
  ) then
    raise exception 'Chỉ chủ đồ án mới gửi được lời mời.';
  end if;

  select lower(coalesce(p.email, '')) into owner_email
  from public.profiles p
  where p.id = auth.uid();
  if clean_email = owner_email then
    raise exception 'Không cần mời chính mình vào đồ án.';
  end if;
  if exists (
    select 1 from public.project_invites i
    where i.project_id = p_project_id
      and lower(i.invited_email) = clean_email
      and i.status in ('pending', 'accepted')
  ) then
    raise exception 'Email này đã có lời mời đang chờ hoặc đã chấp nhận.';
  end if;

  insert into public.project_invites (
    project_id, invited_email, invited_role, inviter_id, status
  ) values (
    p_project_id, clean_email, p_invited_role, auth.uid(), 'pending'
  )
  returning id into new_invite_id;
  return new_invite_id;
end;
$$;

create or replace function public.respond_project_invite(
  p_invite_id uuid,
  p_accept boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  invite_row public.project_invites%rowtype;
  my_account_type text;
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để trả lời lời mời.';
  end if;
  select * into invite_row
  from public.project_invites i
  where i.id = p_invite_id
  for update;
  if not found then
    raise exception 'Không tìm thấy lời mời.';
  end if;
  if invite_row.status <> 'pending' then
    raise exception 'Lời mời này không còn đang chờ.';
  end if;
  if lower(invite_row.invited_email) <> public.current_email() then
    raise exception 'Bạn phải đăng nhập đúng email được mời.';
  end if;

  select p.account_type into my_account_type
  from public.profiles p
  where p.id = auth.uid();

  -- Chỉ kiểm tra loại tài khoản khi chấp nhận. Thiếu hồ sơ thì
  -- my_account_type là NULL; IS DISTINCT FROM chặn được cả NULL,
  -- không để tài khoản chưa có hồ sơ nhận quyền vào đồ án Riêng tư.
  if p_accept then
    if my_account_type is null then
      raise exception 'Hãy tạo hồ sơ Spider Web trước khi chấp nhận lời mời.';
    end if;
    if invite_row.invited_role = 'member'
      and my_account_type is distinct from 'student' then
      raise exception 'Lời mời thành viên chỉ dành cho tài khoản sinh viên.';
    end if;
    if invite_row.invited_role = 'lecturer'
      and my_account_type is distinct from 'lecturer' then
      raise exception 'Lời mời giảng viên chỉ dành cho tài khoản giảng viên.';
    end if;
  end if;

  update public.project_invites
  set status = case when p_accept then 'accepted' else 'rejected' end,
      invitee_id = auth.uid(),
      updated_at = now()
  where id = p_invite_id;
end;
$$;

create or replace function public.revoke_project_invite(p_invite_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.project_invites i
    join public.projects p on p.id = i.project_id
    where i.id = p_invite_id
      and p.user_id = auth.uid()
      and i.status in ('pending', 'accepted')
  ) then
    raise exception 'Chỉ chủ đồ án mới thu hồi được lời mời đang chờ hoặc đã chấp nhận.';
  end if;
  update public.project_invites
  set status = 'revoked', updated_at = now()
  where id = p_invite_id;
end;
$$;

create or replace function public.get_anonymous_profile_comments(
  p_target_user_id uuid
)
returns table (
  id uuid,
  comment text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để xem bình luận ẩn danh.';
  end if;
  if p_target_user_id is null then
    raise exception 'Thiếu hồ sơ cần xem bình luận.';
  end if;
  return query
  select c.id, c.comment, c.created_at, c.updated_at
  from public.anonymous_profile_comments c
  where c.target_user_id = p_target_user_id
  order by c.updated_at desc;
end;
$$;

create or replace function public.get_my_anonymous_profile_comment(
  p_target_user_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  my_comment text;
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để xem bình luận của mình.';
  end if;
  select c.comment into my_comment
  from public.anonymous_profile_comments c
  where c.writer_id = auth.uid()
    and c.target_user_id = p_target_user_id;
  if my_comment is null then
    return null;
  end if;
  return jsonb_build_object('comment', my_comment);
end;
$$;

create or replace function public.upsert_anonymous_profile_comment(
  p_target_user_id uuid,
  p_comment text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  clean_comment text := btrim(coalesce(p_comment, ''));
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để viết bình luận ẩn danh.';
  end if;
  if p_target_user_id = auth.uid() then
    raise exception 'Không tự bình luận ẩn danh cho chính mình.';
  end if;
  if clean_comment = '' or char_length(clean_comment) > 1000 then
    raise exception 'Bình luận ẩn danh cần từ 1 đến 1000 ký tự.';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_target_user_id and p.account_type = 'student'
  ) then
    raise exception 'Không tìm thấy hồ sơ sinh viên cần bình luận.';
  end if;
  -- Chỉ người đã thật sự chấm minh chứng hoặc đánh giá tổng thể
  -- một đồ án của người nhận mới viết được bình luận này.
  if not exists (
    select 1
    from public.evidence_grades g
    join public.projects p on p.id = g.project_id
    where p.user_id = p_target_user_id
      and g.evaluator_id = auth.uid()
    union all
    select 1
    from public.lecturer_project_reviews r
    join public.projects p on p.id = r.project_id
    where p.user_id = p_target_user_id
      and r.lecturer_id = auth.uid()
  ) then
    raise exception 'Chỉ người đã đánh giá đồ án của sinh viên này mới để lại bình luận ẩn danh được.';
  end if;

  insert into public.anonymous_profile_comments (
    writer_id, target_user_id, comment
  ) values (
    auth.uid(), p_target_user_id, clean_comment
  )
  on conflict (writer_id, target_user_id)
  do update set comment = excluded.comment, updated_at = now();
end;
$$;

create or replace function public.ensure_my_portfolio()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_code text;
  new_code text;
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để tạo portfolio.';
  end if;
  select p.share_code into existing_code
  from public.portfolios p
  where p.user_id = auth.uid();
  if existing_code is not null then
    return existing_code;
  end if;

  loop
    new_code := substr(md5(gen_random_uuid()::text), 1, 16);
    begin
      insert into public.portfolios (user_id, share_code)
      values (auth.uid(), new_code);
      return new_code;
    exception when unique_violation then
      select p.share_code into existing_code
      from public.portfolios p
      where p.user_id = auth.uid();
      if existing_code is not null then
        return existing_code;
      end if;
    end;
  end loop;
end;
$$;

create or replace function public.get_my_portfolio()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  portfolio_row public.portfolios%rowtype;
  selected_ids jsonb;
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để xem portfolio của mình.';
  end if;
  select * into portfolio_row
  from public.portfolios p
  where p.user_id = auth.uid();
  if not found then
    return null;
  end if;
  select coalesce(jsonb_agg(pp.project_id), '[]'::jsonb)
  into selected_ids
  from public.portfolio_projects pp
  where pp.portfolio_user_id = auth.uid();
  return jsonb_build_object(
    'share_code', portfolio_row.share_code,
    'selected_project_ids', selected_ids
  );
end;
$$;

create or replace function public.save_my_portfolio(p_project_ids uuid[])
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  share_code text;
begin
  if auth.uid() is null then
    raise exception 'Đăng nhập để lưu portfolio.';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.account_type = 'student'
  ) then
    raise exception 'Chỉ tài khoản sinh viên mới có portfolio đồ án.';
  end if;

  share_code := public.ensure_my_portfolio();
  delete from public.portfolio_projects
  where portfolio_user_id = auth.uid();

  insert into public.portfolio_projects (portfolio_user_id, project_id)
  select distinct auth.uid(), p.id
  from unnest(coalesce(p_project_ids, '{}'::uuid[])) as chosen(project_id)
  join public.projects p on p.id = chosen.project_id
  where p.user_id = auth.uid()
    and p.visibility = 'public'
    and p.status = 'completed';

  update public.portfolios
  set updated_at = now()
  where user_id = auth.uid();
  return share_code;
end;
$$;

create or replace function public.get_portfolio(p_share_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  owner_row public.profiles%rowtype;
  project_list jsonb;
begin
  select owner_profile.* into owner_row
  from public.portfolios portfolio_row
  join public.profiles owner_profile on owner_profile.id = portfolio_row.user_id
  where portfolio_row.share_code = btrim(coalesce(p_share_code, ''))
    and owner_profile.account_type = 'student';
  if not found then
    return null;
  end if;

  -- Không lưu bản sao đồ án: mỗi lần mở link đều lọc lại trạng thái hiện tại.
  select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc), '[]'::jsonb)
  into project_list
  from public.portfolio_projects pp
  join public.projects p on p.id = pp.project_id
  where pp.portfolio_user_id = owner_row.id
    and p.user_id = owner_row.id
    and p.visibility = 'public'
    and p.status = 'completed';

  return jsonb_build_object(
    'owner', jsonb_build_object(
      'id', owner_row.id,
      'display_name', owner_row.display_name,
      'github_url', owner_row.github_url,
      'linkedin_url', owner_row.linkedin_url,
      'portfolio_url', owner_row.portfolio_url,
      'avatar_url', owner_row.avatar_url
    ),
    'projects', project_list
  );
end;
$$;

-- Quản trị viên: danh sách và duyệt giảng viên chỉ qua RPC có kiểm quyền.
create or replace function public.admin_list_pending_lecturers()
returns table (
  id uuid, email text, display_name text, school_name text,
  lecturer_code text, lecturer_verification_status text, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên mới được xem danh sách.'; end if;
  return query
  select p.id, p.email, p.display_name, p.school_name, p.lecturer_code,
    p.lecturer_verification_status, p.created_at
  from public.profiles p
  where p.account_type = 'lecturer' and p.lecturer_verified = false
    and p.lecturer_verification_status = 'pending'
  order by p.created_at asc;
end;
$$;

create or replace function public.admin_review_lecturer(p_lecturer_id uuid, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Chỉ quản trị viên mới được duyệt giảng viên.'; end if;
  update public.profiles
  set lecturer_verified = p_approve,
      lecturer_verification_status = case when p_approve then 'approved' else 'rejected' end
  where id = p_lecturer_id and account_type = 'lecturer'
    and lecturer_verification_status = 'pending';
  if not found then raise exception 'Không tìm thấy yêu cầu đang chờ hoặc yêu cầu đã được xử lý.'; end if;
end;
$$;

create or replace function public.get_my_notifications()
returns table (id uuid, type text, title text, body text, project_id uuid, is_read boolean, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Đăng nhập để xem thông báo.'; end if;
  return query select n.id, n.type, n.title, n.body, n.project_id, n.is_read, n.created_at
  from public.user_notifications n where n.user_id = auth.uid()
  order by n.created_at desc limit 100;
end;
$$;

create or replace function public.mark_notification_read(p_notification_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Đăng nhập để cập nhật thông báo.'; end if;
  update public.user_notifications set is_read = true
  where id = p_notification_id and user_id = auth.uid();
end;
$$;

-- Edge Function dùng RPC này để lấy nội dung email; chỉ chủ lời mời được đọc.
create or replace function public.get_invite_email_payload(p_invite_id uuid)
returns table (invited_email text, invited_role text, project_name text, inviter_name text)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Cần đăng nhập.'; end if;
  return query
  select i.invited_email, i.invited_role, p.name, coalesce(owner_profile.display_name, 'Một thành viên Spider Web')
  from public.project_invites i
  join public.projects p on p.id = i.project_id
  join public.profiles owner_profile on owner_profile.id = i.inviter_id
  where i.id = p_invite_id and i.inviter_id = auth.uid() and i.status = 'pending';
  if not found then raise exception 'Không tìm thấy lời mời đang chờ do bạn tạo.'; end if;
end;
$$;

-- ============================================================
-- 7. Quyền chạy hàm: chỉ mở đúng hàm cần mở
-- ============================================================
revoke all on function public.current_email() from public, anon, authenticated;
revoke all on function public.is_verified_lecturer() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon, authenticated;
revoke all on function public.has_accepted_invite(uuid, text) from public, anon, authenticated;
revoke all on function public.can_access_project(uuid) from public, anon, authenticated;
revoke all on function public.is_valid_evidence_url(text) from public, anon, authenticated;
revoke all on function public.normalize_evidence_url(text) from public, anon, authenticated;
revoke all on function public.is_valid_evidence(jsonb) from public, anon, authenticated;
revoke all on function public.evidence_final_score(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.user_skill_scores(uuid) from public, anon, authenticated;
revoke all on function public.guard_profile() from public, anon, authenticated;
revoke all on function public.validate_project() from public, anon, authenticated;
revoke all on function public.guard_evidence_grade() from public, anon, authenticated;
revoke all on function public.guard_lecturer_review() from public, anon, authenticated;
revoke all on function public.cleanup_removed_evidence_grades() from public, anon, authenticated;
revoke all on function public.touch_updated_at() from public, anon, authenticated;
revoke all on function public.notify_new_project_invite() from public, anon, authenticated;
revoke all on function public.notify_pending_invites_for_profile() from public, anon, authenticated;
revoke all on function public.notify_project_grade() from public, anon, authenticated;
revoke all on function public.notify_lecturer_review() from public, anon, authenticated;

-- Policy RLS của người đã đăng nhập cần gọi hai hàm kiểm tra này.
grant execute on function public.current_email() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.has_accepted_invite(uuid, text) to authenticated;

revoke all on function public.search_public_profiles(text) from public, anon, authenticated;
revoke all on function public.get_public_profile(uuid) from public, anon, authenticated;
revoke all on function public.get_project_detail(uuid) from public, anon, authenticated;
revoke all on function public.get_portfolio(text) from public, anon, authenticated;
grant execute on function public.search_public_profiles(text) to authenticated;
grant execute on function public.get_public_profile(uuid) to anon, authenticated;
grant execute on function public.get_project_detail(uuid) to anon, authenticated;
grant execute on function public.get_portfolio(text) to anon, authenticated;

revoke all on function public.get_evidence_scoreboard(uuid) from public, anon, authenticated;
revoke all on function public.get_my_evidence_grades() from public, anon, authenticated;
revoke all on function public.get_my_invites() from public, anon, authenticated;
revoke all on function public.get_project_invites(uuid) from public, anon, authenticated;
revoke all on function public.create_project_invite(uuid, text, text) from public, anon, authenticated;
revoke all on function public.respond_project_invite(uuid, boolean) from public, anon, authenticated;
revoke all on function public.revoke_project_invite(uuid) from public, anon, authenticated;
revoke all on function public.get_anonymous_profile_comments(uuid) from public, anon, authenticated;
revoke all on function public.get_my_anonymous_profile_comment(uuid) from public, anon, authenticated;
revoke all on function public.upsert_anonymous_profile_comment(uuid, text) from public, anon, authenticated;
revoke all on function public.ensure_my_portfolio() from public, anon, authenticated;
revoke all on function public.get_my_portfolio() from public, anon, authenticated;
revoke all on function public.save_my_portfolio(uuid[]) from public, anon, authenticated;

grant execute on function public.get_evidence_scoreboard(uuid) to authenticated;
grant execute on function public.get_my_evidence_grades() to authenticated;
grant execute on function public.get_my_invites() to authenticated;
grant execute on function public.get_project_invites(uuid) to authenticated;
grant execute on function public.create_project_invite(uuid, text, text) to authenticated;
grant execute on function public.respond_project_invite(uuid, boolean) to authenticated;
grant execute on function public.revoke_project_invite(uuid) to authenticated;
grant execute on function public.get_anonymous_profile_comments(uuid) to authenticated;
grant execute on function public.get_my_anonymous_profile_comment(uuid) to authenticated;
grant execute on function public.upsert_anonymous_profile_comment(uuid, text) to authenticated;
grant execute on function public.get_my_portfolio() to authenticated;
grant execute on function public.save_my_portfolio(uuid[]) to authenticated;
-- ensure_my_portfolio chỉ được save_my_portfolio gọi ở phía server.
revoke all on function public.admin_list_pending_lecturers() from public, anon, authenticated;
revoke all on function public.admin_review_lecturer(uuid, boolean) from public, anon, authenticated;
revoke all on function public.get_my_notifications() from public, anon, authenticated;
revoke all on function public.mark_notification_read(uuid) from public, anon, authenticated;
revoke all on function public.get_invite_email_payload(uuid) from public, anon, authenticated;
grant execute on function public.admin_list_pending_lecturers() to authenticated;
grant execute on function public.admin_review_lecturer(uuid, boolean) to authenticated;
grant execute on function public.get_my_notifications() to authenticated;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.get_invite_email_payload(uuid) to authenticated;
