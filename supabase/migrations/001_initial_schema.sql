-- =============================================================================
-- SecureMailScope — Supabase Database Schema
-- Run this in your Supabase SQL Editor
-- =============================================================================

-- Enable required extensions
create extension if not exists "uuid-ossp";

-- =============================================================================
-- TABLES
-- =============================================================================

-- Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null unique,
  name text not null default '',
  email text not null default '',
  organization text,
  created_at timestamptz not null default now()
);

-- Domains
create table if not exists public.domains (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  domain text not null,
  created_at timestamptz not null default now(),
  unique(user_id, domain)
);

-- Assessments
create table if not exists public.assessments (
  id uuid primary key default uuid_generate_v4(),
  domain_id uuid references public.domains(id) on delete cascade not null,
  overall_score integer not null default 0,
  risk_level text not null default 'CRITICAL',
  status text not null default 'PENDING',
  demo_mode boolean not null default false,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

-- Assessment Checks (individual check results)
create table if not exists public.assessment_checks (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references public.assessments(id) on delete cascade not null,
  check_type text not null,
  status text not null,
  score integer not null default 0,
  max_score integer not null default 0,
  details text not null default '',
  technical_details text not null default '',
  recommendation text not null default '',
  raw_result text,
  created_at timestamptz not null default now()
);

-- Findings
create table if not exists public.findings (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references public.assessments(id) on delete cascade not null,
  severity text not null,
  category text not null,
  title text not null,
  description text not null,
  technical_details text not null default '',
  risk text not null default '',
  recommendation text not null,
  status text not null default 'OPEN',
  created_at timestamptz not null default now()
);

-- AI Reports
create table if not exists public.ai_reports (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references public.assessments(id) on delete cascade not null unique,
  summary text not null default '',
  risk_analysis text not null default '',
  recommendations text not null default '',
  created_at timestamptz not null default now()
);

-- Reports (downloadable)
create table if not exists public.reports (
  id uuid primary key default uuid_generate_v4(),
  assessment_id uuid references public.assessments(id) on delete cascade not null,
  file_url text,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- ROW LEVEL SECURITY
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.domains enable row level security;
alter table public.assessments enable row level security;
alter table public.assessment_checks enable row level security;
alter table public.findings enable row level security;
alter table public.ai_reports enable row level security;
alter table public.reports enable row level security;

-- Profiles: users can only access their own profile
create policy "Users can view own profile" on public.profiles
  for select using (auth.uid() = user_id);

create policy "Users can insert own profile" on public.profiles
  for insert with check (auth.uid() = user_id);

create policy "Users can update own profile" on public.profiles
  for update using (auth.uid() = user_id);

-- Domains: users can only access their own domains
create policy "Users can view own domains" on public.domains
  for select using (auth.uid() = user_id);

create policy "Users can insert own domains" on public.domains
  for insert with check (auth.uid() = user_id);

create policy "Users can delete own domains" on public.domains
  for delete using (auth.uid() = user_id);

-- Assessments: users can only access assessments from their domains
create policy "Users can view own assessments" on public.assessments
  for select using (
    exists (
      select 1 from public.domains d
      where d.id = assessments.domain_id
      and d.user_id = auth.uid()
    )
  );

-- Assessment checks: accessible if parent assessment is accessible
create policy "Users can view own assessment checks" on public.assessment_checks
  for select using (
    exists (
      select 1 from public.assessments a
      join public.domains d on d.id = a.domain_id
      where a.id = assessment_checks.assessment_id
      and d.user_id = auth.uid()
    )
  );

-- Findings: accessible if parent assessment is accessible
create policy "Users can view own findings" on public.findings
  for select using (
    exists (
      select 1 from public.assessments a
      join public.domains d on d.id = a.domain_id
      where a.id = findings.assessment_id
      and d.user_id = auth.uid()
    )
  );

-- AI Reports: accessible if parent assessment is accessible
create policy "Users can view own ai_reports" on public.ai_reports
  for select using (
    exists (
      select 1 from public.assessments a
      join public.domains d on d.id = a.domain_id
      where a.id = ai_reports.assessment_id
      and d.user_id = auth.uid()
    )
  );

-- Reports: accessible if parent assessment is accessible
create policy "Users can view own reports" on public.reports
  for select using (
    exists (
      select 1 from public.assessments a
      join public.domains d on d.id = a.domain_id
      where a.id = reports.assessment_id
      and d.user_id = auth.uid()
    )
  );

-- =============================================================================
-- AUTO-CREATE PROFILE ON SIGNUP
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (user_id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.email, '')
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
