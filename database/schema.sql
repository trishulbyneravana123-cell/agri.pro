-- ============================================================================
-- AgriSense AI — Complete Supabase PostgreSQL Schema (Idempotent)
-- Tables: profiles, crop_predictions, disease_predictions, soil_reports,
--         chat_sessions, chat_messages
-- Includes: Primary keys, foreign keys, timestamps, indexes, triggers,
--           Row-Level Security (RLS) policies, authenticated grants, and storage.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at columns
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. User Profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email text,
  phone text,
  farm_location text,
  farm_size_acres numeric(10, 2) check (farm_size_acres is null or farm_size_acres >= 0),
  primary_crops text[] not null default '{}',
  preferred_language text not null default 'en' check (preferred_language in ('en', 'kn', 'hi')),
  theme_preference text not null default 'system' check (theme_preference in ('light', 'dark', 'system')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Crop Predictions
create table if not exists public.crop_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nitrogen numeric(8, 2) not null,
  phosphorus numeric(8, 2) not null,
  potassium numeric(8, 2) not null,
  temperature numeric(6, 2) not null,
  humidity numeric(6, 2) not null,
  ph numeric(4, 2) not null,
  rainfall numeric(8, 2) not null,
  recommended_crop text not null,
  top_predictions jsonb not null default '[]'::jsonb,
  confidence numeric(5, 4),
  model_name text not null,
  model_version text not null,
  explanation text,
  created_at timestamptz not null default now()
);

create index if not exists idx_crop_predictions_user_created
  on public.crop_predictions (user_id, created_at desc);

-- 3. Plant Disease Predictions
create table if not exists public.disease_predictions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  image_filename text not null,
  image_storage_path text,
  predicted_class text not null,
  crop_name text,
  disease_name text,
  confidence numeric(5, 4) not null,
  is_low_confidence boolean not null default false,
  symptoms text,
  prevention_guidance text,
  model_version text not null,
  warnings jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_disease_predictions_user_created
  on public.disease_predictions (user_id, created_at desc);

-- 4. Soil & Fertilizer Advisory Reports
create table if not exists public.soil_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  nitrogen numeric(8, 2) not null,
  phosphorus numeric(8, 2) not null,
  potassium numeric(8, 2) not null,
  ph numeric(4, 2) not null,
  crop_type text not null,
  soil_type text,
  organic_carbon numeric(5, 2),
  nutrient_status jsonb not null,
  ph_classification text not null,
  advisory_payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_soil_reports_user_created
  on public.soil_reports (user_id, created_at desc);

-- 5. Chat Sessions
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New Farming Consultation',
  language text not null default 'en' check (language in ('en', 'kn', 'hi')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_chat_sessions_user_updated
  on public.chat_sessions (user_id, updated_at desc);

drop trigger if exists trg_chat_sessions_updated_at on public.chat_sessions;
create trigger trg_chat_sessions_updated_at
  before update on public.chat_sessions
  for each row execute function public.set_updated_at();

-- 6. Chat Messages
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  language text not null default 'en' check (language in ('en', 'kn', 'hi')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_chat_messages_session_created
  on public.chat_messages (session_id, created_at asc);

create index if not exists idx_chat_messages_user_created
  on public.chat_messages (user_id, created_at desc);

create or replace function public.touch_chat_session()
returns trigger
language plpgsql
as $$
begin
  update public.chat_sessions
  set updated_at = now()
  where id = new.session_id;
  return new;
end;
$$;

drop trigger if exists trg_chat_messages_touch_session on public.chat_messages;
create trigger trg_chat_messages_touch_session
  after insert on public.chat_messages
  for each row execute function public.touch_chat_session();

-- ============================================================================
-- Row-Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.crop_predictions enable row level security;
alter table public.disease_predictions enable row level security;
alter table public.soil_reports enable row level security;
alter table public.chat_sessions enable row level security;
alter table public.chat_messages enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Crop predictions policies
drop policy if exists "Users can view own crop predictions" on public.crop_predictions;
create policy "Users can view own crop predictions"
  on public.crop_predictions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own crop predictions" on public.crop_predictions;
create policy "Users can insert own crop predictions"
  on public.crop_predictions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own crop predictions" on public.crop_predictions;
create policy "Users can delete own crop predictions"
  on public.crop_predictions for delete
  using (auth.uid() = user_id);

-- Disease predictions policies
drop policy if exists "Users can view own disease predictions" on public.disease_predictions;
create policy "Users can view own disease predictions"
  on public.disease_predictions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own disease predictions" on public.disease_predictions;
create policy "Users can insert own disease predictions"
  on public.disease_predictions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own disease predictions" on public.disease_predictions;
create policy "Users can delete own disease predictions"
  on public.disease_predictions for delete
  using (auth.uid() = user_id);

-- Soil reports policies
drop policy if exists "Users can view own soil reports" on public.soil_reports;
create policy "Users can view own soil reports"
  on public.soil_reports for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own soil reports" on public.soil_reports;
create policy "Users can insert own soil reports"
  on public.soil_reports for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own soil reports" on public.soil_reports;
create policy "Users can delete own soil reports"
  on public.soil_reports for delete
  using (auth.uid() = user_id);

-- Chat sessions policies
drop policy if exists "Users can view own chat sessions" on public.chat_sessions;
create policy "Users can view own chat sessions"
  on public.chat_sessions for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own chat sessions" on public.chat_sessions;
create policy "Users can insert own chat sessions"
  on public.chat_sessions for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own chat sessions" on public.chat_sessions;
create policy "Users can update own chat sessions"
  on public.chat_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own chat sessions" on public.chat_sessions;
create policy "Users can delete own chat sessions"
  on public.chat_sessions for delete
  using (auth.uid() = user_id);

-- Chat messages policies
drop policy if exists "Users can view own chat messages" on public.chat_messages;
create policy "Users can view own chat messages"
  on public.chat_messages for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own chat messages" on public.chat_messages;
create policy "Users can insert own chat messages"
  on public.chat_messages for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.chat_sessions s
      where s.id = session_id and s.user_id = auth.uid()
    )
  );

drop policy if exists "Users can delete own chat messages" on public.chat_messages;
create policy "Users can delete own chat messages"
  on public.chat_messages for delete
  using (auth.uid() = user_id);

-- Grants for authenticated role (RLS restricts access to auth.uid())
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, delete on public.crop_predictions to authenticated;
grant select, insert, delete on public.disease_predictions to authenticated;
grant select, insert, delete on public.soil_reports to authenticated;
grant select, insert, update, delete on public.chat_sessions to authenticated;
grant select, insert, delete on public.chat_messages to authenticated;

-- Private storage bucket & policies for uploaded leaf images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('leaf-images', 'leaf-images', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "Users can upload own leaf images" on storage.objects;
create policy "Users can upload own leaf images"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'leaf-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can view own leaf images" on storage.objects;
create policy "Users can view own leaf images"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'leaf-images' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Users can delete own leaf images" on storage.objects;
create policy "Users can delete own leaf images"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'leaf-images' and (storage.foldername(name))[1] = auth.uid()::text);
