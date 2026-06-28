-- DataMine Studio Pro v1
-- Generic production schema for Supabase Auth + Postgres + RLS.
-- Run this in Supabase SQL Editor before deploying to Vercel.
-- v1.0.1 fix: create profiles table before helper policy function public.is_admin().

create extension if not exists pgcrypto;

-- ---------- ENUMS ----------
do $$ begin
  create type public.user_role as enum ('super_admin', 'admin_platform', 'data_admin', 'model_admin', 'viewer', 'member');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_status as enum ('draft', 'active', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.dataset_status as enum ('uploaded', 'processed', 'failed', 'archived', 'deleted');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.job_status as enum ('queued', 'running', 'success', 'failed', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.evaluation_mode as enum ('split', 'kfold', 'training');
exception when duplicate_object then null; end $$;

-- ---------- HELPERS ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- PROFILES ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  role public.user_role not null default 'member',
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('super_admin', 'admin_platform', 'data_admin', 'model_admin')
      and is_active = true
  );
$$;

drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin"
on public.profiles for select
using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self"
on public.profiles for insert
with check (id = auth.uid());

drop policy if exists "profiles_update_self_limited_or_admin" on public.profiles;
create policy "profiles_update_self_limited_or_admin"
on public.profiles for update
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

-- ---------- AUTH USER -> PROFILE AUTO SYNC ----------
-- Membuat profile otomatis saat user daftar lewat Supabase Auth.
-- Ini mencegah signup gagal ketika email confirmation aktif dan client belum punya session.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1), 'User'),
    'member'
  )
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name),
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ---------- PROJECTS ----------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  description text,
  status public.project_status not null default 'active',
  tags text[] not null default '{}',
  settings_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_owner_idx on public.projects(owner_id);

drop trigger if exists projects_set_updated_at on public.projects;
create trigger projects_set_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

alter table public.projects enable row level security;

drop policy if exists "projects_owner_or_admin_select" on public.projects;
create policy "projects_owner_or_admin_select"
on public.projects for select
using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "projects_owner_insert" on public.projects;
create policy "projects_owner_insert"
on public.projects for insert
with check (owner_id = auth.uid());

drop policy if exists "projects_owner_or_admin_update" on public.projects;
create policy "projects_owner_or_admin_update"
on public.projects for update
using (owner_id = auth.uid() or public.is_admin())
with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "projects_owner_or_admin_delete" on public.projects;
create policy "projects_owner_or_admin_delete"
on public.projects for delete
using (owner_id = auth.uid() or public.is_admin());

-- ---------- DATASETS ----------
create table if not exists public.datasets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  name text not null,
  original_filename text not null,
  file_path text,
  file_type text,
  file_size_bytes bigint,
  row_count integer not null default 0,
  column_count integer not null default 0,
  quality_score integer,
  profile_json jsonb not null default '{}'::jsonb,
  cleaning_recipe_json jsonb not null default '[]'::jsonb,
  status public.dataset_status not null default 'uploaded',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists datasets_owner_idx on public.datasets(owner_id);
create index if not exists datasets_project_idx on public.datasets(project_id);

drop trigger if exists datasets_set_updated_at on public.datasets;
create trigger datasets_set_updated_at
before update on public.datasets
for each row execute function public.set_updated_at();

alter table public.datasets enable row level security;

drop policy if exists "datasets_owner_or_admin_select" on public.datasets;
create policy "datasets_owner_or_admin_select"
on public.datasets for select
using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "datasets_owner_insert" on public.datasets;
create policy "datasets_owner_insert"
on public.datasets for insert
with check (owner_id = auth.uid());

drop policy if exists "datasets_owner_or_admin_update" on public.datasets;
create policy "datasets_owner_or_admin_update"
on public.datasets for update
using (owner_id = auth.uid() or public.is_admin())
with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "datasets_owner_or_admin_delete" on public.datasets;
create policy "datasets_owner_or_admin_delete"
on public.datasets for delete
using (owner_id = auth.uid() or public.is_admin());

-- ---------- DATASET COLUMNS ----------
create table if not exists public.dataset_columns (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  column_name text not null,
  data_type text not null,
  inferred_type text,
  missing_count integer not null default 0,
  unique_count integer not null default 0,
  is_target_candidate boolean not null default false,
  is_identifier boolean not null default false,
  stats_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(dataset_id, column_name)
);

