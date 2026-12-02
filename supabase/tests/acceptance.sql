-- Acceptance tests for PLAN §11 (everything except Turnstile, which is tested on the edge function).
-- Needs supabase/seed.sql loaded. Run with: npm run test:db
-- Everything runs as `anon` (what the website uses) inside a transaction that is rolled back,
-- so the delete test doesn't destroy the seed and the file can be re-run.
\set ON_ERROR_STOP on

begin;
set local role anon;

-- S1 mutual pair: both matched, each sees the other's handle, nothing one-sided.
do $$
declare a jsonb := public.get_status('tok-1a'); b jsonb := public.get_status('tok-1b');
begin
  assert a->>'status' = 'matched', format('S1 A status: %s', a->>'status');
  assert b->>'status' = 'matched', format('S1 B status: %s', b->>'status');
  assert a->'matches' @> '[{"platform": "x", "handle": "@s1_bob"}]', format('S1 A matches: %s', a->'matches');
  assert b->'matches' @> '[{"platform": "instagram", "handle": "@s1_alice"}]', format('S1 B matches: %s', b->'matches');
  assert jsonb_array_length(a->'matches') = 1, 'S1 A should have exactly one match';
  assert (a->>'wanted_count')::int = 0, 'S1 A wanted_count should be 0';
  raise notice 'ok  S1 mutual pair';
end $$;

-- S2 artists swapped.
do $$
begin
  assert public.get_status('tok-2a')->>'status' = 'matched', 'S2 A should be matched';
  assert public.get_status('tok-2b')->>'status' = 'matched', 'S2 B should be matched';
  raise notice 'ok  S2 artists swapped';
end $$;

-- S3 typos ("kanye" vs "kanye west", "danza kudoro" vs "danza kuduro").
do $$
begin
  assert public.get_status('tok-3a')->>'status' = 'matched', 'S3 A should be matched';
  assert public.get_status('tok-3b')->>'status' = 'matched', 'S3 B should be matched';
  raise notice 'ok  S3 typos';
end $$;

-- S4 count disagreement: not matched. Each card still describes the other, so both are "wanted".
do $$
declare a jsonb := public.get_status('tok-4a'); b jsonb := public.get_status('tok-4b');
begin
  assert a->>'status' = 'wanted', format('S4 A status: %s', a->>'status');
  assert b->>'status' = 'wanted', format('S4 B status: %s', b->>'status');
  assert a->'matches' = '[]' and b->'matches' = '[]', 'S4 must not reveal any handle';
  raise notice 'ok  S4 count disagreement';
end $$;

-- S5 age off by one.
do $$
begin
  assert public.get_status('tok-5a')->>'status' = 'matched', 'S5 A should be matched';
  assert public.get_status('tok-5b')->>'status' = 'matched', 'S5 B should be matched';
  raise notice 'ok  S5 age off by one';
end $$;

-- S6 one-sided: A is wanted by C (count only, no handle); C is waiting.
do $$
declare a jsonb := public.get_status('tok-6a'); c jsonb := public.get_status('tok-6c');
begin
  assert a->>'status' = 'wanted', format('S6 A status: %s', a->>'status');
  assert (a->>'wanted_count')::int = 1, format('S6 A wanted_count: %s', a->>'wanted_count');
  assert a->'matches' = '[]', 'S6 A must not see a handle';
  assert c->>'status' = 'waiting', format('S6 C status: %s', c->>'status');
  raise notice 'ok  S6 one-sided';
end $$;

-- S7 stranger.
do $$
declare d jsonb := public.get_status('tok-7d');
begin
  assert d->>'status' = 'waiting', format('S7 D status: %s', d->>'status');
  assert (d->>'wanted_count')::int = 0 and d->'matches' = '[]', 'S7 D should have nothing';
  raise notice 'ok  S7 stranger';
end $$;

-- S8 soft mismatch on joined date: A's card doesn't describe B (B waiting), B's card does describe A (A wanted).
do $$
begin
  assert public.get_status('tok-8a')->>'status' = 'wanted', 'S8 A should be wanted';
  assert public.get_status('tok-8b')->>'status' = 'waiting', 'S8 B should be waiting';
  raise notice 'ok  S8 joined-date mismatch';
