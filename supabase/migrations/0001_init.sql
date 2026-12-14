-- AI Job Finder schema. Run in Supabase SQL editor.
create extension if not exists pgcrypto;

create or replace function set_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end; $$ language plpgsql;

-- 1. users (profile mirror of auth.users)
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create or replace function handle_new_user() returns trigger as $$
begin
  insert into public.users(id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end; $$ language plpgsql security definer set search_path = public;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- 2. resumes
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  file_name text not null,
  file_type text not null check (file_type in ('pdf','docx')),
  file_size int not null check (file_size > 0 and file_size <= 5242880),
  storage_path text not null,
  raw_text text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resumes_user_idx on public.resumes(user_id, created_at desc);

-- 3. resume_analysis
create table public.resume_analysis (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null unique references public.resumes(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  candidate_name text,
  summary text,
  total_years_experience numeric(4,1),
  seniority text check (seniority in ('fresher','junior','mid','senior','lead','principal')),
  job_titles text[] not null default '{}',
  technical_skills text[] not null default '{}',
  programming_languages text[] not null default '{}',
  frameworks_platforms text[] not null default '{}',
  tools_technologies text[] not null default '{}',
  certifications text[] not null default '{}',
  education jsonb not null default '[]',
  projects jsonb not null default '[]',
  industries text[] not null default '{}',
  raw jsonb,
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index resume_analysis_user_idx on public.resume_analysis(user_id);

-- 4. suggested_job_roles
create table public.suggested_job_roles (
  id uuid primary key default gen_random_uuid(),
  resume_id uuid not null references public.resumes(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  title text not null,
  category text not null check (category in ('primary','secondary','related','alternative','custom')),
  rationale text,
  is_selected boolean not null default true,
  created_at timestamptz not null default now(),
  unique (resume_id, title)
);
create index suggested_roles_resume_idx on public.suggested_job_roles(resume_id);

-- 5. job_searches
create table public.job_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  resume_id uuid not null references public.resumes(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','running','scoring','completed','failed')),
  filters jsonb not null default '{}',
  error text,
  jobs_collected int not null default 0,
  jobs_scored int not null default 0,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_searches_user_idx on public.job_searches(user_id, created_at desc);

-- 6. job_sources (one per URL per search, tracks Apify run)
create table public.job_sources (
  id uuid primary key default gen_random_uuid(),
  search_id uuid not null references public.job_searches(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  source_url text not null,
  actor_id text not null,
  apify_run_id text,
  apify_dataset_id text,
  status text not null default 'pending'
    check (status in ('pending','running','succeeded','failed')),
  items_fetched int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index job_sources_search_idx on public.job_sources(search_id);

-- 7. jobs (deduped per user by normalized url)
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  source_id uuid references public.job_sources(id) on delete set null,
  external_id text,
  url text not null,
  normalized_url text not null,
  title text not null,
  company text,
  company_logo text,
  company_info text,
  location text,
  country text,
  state text,
  city text,
  workplace_type text check (workplace_type in ('remote','hybrid','onsite')),
  employment_type text check (employment_type in ('full-time','part-time','contract','freelance','internship')),
  experience_text text,
  experience_min numeric(4,1),
  experience_max numeric(4,1),
  salary_text text,
  salary_min numeric,
  salary_max numeric,
  salary_currency text,
  industry text,
  description text,
  required_skills text[] not null default '{}',
  preferred_skills text[] not null default '{}',
  posted_at timestamptz,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, normalized_url)
);
create index jobs_user_idx on public.jobs(user_id, posted_at desc);
create index jobs_company_idx on public.jobs(user_id, company);

-- 8. job_match_scores
create table public.job_match_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  resume_id uuid not null references public.resumes(id) on delete cascade,
  search_id uuid references public.job_searches(id) on delete set null,
  score int not null check (score between 0 and 100),
  matched_skills text[] not null default '{}',
  missing_skills text[] not null default '{}',
  missing_mandatory_skills text[] not null default '{}',
  breakdown jsonb not null default '{}',
  explanation text,
  recommendation text,
  model text,
  created_at timestamptz not null default now(),
  unique (job_id, resume_id)
);
create index match_scores_user_idx on public.job_match_scores(user_id, resume_id, score desc);

-- 9. saved_jobs
create table public.saved_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  notes text,
  created_at timestamptz not null default now(),
  unique (user_id, job_id)
);

-- 10. job_applications
create table public.job_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  status text not null default 'interested'
    check (status in ('interested','saved','applied','interview','rejected','offer')),
  notes text,
  applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, job_id)
);
create index job_applications_user_idx on public.job_applications(user_id, status);

-- 11. user_filter_preferences
create table public.user_filter_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  filters jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['users','resumes','resume_analysis','job_searches','job_sources','jobs','job_applications','user_filter_preferences'] loop
    execute format('create trigger %I_updated before update on public.%I for each row execute function set_updated_at()', t, t);
  end loop;
end $$;

-- RLS: each user sees only own rows
do $$ declare t text; begin
  foreach t in array array['resumes','resume_analysis','suggested_job_roles','job_searches','job_sources','jobs','job_match_scores','saved_jobs','job_applications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all using (user_id = auth.uid()) with check (user_id = auth.uid())', t||'_own', t);
  end loop;
end $$;
alter table public.users enable row level security;
create policy users_own on public.users for all using (id = auth.uid()) with check (id = auth.uid());
alter table public.user_filter_preferences enable row level security;
create policy prefs_own on public.user_filter_preferences for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Private storage bucket for resumes; path = {user_id}/{file}
insert into storage.buckets (id, name, public, file_size_limit)
values ('resumes','resumes',false,5242880) on conflict (id) do nothing;
create policy resumes_storage_own on storage.objects for all
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = auth.uid()::text);
