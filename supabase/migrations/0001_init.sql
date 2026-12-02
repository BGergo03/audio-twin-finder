-- Audio Twin Finder: initial schema.
-- Never edit this file after it has been applied to production; add 0002_*.sql instead.

-- ─── Extensions ────────────────────────────────────────────────────────────
-- Supabase keeps extensions in the `extensions` schema.
create extension if not exists pg_trgm with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ─── Enums (must match supabase/functions/_shared/schema.ts) ───────────────
create type public.star_sign as enum (
  'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
  'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'
);
create type public.listen_time as enum ('morning', 'afternoon', 'evening', 'night');
create type public.contact_platform as enum (
  'instagram', 'x', 'threads', 'tiktok', 'discord', 'snapchat', 'other'
);

-- ─── Table ─────────────────────────────────────────────────────────────────
create table public.entries (
  id               uuid primary key default gen_random_uuid(),
  -- sha256 of the secret token; the raw token only lives in the user's URL/localStorage.
  token_hash       bytea not null unique check (length(token_hash) = 32),
  created_at       timestamptz not null default now(),

  -- about me
  my_city_id       int not null check (my_city_id > 0),
  my_age           smallint not null check (my_age between 13 and 100),
  my_sign          public.star_sign not null,
  my_listen_time   public.listen_time,              -- optional
  my_joined        date check (extract(day from my_joined) = 1),  -- optional, first of month

  -- my twin card
  twin_city_id     int not null check (twin_city_id > 0),
  twin_age         smallint not null check (twin_age between 13 and 100),
  twin_sign        public.star_sign not null,
  twin_listen_time public.listen_time not null,
  twin_joined      date not null check (extract(day from twin_joined) = 1),

  -- "how you're connected" story, stored normalized (see _shared/normalize.ts)
  artist_a         text not null check (length(artist_a) between 1 and 200),
  artist_b         text not null check (length(artist_b) between 1 and 200),
  shared_song      text check (length(shared_song) between 1 and 200),
  shared_genre     text check (length(shared_genre) between 1 and 200),
  shared_count     smallint check (shared_count between 1 and 500),

  -- contact, revealed only on a mutual match
  contact_platform public.contact_platform not null,
  contact_handle   text not null check (length(contact_handle) between 1 and 64)
);

comment on table public.entries is
  'One submission per row. Locked down: anon reads/writes only via security definer RPCs; inserts via the submit edge function.';

-- ─── Indexes ───────────────────────────────────────────────────────────────
-- "Whose card describes me?" looks up rows by their twin_* columns, and vice versa.
create index entries_me_idx   on public.entries (my_city_id, my_sign, my_age);
create index entries_twin_idx on public.entries (twin_city_id, twin_sign, twin_age);
create index entries_artist_a_trgm on public.entries using gin (artist_a extensions.gin_trgm_ops);
create index entries_artist_b_trgm on public.entries using gin (artist_b extensions.gin_trgm_ops);

-- ─── Lock down ─────────────────────────────────────────────────────────────
-- RLS on with NO policies: anon/authenticated get nothing even if a grant slips through.
alter table public.entries enable row level security;
revoke all on table public.entries from public, anon, authenticated;

-- ─── Matching helpers (internal, NOT callable by anon) ─────────────────────
-- Text inputs are already normalized (lowercase, no accents/punctuation/feat.).

