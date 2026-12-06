-- Scamuraii database schema. Applied to the Supabase project as two migrations
-- (create_drill_logs, families_elders_drills_slips). Run this in the SQL editor to recreate it.
-- Row-level security is on for every table with no policies, so the public API keys can read and
-- write nothing. Only the server, using the secret key, touches these tables.

-- Anonymous practice calls (no family invite): metadata only.
create table public.drill_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  scam_type text not null check (scam_type in ('kyc','parcel','relative','arrest')),
  language text not null check (language in ('en','hi','kn')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  ended_safely boolean not null,
  steps_taken int not null check (steps_taken between 0 and 10),
  stopped_early boolean not null
);

-- A family signs up and gets a secret dashboard token. The family attests the parents agreed.
create table public.families (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  dashboard_token text not null unique,
  consent_attested_at timestamptz not null default now()
);

-- A parent is identified by an alias only (for example 'Appa'). No phone number, no real name required.
create table public.elders (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references public.families(id) on delete cascade,
  created_at timestamptz not null default now(),
  alias text not null check (char_length(alias) between 1 and 30),
  language text not null check (language in ('en','hi','kn')),
  invite_token text not null unique
);
create index elders_family_id_idx on public.elders (family_id);

create table public.drills (
  id uuid primary key default gen_random_uuid(),
  elder_id uuid not null references public.elders(id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  scam_type text not null check (scam_type in ('kyc','parcel','relative','arrest')),
  language text not null check (language in ('en','hi','kn')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  ended_safely boolean,
  stopped_early boolean,
  hangup_seconds int check (hangup_seconds is null or hangup_seconds >= 0),
  score int check (score is null or score between 0 and 100),
  report jsonb,
  mode text not null default 'tap' check (mode in ('tap','voice')), -- tap-to-reply fallback or live voice call
  script jsonb,                -- the generated scenario, read by the voice agent's config webhook
  connected_at timestamptz     -- set when the voice agent joins, so slip times are seconds into the call
);
create index drills_elder_id_idx on public.drills (elder_id);

-- One row each time the parent chose a risky reply, with the pressure tactic that was working.
create table public.slips (
  id uuid primary key default gen_random_uuid(),
  drill_id uuid not null references public.drills(id) on delete cascade,
  created_at timestamptz not null default now(),
  step_index int not null check (step_index between 0 and 10),
  tactic text not null check (tactic in ('authority','fear','secrecy','urgency','payment','link')),
  seconds_into_call int not null check (seconds_into_call >= 0),
  reply_text text not null check (char_length(reply_text) <= 300)
);
create index slips_drill_id_idx on public.slips (drill_id);

-- Accounts (migration accounts_and_calls): a child's login owns their family; a parent's phone is an
-- anonymous login linked once, with their consent time; calls are what the child sends to a parent.
alter table public.families add column owner_id uuid unique references auth.users(id) on delete cascade;
alter table public.elders
  add column user_id uuid unique references auth.users(id) on delete set null,
  add column consented_at timestamptz;
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  elder_id uuid not null references public.elders(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  scam_type text not null check (scam_type in ('kyc','parcel','relative','arrest')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  status text not null default 'pending' check (status in ('pending','started','done','declined','cancelled')),
  drill_id uuid references public.drills(id) on delete set null
);
create index calls_elder_status_idx on public.calls (elder_id, status);
alter table public.drills add column call_id uuid references public.calls(id) on delete set null;
-- Migration calls_script: the scenario is written when the child sends the call, so answering starts at once.
alter table public.calls add column script jsonb;
-- Migration missed_calls_and_call_name: stale calls become "missed"; the child sets how the caller addresses the parent.
alter table public.calls drop constraint calls_status_check;
alter table public.calls add constraint calls_status_check
  check (status in ('pending','started','done','declined','cancelled','missed'));
alter table public.elders add column call_name text check (call_name is null or char_length(call_name) between 1 and 40);
-- Migration calls_language: the child can pick a language for each call.
alter table public.calls add column language text check (language is null or language in ('en','hi','kn'));
-- Migration good_moves: what the parent did well, shown to the family next to the slips.
create table public.good_moves (
  id uuid primary key default gen_random_uuid(),
  drill_id uuid not null references public.drills(id) on delete cascade,
  created_at timestamptz not null default now(),
  seconds_into_call int not null default 0 check (seconds_into_call >= 0),
  text text not null check (char_length(text) between 1 and 200)
);
create index good_moves_drill_id_idx on public.good_moves (drill_id);
alter table public.good_moves enable row level security;
-- Migration slips_major: a big slip (agreed to pay, install, open a link, share a code) fails the drill;
-- small slips only lower the score.
alter table public.slips add column major boolean not null default false;
alter table public.calls enable row level security;

alter table public.drill_logs enable row level security;
alter table public.families enable row level security;
alter table public.elders enable row level security;
alter table public.drills enable row level security;
alter table public.slips enable row level security;
