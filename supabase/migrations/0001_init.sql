-- Digital Murder Mystery Toolkit — Initial Cloud Schema
-- Story-agnostic: NO pre-written emails, clues, or narrative seed data.

create extension if not exists "pgcrypto";

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Case File',
  pin_player_a_hash text not null,
  pin_player_b_hash text not null,
  pin_admin_hash text not null,
  player_a_name text not null default 'Player A',
  player_b_name text not null default 'Player B',
  created_at timestamptz not null default now()
);

create table if not exists public.emails (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  thread_id uuid not null,
  status text not null check (status in ('draft', 'sent')) default 'draft',
  direction text not null check (direction in ('npc_to_player', 'player_to_npc')) default 'npc_to_player',
  sender_name text not null,
  sender_address text not null default '',
  recipient_address text not null default '',
  subject text not null default '',
  body text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  author_role text not null check (author_role in ('admin', 'player_a', 'player_b')) default 'admin',
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists idx_emails_session_thread on public.emails(session_id, thread_id, created_at);
create index if not exists idx_emails_status on public.emails(session_id, status);

create table if not exists public.email_recipients (
  email_id uuid primary key references public.emails(id) on delete cascade,
  target_role text not null check (target_role in ('player_a', 'player_b', 'both')) default 'both',
  is_read_a boolean not null default false,
  is_read_b boolean not null default false,
  is_shared boolean not null default false
);

create table if not exists public.artifacts (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  name text not null,
  description text not null default '',
  model_url text not null,
  supports_uv_light boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.hotspots (
  id uuid primary key default gen_random_uuid(),
  artifact_id uuid not null references public.artifacts(id) on delete cascade,
  x double precision not null,
  y double precision not null,
  z double precision not null,
  label text not null,
  clue_text text not null default '',
  requires_uv boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.artifact_deliveries (
  id uuid primary key default gen_random_uuid(),
  artifact_id uuid not null references public.artifacts(id) on delete cascade,
  target_role text not null check (target_role in ('player_a', 'player_b', 'both')) default 'both',
  status text not null check (status in ('in_transit', 'delivered')) default 'in_transit',
  tracking_label text not null default '',
  is_unboxed_a boolean not null default false,
  is_unboxed_b boolean not null default false,
  is_shared boolean not null default false,
  sent_at timestamptz not null default now()
);

create index if not exists idx_deliveries_artifact on public.artifact_deliveries(artifact_id);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  author_role text not null check (author_role in ('player_a', 'player_b', 'admin')),
  content text not null,
  pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Grant full access to service_role (used by the Next.js server API routes)
grant usage on schema public to service_role;
grant all privileges on all tables in schema public to service_role;
grant all privileges on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;

-- Storage bucket reminder (run in Supabase Dashboard -> Storage if not created via SQL):
-- Create a public bucket named `mystery-assets` (or match SUPABASE_STORAGE_BUCKET)
-- so 3D `.glb`/`.gltf` files and email attachments load cleanly in the browser.
