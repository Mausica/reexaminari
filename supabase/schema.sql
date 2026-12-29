-- ============================================================================
-- AFAHC Secretariat — Facultatea de Sisteme și Securitate Aeriană
-- Schema PostgreSQL + Row Level Security (RLS) pentru Supabase
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Profiluri utilizatori (Studenți și Secretariat)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null check (role in ('student', 'secretary')),
  last_name text not null default '',
  father_initial text not null default '',
  first_name text not null default '',
  study_year text check (study_year in ('I', 'II', 'III', 'IV')),
  specialization text,
  group_code text,
  cnp text,
  home_address text,
  phone text,
  profile_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_afahc_domain check (
    (role = 'student' and email ~* '^[a-z0-9-]+(\.[a-z0-9-]+)+@std\.afahc\.ro$')
    or
    (role = 'secretary' and email ~* '^[a-z0-9._-]+@(sec\.afahc\.ro|afahc\.ro)$')
  )
);

-- 2. Cereri de adeverințe
create table if not exists public.certificate_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  student_email text not null,
  student_snapshot jsonb not null,
  type_id text not null check (type_id in ('salubrizare', 'generala', 'transport', 'bursa', 'alt_scop')),
  purpose text not null,
  destination_institution text not null,
  academic_year text not null,
  study_form text not null,
  include_address boolean not null default false,
  notes text,
  status text not null default 'in_asteptare' check (status in ('in_asteptare', 'in_lucru', 'aprobata', 'respinsa')),
  registration_number text,
  issued_at date,
  verification_code text unique,
  rejection_reason text,
  apply_digital_signature boolean not null default true,
  apply_official_stamp boolean not null default true,
  processed_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Șabloane adeverințe
create table if not exists public.certificate_templates (
  type_id text primary key,
  label text not null,
  short_description text not null,
  default_destination text not null,
  default_purpose text not null,
  requires_address boolean not null default false,
  body_paragraph_1 text not null,
  body_paragraph_2 text not null,
  updated_at timestamptz not null default now()
);

-- 4. Setări instituționale
create table if not exists public.institution_settings (
  id int primary key default 1 check (id = 1),
  ministry_line text not null,
  academy_line text not null,
  faculty_line text not null,
  city text not null,
  address_line text not null,
  current_academic_year text not null,
  signatory_title text not null,
  signatory_name text not null,
  secondary_signatory_title text not null,
  secondary_signatory_name text not null,
  next_sequence_number int not null default 1,
  signature_storage_path text,
  stamp_storage_path text,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.certificate_requests enable row level security;
alter table public.certificate_templates enable row level security;
alter table public.institution_settings enable row level security;

create or replace function public.is_secretary()
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'secretary'
      and email ~* '^[a-z0-9._-]+@(sec\.afahc\.ro|afahc\.ro)$'
  );
$$;

-- Profiles policies
create policy "Student reads own profile"
  on public.profiles for select
  using (auth.uid() = id or public.is_secretary());

create policy "Student updates own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Certificate requests policies
create policy "Student sees own requests; secretary sees all"
  on public.certificate_requests for select
  using (student_id = auth.uid() or public.is_secretary());

create policy "Student creates own request with institutional email"
  on public.certificate_requests for insert
  with check (
    student_id = auth.uid()
    and (auth.jwt() ->> 'email') ~* '^[a-z0-9-]+(\.[a-z0-9-]+)+@std\.afahc\.ro$'
  );

create policy "Only secretary updates requests"
  on public.certificate_requests for update
  using (public.is_secretary())
  with check (public.is_secretary());

-- Templates & settings policies
create policy "Authenticated users read templates and settings"
  on public.certificate_templates for select
  using (auth.uid() is not null);

create policy "Only secretary manages templates"
  on public.certificate_templates for all
  using (public.is_secretary())
  with check (public.is_secretary());

create policy "Authenticated users read institution settings"
  on public.institution_settings for select
  using (auth.uid() is not null);

create policy "Only secretary updates institution settings"
  on public.institution_settings for update
  using (public.is_secretary())
  with check (public.is_secretary());
