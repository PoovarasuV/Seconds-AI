-- SECONDS initial schema foundation.
-- Apply only when beginning the Supabase/auth phase. Review policies before production.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  avatar_url text,
  account_type text not null default 'student' check (account_type in ('student','developer','business')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  framework text,
  project_status text not null default 'active',
  storage_location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  file_path text not null,
  file_type text,
  storage_location text,
  file_size bigint not null default 0 check (file_size >= 0),
  updated_at timestamptz not null default now(),
  unique(project_id, file_path)
);

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  title text,
  conversation_data jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  model text,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost numeric(12,6) not null default 0 check (estimated_cost >= 0),
  credits_used integer not null default 0 check (credits_used >= 0),
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_name text not null default 'FREE',
  status text not null default 'inactive',
  billing_provider text,
  provider_subscription_id text,
  start_date timestamptz,
  renewal_date timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_type text not null,
  credits integer not null,
  description text,
  reference_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  export_type text not null,
  storage_location text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create index if not exists projects_user_id_idx on public.projects(user_id);
create index if not exists project_files_project_id_idx on public.project_files(project_id);
create index if not exists conversations_user_project_idx on public.conversations(user_id, project_id);
create index if not exists generations_user_created_idx on public.generations(user_id, created_at desc);
create index if not exists subscriptions_user_id_idx on public.subscriptions(user_id);
create index if not exists credit_transactions_user_created_idx on public.credit_transactions(user_id, created_at desc);
create index if not exists exports_user_created_idx on public.exports(user_id, created_at desc);

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.project_files enable row level security;
alter table public.conversations enable row level security;
alter table public.generations enable row level security;
alter table public.subscriptions enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.exports enable row level security;

create policy "profile owner access" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "project owner access" on public.projects for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "project file owner access" on public.project_files for all
  using (exists(select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()))
  with check (exists(select 1 from public.projects p where p.id = project_id and p.user_id = auth.uid()));
create policy "conversation owner access" on public.conversations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "generation owner read" on public.generations for select using (auth.uid() = user_id);
create policy "subscription owner read" on public.subscriptions for select using (auth.uid() = user_id);
create policy "credit ledger owner read" on public.credit_transactions for select using (auth.uid() = user_id);
create policy "export owner access" on public.exports for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Important: do not allow clients to insert their own paid credits, generation usage,
-- subscriptions, or payment state. Add narrowly scoped server-side RPCs in the billing phase.