end $$;

-- S9 optional fields on one side only.
do $$
begin
  assert public.get_status('tok-9a')->>'status' = 'matched', 'S9 A should be matched';
  assert public.get_status('tok-9b')->>'status' = 'matched', 'S9 B should be matched';
  raise notice 'ok  S9 one-sided optional fields';
end $$;

-- S10 typed cities (no list id) match by country + name, typos included.
do $$
begin
  assert public.get_status('tok-10a')->>'status' = 'matched', format('S10 A: %s', public.get_status('tok-10a')->>'status');
  assert public.get_status('tok-10b')->>'status' = 'matched', format('S10 B: %s', public.get_status('tok-10b')->>'status');
  raise notice 'ok  S10 typed city';
end $$;

-- S11 same town name in another country: not a match (B's card still describes A, so A is wanted).
do $$
begin
  assert public.get_status('tok-11a')->>'status' = 'wanted', format('S11 A: %s', public.get_status('tok-11a')->>'status');
  assert public.get_status('tok-11b')->>'status' = 'waiting', format('S11 B: %s', public.get_status('tok-11b')->>'status');
  raise notice 'ok  S11 different country';
end $$;

-- S12 different list ids with the same name: not a match.
do $$
begin
  assert public.get_status('tok-12a')->>'status' = 'wanted', format('S12 A: %s', public.get_status('tok-12a')->>'status');
  assert public.get_status('tok-12b')->>'status' = 'waiting', format('S12 B: %s', public.get_status('tok-12b')->>'status');
  raise notice 'ok  S12 same name, different id';
end $$;

-- Own entry summary never contains the id or token hash; unknown tokens return null.
do $$
declare e jsonb := public.get_status('tok-1a')->'entry';
begin
  assert e is not null and e->>'my_city_id' = '3054643', 'entry summary missing';
  assert not (e ? 'token_hash') and not (e ? 'id'), 'entry leaks id/token_hash';
  assert public.get_status('no-such-token') is null, 'unknown token should return null';
  assert public.get_status(null) is null, 'null token should return null';
  assert public.get_status(repeat('x', 500)) is null, 'oversized token should return null';
  raise notice 'ok  entry summary + unknown tokens';
end $$;

-- Stats: 23 entries; mutual pairs S1, S2, S3, S5, S9, S10 (12 entries), so 11 still waiting.
-- One-sided ("wanted") entries count as waiting: they haven't found their twin.
do $$
declare s jsonb := public.get_stats();
begin
  assert s = '{"waiting": 11, "reunited": 6}', format('stats: %s', s);
  raise notice 'ok  stats';
end $$;

-- Delete: removing S1 A puts B back to waiting and makes A's link dead.
do $$
begin
  assert public.delete_entry('tok-1a'), 'delete should return true';
  assert not public.delete_entry('tok-1a'), 'second delete should return false';
  assert not public.delete_entry('no-such-token'), 'unknown delete should return false';
  assert public.get_status('tok-1a') is null, 'deleted entry should return null';
  assert public.get_status('tok-1b')->>'status' = 'waiting', 'S1 B should be waiting after delete';
  assert public.get_stats() = '{"waiting": 12, "reunited": 5}', format('stats after delete: %s', public.get_stats());
  raise notice 'ok  delete';
end $$;

-- Security: anon cannot read/write the table or call the internal helpers.
do $$
begin
  begin
    perform 1 from public.entries;
    raise exception 'anon could select from entries';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.entries (token_hash) values ('x');
    raise exception 'anon could insert into entries';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.entries set contact_handle = 'pwned';
    raise exception 'anon could update entries';
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.entries;
    raise exception 'anon could delete from entries';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.fuzzy_eq('a', 'a');
    raise exception 'anon could call fuzzy_eq';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.city_eq(1, 'a', 'HU', 1, 'a', 'HU');
    raise exception 'anon could call city_eq';
  exception when insufficient_privilege then null;
  end;
  raise notice 'ok  security';
end $$;

rollback;
\echo 'All acceptance tests passed.'
