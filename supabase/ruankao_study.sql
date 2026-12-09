-- ============================================================
-- 软考学习打卡（/ruankao）：目标设置、每日打卡、计划任务完成状态
-- 使用方法：在 Supabase SQL Editor 执行本文件一次；重复执行不会重复建策略。
-- 隐私：三张表都只授权 authenticated，且 RLS 按 auth.uid() 隔离用户数据。
-- ============================================================

create table if not exists ruankao_settings (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  exam_date date not null default '2027-05-22',
  daily_goal_minutes integer not null default 120
    check (daily_goal_minutes between 15 and 720),
  updated_at timestamptz not null default now()
);

alter table ruankao_settings enable row level security;

drop policy if exists "Users manage own ruankao settings" on ruankao_settings;
create policy "Users manage own ruankao settings"
  on ruankao_settings for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.ruankao_settings to authenticated;
grant select, insert, update, delete on public.ruankao_settings to service_role;

-- 每个用户每天只有一条记录；前端按 user_id + checkin_date upsert，可补卡和修改。
create table if not exists ruankao_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  checkin_date date not null,
  minutes integer not null check (minutes between 1 and 1440),
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ruankao_checkins_user_date_unique unique (user_id, checkin_date)
);

create index if not exists ruankao_checkins_user_date_idx
  on ruankao_checkins (user_id, checkin_date desc);

alter table ruankao_checkins enable row level security;

drop policy if exists "Users manage own ruankao checkins" on ruankao_checkins;
create policy "Users manage own ruankao checkins"
  on ruankao_checkins for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.ruankao_checkins to authenticated;
grant select, insert, update, delete on public.ruankao_checkins to service_role;

-- 学习计划正文保存在前端 src/lib/ruankao.ts，云端只保存任务 id 的完成状态。
create table if not exists ruankao_task_completions (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  task_id text not null,
  completed_at timestamptz not null default now(),
  primary key (user_id, task_id)
);

alter table ruankao_task_completions enable row level security;

drop policy if exists "Users manage own ruankao task completions" on ruankao_task_completions;
create policy "Users manage own ruankao task completions"
  on ruankao_task_completions for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update, delete on public.ruankao_task_completions to authenticated;
grant select, insert, update, delete on public.ruankao_task_completions to service_role;
