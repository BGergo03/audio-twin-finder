-- get_stats.waiting counted every entry, so two matched halves showed as
-- "2 halves waiting · 1 pair reunited". Now waiting = entries with no mutual match yet
-- (status 'waiting' or 'wanted' in get_status). Same match condition as get_status.
create or replace function public.get_stats()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with pairs as (
    select a.id as a_id, b.id as b_id
    from public.entries a
    join public.entries b
      on a.id < b.id  -- each unordered pair once
     and b.my_sign = a.twin_sign
     and b.my_age between a.twin_age - 1 and a.twin_age + 1
    where public.card_describes(a, b)
      and public.card_describes(b, a)
      and public.story_matches(a, b)
  )
  select jsonb_build_object(
    'waiting', (
      select count(*)
      from public.entries e
      where not exists (select 1 from pairs p where e.id in (p.a_id, p.b_id))
    ),
    'reunited', (select count(*) from pairs)
  )
$$;

-- create or replace keeps the existing grants; restated so this file stands on its own.
revoke execute on function public.get_stats() from public, anon, authenticated;
grant execute on function public.get_stats() to anon;
