-- ============================================================================
-- Copero · Simulador de Carreira — Ranking online em tempo real (Supabase)
-- ============================================================================
-- Como aplicar:
--   1) Automático: npm run db:provision  (cria/reaproveita o projeto, roda este SQL
--      via Management API e grava site/ranking/ranking-config.json)
--   2) Manual: cole TODO este arquivo no SQL Editor do seu projeto Supabase
--      (Dashboard > SQL Editor > New query > Run). Pode rodar mais de uma vez.
--
-- O arquivo é dividido por linhas "-- @@statement" apenas para o script de
-- provisionamento executar um comando por vez; o SQL Editor ignora os comentários.
--
-- Segurança: o site usa somente a chave pública (anon). As políticas de RLS
-- permitem apenas SELECT e INSERT; UPDATE/DELETE ficam bloqueados.
-- A pontuação ("score") é calculada pelo próprio Postgres (coluna gerada),
-- então o cliente não consegue enviar um score arbitrário.
-- ============================================================================

-- @@statement
create table if not exists public.career_leaderboard (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  nickname text not null,
  career_key text not null,
  country_code text,
  position text,
  role text not null default 'outfield',
  overall smallint not null,
  games integer not null,
  goals integer not null default 0,
  assists integer not null default 0,
  clean_sheets integer not null default 0,
  national_caps integer not null default 0,
  national_goals integer not null default 0,
  national_assists integer not null default 0,
  national_clean_sheets integer not null default 0,
  titles integer not null default 0,
  awards integer not null default 0,
  score integer generated always as (
    overall * 20
    + games
    + case when role = 'goalkeeper' then clean_sheets * 4 else goals * 5 + assists * 2 end
    + national_caps
    + case when role = 'goalkeeper' then national_clean_sheets * 3 else national_goals * 5 + national_assists * 2 end
    + titles * 150
    + awards * 300
  ) stored,
  constraint career_leaderboard_nickname_len check (char_length(nickname) between 2 and 24),
  constraint career_leaderboard_nickname_clean check (nickname = btrim(nickname) and nickname !~ '[[:cntrl:]]'),
  constraint career_leaderboard_career_key_len check (char_length(career_key) between 8 and 80),
  constraint career_leaderboard_career_key_uniq unique (career_key),
  constraint career_leaderboard_country_fmt check (country_code is null or country_code ~ '^[A-Z]{2}(-[A-Z]{2,3})?$'),
  constraint career_leaderboard_position_len check (position is null or char_length(position) between 1 and 8),
  constraint career_leaderboard_role_chk check (role in ('goalkeeper', 'defensive', 'support', 'creator', 'attacker', 'outfield')),
  constraint career_leaderboard_overall_chk check (overall between 1 and 99),
  constraint career_leaderboard_games_chk check (games between 0 and 3000),
  constraint career_leaderboard_goals_chk check (goals between 0 and 3000),
  constraint career_leaderboard_assists_chk check (assists between 0 and 2000),
  constraint career_leaderboard_clean_sheets_chk check (clean_sheets between 0 and 3000),
  constraint career_leaderboard_national_caps_chk check (national_caps between 0 and 400),
  constraint career_leaderboard_national_goals_chk check (national_goals between 0 and 500),
  constraint career_leaderboard_national_assists_chk check (national_assists between 0 and 400),
  constraint career_leaderboard_national_clean_sheets_chk check (national_clean_sheets between 0 and 400),
  constraint career_leaderboard_titles_chk check (titles between 0 and 400),
  constraint career_leaderboard_awards_chk check (awards between 0 and 100)
);

comment on table public.career_leaderboard is
  'Ranking público do Simulador de Carreira (Copero). Score calculado pelo Postgres; leitura e inserção anônimas via RLS.';

-- @@statement
alter table public.career_leaderboard enable row level security;

-- @@statement
revoke all on table public.career_leaderboard from anon, authenticated;

-- @@statement
grant select, insert on table public.career_leaderboard to anon, authenticated;

-- @@statement
grant usage, select on sequence public.career_leaderboard_id_seq to anon, authenticated;

-- @@statement
drop policy if exists "career_leaderboard_public_read" on public.career_leaderboard;

-- @@statement
create policy "career_leaderboard_public_read"
  on public.career_leaderboard
  for select
  to anon, authenticated
  using (true);

-- @@statement
drop policy if exists "career_leaderboard_public_insert" on public.career_leaderboard;

-- @@statement
create policy "career_leaderboard_public_insert"
  on public.career_leaderboard
  for insert
  to anon, authenticated
  with check (true);

-- @@statement
create index if not exists career_leaderboard_score_idx
  on public.career_leaderboard (score desc, created_at asc);

-- @@statement
create index if not exists career_leaderboard_ovr_idx
  on public.career_leaderboard (overall desc, score desc, created_at asc);

-- @@statement
alter table public.career_leaderboard replica identity full;

-- @@statement
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'career_leaderboard'
     ) then
    execute 'alter publication supabase_realtime add table public.career_leaderboard';
  end if;
end $$;

-- @@statement
notify pgrst, 'reload schema';
