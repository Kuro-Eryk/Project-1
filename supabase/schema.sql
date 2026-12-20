-- Spider Web — Giai đoạn 1
-- Chạy toàn bộ file này trong Supabase Dashboard > SQL Editor.
-- Sau đó điền VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY vào file .env
-- (xem .env.example). Không dùng service_role key ở frontend.

create extension if not exists pgcrypto;

-- Hồ sơ người dùng, khóa chính trùng id trong auth.users.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null default '',
  github_url text not null default '',
  linkedin_url text not null default '',
  portfolio_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Đồ án của sinh viên. evidence_links lưu mảng JSON [{ "type": "GitHub", "url": "..." }],
-- chỉ lưu link minh chứng, không tải lên/lưu file.
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null default '',
  subject text not null default '',
  description text not null default '',
  main_task text not null default '',
  main_skills text[] not null default '{}'
    check (coalesce(array_length(main_skills, 1), 0) <= 3),
  evidence_links jsonb not null default '[]'::jsonb,
  evidence_history jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'completed')),
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Kết quả mạng nhện: lưu riêng mức hệ thống đề xuất và mức người dùng xác nhận.
create table if not exists public.skill_assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  skill text not null,
  score numeric not null default 0,
  proposed_level int not null default 0 check (proposed_level between 0 and 3),
  confirmed_level int check (confirmed_level between 0 and 3),
  needs_reconfirmation boolean not null default false,
  assessed_at timestamptz not null default now(),
  unique (user_id, skill)
);

-- Bật Row Level Security: mỗi người chỉ xem/sửa dữ liệu của chính mình.
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.skill_assessments enable row level security;

drop policy if exists "profiles: own row" on public.profiles;
create policy "profiles: own row" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

-- Đồ án public ai đăng nhập cũng đọc được; private chỉ chủ; ghi chỉ chủ.
drop policy if exists "projects: own rows" on public.projects;
drop policy if exists "projects: read public or own" on public.projects;
create policy "projects: read public or own" on public.projects
drop policy if exists "projects: write own" on public.projects;
create policy "projects: write own" on public.projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "profiles: read own" on public.profiles;
create policy "profiles: read own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "skill_assessments: own rows" on public.skill_assessments;
create policy "skill_assessments: own rows" on public.skill_assessments
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