-- Fuzzy equality for artist/song/genre names.
--   similarity >= 0.6 catches small typos ("danza kudoro" vs "danza kuduro": 0.63).
--   NOTE: swapped letters in short names ("kayne west" vs "kanye west": 0.47) do NOT match.
--   word_similarity >= 0.8 catches one side being a shorter form ("kanye" vs "kanye west"),
--   which plain similarity scores at ~0.55. The length >= 4 guard stops tiny strings
--   like "the" from matching "the weeknd".
create function public.fuzzy_eq(a text, b text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select a is not null and b is not null and (
    extensions.similarity(a, b) >= 0.6
    or (
      least(length(a), length(b)) >= 4
      and (extensions.word_similarity(a, b) >= 0.8 or extensions.word_similarity(b, a) >= 0.8)
    )
  )
$$;

-- Do x and y describe the same "How you're connected" story?
-- The artist hop must match in either order. Optional fields only count when BOTH sides filled them.
create function public.story_matches(x public.entries, y public.entries)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    (
      (public.fuzzy_eq(x.artist_a, y.artist_a) and public.fuzzy_eq(x.artist_b, y.artist_b))
      or (public.fuzzy_eq(x.artist_a, y.artist_b) and public.fuzzy_eq(x.artist_b, y.artist_a))
    )
    and (x.shared_song  is null or y.shared_song  is null or public.fuzzy_eq(x.shared_song, y.shared_song))
    and (x.shared_genre is null or y.shared_genre is null or public.fuzzy_eq(x.shared_genre, y.shared_genre))
    and (x.shared_count is null or y.shared_count is null or x.shared_count = y.shared_count)
$$;

-- Does x's twin card describe y?
-- City and sign must be equal; age may be off by one (birthday between Wrapped snapshot and
-- submission). y's optional fields only exclude on a clear mismatch.
create function public.card_describes(x public.entries, y public.entries)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    x.twin_city_id = y.my_city_id
    and x.twin_sign = y.my_sign
    and abs(x.twin_age - y.my_age) <= 1
    and (y.my_joined is null or y.my_joined = x.twin_joined)
    and (y.my_listen_time is null or y.my_listen_time = x.twin_listen_time)
$$;

-- Functions get EXECUTE for PUBLIC by default, and Supabase also grants anon/authenticated.
revoke execute on function public.fuzzy_eq(text, text) from public, anon, authenticated;
revoke execute on function public.story_matches(public.entries, public.entries) from public, anon, authenticated;
revoke execute on function public.card_describes(public.entries, public.entries) from public, anon, authenticated;

-- ─── RPCs (the only way anon touches the data) ─────────────────────────────
-- security definer: they run as the table owner, so RLS/revokes above don't block them.
-- Each one cheaply pre-filters on the indexed city/sign/age columns before the fuzzy helpers.

-- Status for the owner of p_token. Returns null if the token is unknown (or deleted).
-- { entry: {...own fields...}, status: 'matched'|'wanted'|'waiting',
--   matches: [{platform, handle, created_at}], wanted_count: int }
create function public.get_status(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me public.entries;
  v_matches jsonb;
  v_wanted int;
begin
  if p_token is null or length(p_token) > 128 then
    return null;
  end if;

  select * into me
  from public.entries
  where token_hash = extensions.digest(p_token, 'sha256');
  if not found then
    return null;
  end if;

  -- Mutual matches: both cards describe each other and the stories agree.
  -- Several are possible (most likely the same person submitting twice), so return all.
  select coalesce(
           jsonb_agg(
             jsonb_build_object('platform', o.contact_platform, 'handle', o.contact_handle, 'created_at', o.created_at)
             order by o.created_at
           ),
           '[]'::jsonb)
  into v_matches
  from public.entries o
  where o.id <> me.id
    and o.my_city_id = me.twin_city_id
    and o.my_sign = me.twin_sign
    and o.my_age between me.twin_age - 1 and me.twin_age + 1
    and public.card_describes(me, o)
    and public.card_describes(o, me)
    and public.story_matches(me, o);

  -- One-sided: someone's card describes me, but it's not a mutual match. Count only, no contact.
  select count(*) into v_wanted
  from public.entries o
  where o.id <> me.id
    and o.twin_city_id = me.my_city_id
    and o.twin_sign = me.my_sign
    and o.twin_age between me.my_age - 1 and me.my_age + 1
    and public.card_describes(o, me)
    and not (public.card_describes(me, o) and public.story_matches(me, o));

  return jsonb_build_object(
    'entry', to_jsonb(me) - 'id' - 'token_hash',
    'status', case
                when jsonb_array_length(v_matches) > 0 then 'matched'
                when v_wanted > 0 then 'wanted'
                else 'waiting'
              end,
    'matches', v_matches,
    'wanted_count', v_wanted
  );
end;
$$;

-- Delete the entry owned by p_token. Returns true if something was deleted.
create function public.delete_entry(p_token text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_token is null or length(p_token) > 128 then
    return false;
  end if;
  delete from public.entries where token_hash = extensions.digest(p_token, 'sha256');
  return found;
end;
$$;

-- Landing page counter: { waiting: total entries, reunited: number of mutual pairs }.
create function public.get_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'waiting', (select count(*) from public.entries),
    'reunited', (
      select count(*)
      from public.entries a
      join public.entries b
        on a.id < b.id  -- each unordered pair once
       and b.my_city_id = a.twin_city_id
       and b.my_sign = a.twin_sign
       and b.my_age between a.twin_age - 1 and a.twin_age + 1
      where public.card_describes(a, b)
        and public.card_describes(b, a)
        and public.story_matches(a, b)
    )
  )
$$;

revoke execute on function public.get_status(text) from public, anon, authenticated;
revoke execute on function public.delete_entry(text) from public, anon, authenticated;
revoke execute on function public.get_stats() from public, anon, authenticated;
grant execute on function public.get_status(text) to anon;
grant execute on function public.delete_entry(text) to anon;
grant execute on function public.get_stats() to anon;

-- ─── Retention: wipe everything on 2027-01-31 ──────────────────────────────
-- pg_cron runs in UTC. The schedule fires every Jan 31; the now() guard makes runs in other
-- years (or a manual run before the date) a no-op. Unschedule after it has fired:
--   select cron.unschedule('wipe-2027');
create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'wipe-2027',
  '0 0 31 1 *',
  $$ delete from public.entries where now() >= timestamptz '2027-01-31 00:00:00+00' $$
);