create index if not exists dataset_columns_dataset_idx on public.dataset_columns(dataset_id);

alter table public.dataset_columns enable row level security;

drop policy if exists "dataset_columns_owner_or_admin_select" on public.dataset_columns;
create policy "dataset_columns_owner_or_admin_select"
on public.dataset_columns for select
using (exists (select 1 from public.datasets d where d.id = dataset_id and (d.owner_id = auth.uid() or public.is_admin())));

drop policy if exists "dataset_columns_owner_insert" on public.dataset_columns;
create policy "dataset_columns_owner_insert"
on public.dataset_columns for insert
with check (exists (select 1 from public.datasets d where d.id = dataset_id and d.owner_id = auth.uid()));

drop policy if exists "dataset_columns_owner_or_admin_update" on public.dataset_columns;
create policy "dataset_columns_owner_or_admin_update"
on public.dataset_columns for update
using (exists (select 1 from public.datasets d where d.id = dataset_id and (d.owner_id = auth.uid() or public.is_admin())));

drop policy if exists "dataset_columns_owner_or_admin_delete" on public.dataset_columns;
create policy "dataset_columns_owner_or_admin_delete"
on public.dataset_columns for delete
using (exists (select 1 from public.datasets d where d.id = dataset_id and (d.owner_id = auth.uid() or public.is_admin())));

-- ---------- DATASET ROWS ----------
create table if not exists public.dataset_rows (
  id uuid primary key default gen_random_uuid(),
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  row_index integer not null,
  data_json jsonb not null,
  created_at timestamptz not null default now(),
  unique(dataset_id, row_index)
);

create index if not exists dataset_rows_dataset_idx on public.dataset_rows(dataset_id);
create index if not exists dataset_rows_json_gin on public.dataset_rows using gin(data_json);

alter table public.dataset_rows enable row level security;

drop policy if exists "dataset_rows_owner_or_admin_select" on public.dataset_rows;
create policy "dataset_rows_owner_or_admin_select"
on public.dataset_rows for select
using (exists (select 1 from public.datasets d where d.id = dataset_id and (d.owner_id = auth.uid() or public.is_admin())));

drop policy if exists "dataset_rows_owner_insert" on public.dataset_rows;
create policy "dataset_rows_owner_insert"
on public.dataset_rows for insert
with check (exists (select 1 from public.datasets d where d.id = dataset_id and d.owner_id = auth.uid()));

drop policy if exists "dataset_rows_owner_or_admin_update" on public.dataset_rows;
create policy "dataset_rows_owner_or_admin_update"
on public.dataset_rows for update
using (exists (select 1 from public.datasets d where d.id = dataset_id and (d.owner_id = auth.uid() or public.is_admin())));

drop policy if exists "dataset_rows_owner_or_admin_delete" on public.dataset_rows;
create policy "dataset_rows_owner_or_admin_delete"
on public.dataset_rows for delete
using (exists (select 1 from public.datasets d where d.id = dataset_id and (d.owner_id = auth.uid() or public.is_admin())));

-- ---------- ANALYSIS JOBS ----------
create table if not exists public.analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  dataset_id uuid references public.datasets(id) on delete set null,
  target_column text not null,
  selected_features text[] not null default '{}',
  algorithms text[] not null default '{}',
  evaluation_mode public.evaluation_mode not null default 'kfold',
  evaluation_config jsonb not null default '{}'::jsonb,
  status public.job_status not null default 'queued',
  best_algorithm text,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists analysis_jobs_owner_idx on public.analysis_jobs(owner_id);
create index if not exists analysis_jobs_dataset_idx on public.analysis_jobs(dataset_id);

drop trigger if exists analysis_jobs_set_updated_at on public.analysis_jobs;
create trigger analysis_jobs_set_updated_at
before update on public.analysis_jobs
for each row execute function public.set_updated_at();

alter table public.analysis_jobs enable row level security;

drop policy if exists "analysis_jobs_owner_or_admin_select" on public.analysis_jobs;
create policy "analysis_jobs_owner_or_admin_select"
on public.analysis_jobs for select
using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "analysis_jobs_owner_insert" on public.analysis_jobs;
create policy "analysis_jobs_owner_insert"
on public.analysis_jobs for insert
with check (owner_id = auth.uid());

