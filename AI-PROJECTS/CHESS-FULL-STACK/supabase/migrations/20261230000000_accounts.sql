-- Accounts: a player's profile, their games with every what-if, and their puzzles.
-- Paste this whole file into the SQL Editor in Supabase and run it once.

create table public.profiles (
  id uuid primary key default auth.uid() references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 20),
  favourite text not null default 'n' check (favourite in ('p', 'n', 'b', 'r', 'q', 'k')),
  created_at timestamptz not null default now()
);

create table public.games (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) between 1 and 64),
  game jsonb not null check (octet_length(game::text) <= 100000),
  -- What-ifs, and the ids of those deleted, so that another device does not bring them back.
  branches jsonb not null check (octet_length(branches::text) <= 200000),
  version integer not null,
  saved_at timestamptz not null default clock_timestamp(),
  primary key (owner, id)
);

create table public.puzzles (
  owner uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (char_length(id) between 1 and 80),
  puzzle jsonb not null check (octet_length(puzzle::text) <= 60000),
  version integer not null,
  saved_at timestamptz not null default clock_timestamp(),
  primary key (owner, id)
);

create index games_latest on public.games (owner, saved_at);
create index puzzles_latest on public.puzzles (owner, saved_at);

-- Nobody can see or change a row that is not theirs.

alter table public.profiles enable row level security;
alter table public.games enable row level security;
alter table public.puzzles enable row level security;

create policy "Your own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "Your own games" on public.games for all to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
create policy "Your own puzzles" on public.puzzles for all to authenticated
  using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);

revoke all on public.profiles, public.games, public.puzzles from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.games, public.puzzles to authenticated;
-- For the daily visit that keeps a free project awake.
grant select on public.profiles, public.games to service_role;

-- Each item says which version it was changed from. A row that has moved on since then is left alone and missing from
-- the answer, so the sender knows to fetch it, combine the two and try again.

create function public.save_games(items jsonb) returns table (id text, version integer)
language sql set search_path = '' as $$
  insert into public.games as kept (id, game, branches, version)
  select item ->> 'id', item -> 'game', item -> 'branches', (item ->> 'version')::integer + 1
  from jsonb_array_elements(items) as item
  on conflict (owner, id) do update
    set game = excluded.game, branches = excluded.branches, version = excluded.version, saved_at = clock_timestamp()
    where kept.version = excluded.version - 1
  returning kept.id, kept.version;
$$;

create function public.save_puzzles(items jsonb) returns table (id text, version integer)
language sql set search_path = '' as $$
  insert into public.puzzles as kept (id, puzzle, version)
  select item ->> 'id', item -> 'puzzle', (item ->> 'version')::integer + 1
  from jsonb_array_elements(items) as item
  on conflict (owner, id) do update
    set puzzle = excluded.puzzle, version = excluded.version, saved_at = clock_timestamp()
    where kept.version = excluded.version - 1
  returning kept.id, kept.version;
$$;

revoke execute on function public.save_games, public.save_puzzles from public, anon;
grant execute on function public.save_games, public.save_puzzles to authenticated;