drop policy if exists "analysis_jobs_owner_or_admin_update" on public.analysis_jobs;
create policy "analysis_jobs_owner_or_admin_update"
on public.analysis_jobs for update
using (owner_id = auth.uid() or public.is_admin())
with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "analysis_jobs_owner_or_admin_delete" on public.analysis_jobs;
create policy "analysis_jobs_owner_or_admin_delete"
on public.analysis_jobs for delete
using (owner_id = auth.uid() or public.is_admin());

-- ---------- MODEL RESULTS / REGISTRY ----------
create table if not exists public.model_results (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.analysis_jobs(id) on delete cascade,
  algorithm text not null,
  accuracy double precision not null default 0,
  precision double precision not null default 0,
  recall double precision not null default 0,
  f1_score double precision not null default 0,
  training_rows integer,
  testing_rows integer,
  duration_ms integer,
  confusion_matrix_json jsonb not null default '[]'::jsonb,
  feature_importance_json jsonb not null default '{}'::jsonb,
  parameters_json jsonb not null default '{}'::jsonb,
  is_best boolean not null default false,
  status text not null default 'ready',
  created_at timestamptz not null default now()
);

create index if not exists model_results_job_idx on public.model_results(job_id);

alter table public.model_results enable row level security;

drop policy if exists "model_results_owner_or_admin_select" on public.model_results;
create policy "model_results_owner_or_admin_select"
on public.model_results for select
using (exists (select 1 from public.analysis_jobs j where j.id = job_id and (j.owner_id = auth.uid() or public.is_admin())));

drop policy if exists "model_results_owner_insert" on public.model_results;
create policy "model_results_owner_insert"
on public.model_results for insert
with check (exists (select 1 from public.analysis_jobs j where j.id = job_id and j.owner_id = auth.uid()));

drop policy if exists "model_results_owner_or_admin_update" on public.model_results;
create policy "model_results_owner_or_admin_update"
on public.model_results for update
using (exists (select 1 from public.analysis_jobs j where j.id = job_id and (j.owner_id = auth.uid() or public.is_admin())));

drop policy if exists "model_results_owner_or_admin_delete" on public.model_results;
create policy "model_results_owner_or_admin_delete"
on public.model_results for delete
using (exists (select 1 from public.analysis_jobs j where j.id = job_id and (j.owner_id = auth.uid() or public.is_admin())));

-- ---------- PREDICTIONS ----------
create table if not exists public.prediction_histories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  dataset_id uuid references public.datasets(id) on delete set null,
  model_result_id uuid references public.model_results(id) on delete set null,
  input_json jsonb not null default '{}'::jsonb,
  prediction text not null,
  confidence double precision not null default 0,
  probabilities_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists prediction_histories_owner_idx on public.prediction_histories(owner_id);
create index if not exists prediction_histories_dataset_idx on public.prediction_histories(dataset_id);

alter table public.prediction_histories enable row level security;

drop policy if exists "prediction_histories_owner_or_admin_select" on public.prediction_histories;
create policy "prediction_histories_owner_or_admin_select"
on public.prediction_histories for select
using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "prediction_histories_owner_insert" on public.prediction_histories;
create policy "prediction_histories_owner_insert"
on public.prediction_histories for insert
with check (owner_id = auth.uid());

drop policy if exists "prediction_histories_owner_or_admin_delete" on public.prediction_histories;
create policy "prediction_histories_owner_or_admin_delete"
on public.prediction_histories for delete
using (owner_id = auth.uid() or public.is_admin());

-- ---------- REPORTS ----------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  dataset_id uuid references public.datasets(id) on delete set null,
  job_id uuid references public.analysis_jobs(id) on delete set null,
  title text not null,
  report_type text not null default 'analysis',
  file_path text,
  payload_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

drop policy if exists "reports_owner_or_admin_select" on public.reports;
create policy "reports_owner_or_admin_select"
on public.reports for select
using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "reports_owner_insert" on public.reports;
create policy "reports_owner_insert"
on public.reports for insert
with check (owner_id = auth.uid());

drop policy if exists "reports_owner_or_admin_delete" on public.reports;
create policy "reports_owner_or_admin_delete"
on public.reports for delete
using (owner_id = auth.uid() or public.is_admin());

-- ---------- TEMPLATES ----------
create table if not exists public.dataset_templates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Umum',
  description text,
  target_column text,
  feature_columns text[] not null default '{}',
  sample_rows_json jsonb not null default '[]'::jsonb,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.dataset_templates enable row level security;

drop policy if exists "dataset_templates_public_read" on public.dataset_templates;
create policy "dataset_templates_public_read"
on public.dataset_templates for select
using (is_published = true or public.is_admin());

drop policy if exists "dataset_templates_admin_write" on public.dataset_templates;
create policy "dataset_templates_admin_write"
on public.dataset_templates for all
using (public.is_admin())
with check (public.is_admin());

-- ---------- SETTINGS, ERRORS, AUDIT ----------
create table if not exists public.app_settings (
  key text primary key,
  value_json jsonb not null default '{}'::jsonb,
  is_public boolean not null default false,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.app_settings enable row level security;

drop policy if exists "app_settings_public_or_admin_read" on public.app_settings;
create policy "app_settings_public_or_admin_read"
on public.app_settings for select
using (is_public = true or public.is_admin());

drop policy if exists "app_settings_admin_write" on public.app_settings;
create policy "app_settings_admin_write"
on public.app_settings for all
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.error_logs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles(id) on delete set null,
  scope text not null,
  message text not null,
  stack text,
  metadata_json jsonb not null default '{}'::jsonb,
  is_resolved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.error_logs enable row level security;

drop policy if exists "error_logs_owner_or_admin_select" on public.error_logs;
create policy "error_logs_owner_or_admin_select"
on public.error_logs for select
using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "error_logs_owner_insert" on public.error_logs;
create policy "error_logs_owner_insert"
on public.error_logs for insert
with check (owner_id = auth.uid() or public.is_admin());

drop policy if exists "error_logs_admin_update_delete" on public.error_logs;
create policy "error_logs_admin_update_delete"
on public.error_logs for all
using (public.is_admin())
with check (public.is_admin());

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_table text,
  target_id text,
  details_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_actor_idx on public.audit_logs(actor_id);
create index if not exists audit_logs_action_idx on public.audit_logs(action);

alter table public.audit_logs enable row level security;

drop policy if exists "audit_logs_admin_select" on public.audit_logs;
create policy "audit_logs_admin_select"
on public.audit_logs for select
using (public.is_admin() or actor_id = auth.uid());

drop policy if exists "audit_logs_authenticated_insert" on public.audit_logs;
create policy "audit_logs_authenticated_insert"
on public.audit_logs for insert
with check (auth.uid() is not null);

-- ---------- STORAGE BUCKET ----------
-- Create this bucket manually in Supabase Storage if not auto-created by your plan/dashboard:
-- bucket name: datamine-datasets
-- recommended: private bucket. Store uploaded originals and generated reports there.

-- ---------- DEFAULT SETTINGS / TEMPLATES ----------
insert into public.app_settings(key, value_json, is_public)
values
  ('platform', '{"name":"DataMine Studio Pro","default_evaluation":"kfold","default_folds":10,"max_file_mb":25,"max_rows":50000,"max_columns":100}'::jsonb, true),
  ('algorithms', '{"decision-tree":true,"random-forest":true,"naive-bayes":true,"gradient-boosted-tree":true}'::jsonb, true)
on conflict (key) do update set value_json = excluded.value_json, is_public = excluded.is_public, updated_at = now();

insert into public.dataset_templates(title, category, description, target_column, feature_columns, sample_rows_json, is_published)
values
  ('Prediksi Kelulusan Siswa', 'Pendidikan', 'Template klasifikasi sederhana untuk status kelulusan.', 'Status', array['Usia','Nilai_Matematika','Nilai_Bahasa','Kehadiran','Gender'], '[{"Usia":17,"Nilai_Matematika":86,"Nilai_Bahasa":82,"Kehadiran":94,"Gender":"L","Status":"Lulus"}]'::jsonb, true),
  ('Klasifikasi Kelayakan Kredit', 'Keuangan', 'Template umum untuk klasifikasi kelayakan.', 'Kelayakan', array['Umur','Pendapatan','Riwayat_Kredit','Tanggungan'], '[{"Umur":30,"Pendapatan":5500000,"Riwayat_Kredit":"Baik","Tanggungan":2,"Kelayakan":"Layak"}]'::jsonb, true)
on conflict do nothing;
