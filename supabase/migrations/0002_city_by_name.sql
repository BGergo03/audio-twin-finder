-- Cities no longer have to come from the bundled list.
-- Every new entry stores the city's name (normalized, see _shared/normalize.ts) and country code.
-- The GeoNames id is still stored when the city was picked from the list, and null when it was typed.
-- Two cities are the same when both ids are known and equal; otherwise when the countries are
-- equal and the names are (nearly) the same. Rows from before this migration have ids only.

alter table public.entries
  alter column my_city_id drop not null,
  alter column twin_city_id drop not null,
  add column my_city_name   text check (length(my_city_name) between 1 and 100),
  add column my_city_cc     text check (my_city_cc ~ '^[A-Z]{2}$'),
  add column twin_city_name text check (length(twin_city_name) between 1 and 100),
  add column twin_city_cc   text check (twin_city_cc ~ '^[A-Z]{2}$'),
  add constraint entries_my_city_known
    check (my_city_id is not null or (my_city_name is not null and my_city_cc is not null)),
  add constraint entries_twin_city_known
    check (twin_city_id is not null or (twin_city_name is not null and twin_city_cc is not null));

-- City and age no longer pre-filter by id, so index the parts every lookup still has.
create index entries_me_sign_idx   on public.entries (my_sign, my_age);
create index entries_twin_sign_idx on public.entries (twin_sign, twin_age);

-- Same city? Ids decide when both sides picked from the list (two different Springfields
-- never match). Otherwise the country must match and the names be equal or a close typo.
-- Plain similarity only: word_similarity would let "york" match "new york".
create function public.city_eq(id_a int, name_a text, cc_a text, id_b int, name_b text, cc_b text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    case
      when id_a is not null and id_b is not null then id_a = id_b
      else cc_a = cc_b and (name_a = name_b or extensions.similarity(name_a, name_b) >= 0.6)
    end,
    false)
$$;

revoke execute on function public.city_eq(int, text, text, int, text, text) from public, anon, authenticated;

create or replace function public.card_describes(x public.entries, y public.entries)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    public.city_eq(x.twin_city_id, x.twin_city_name, x.twin_city_cc, y.my_city_id, y.my_city_name, y.my_city_cc)
    and x.twin_sign = y.my_sign
    and abs(x.twin_age - y.my_age) <= 1
    and (y.my_joined is null or y.my_joined = x.twin_joined)
    and (y.my_listen_time is null or y.my_listen_time = x.twin_listen_time)
$$;

-- Same as 0001, with the city pre-filter dropped (card_describes checks the city).
create or replace function public.get_status(p_token text)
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

  select coalesce(
           jsonb_agg(
             jsonb_build_object('platform', o.contact_platform, 'handle', o.contact_handle, 'created_at', o.created_at)
             order by o.created_at
           ),
           '[]'::jsonb)
  into v_matches
  from public.entries o
  where o.id <> me.id
    and o.my_sign = me.twin_sign
    and o.my_age between me.twin_age - 1 and me.twin_age + 1
    and public.card_describes(me, o)
    and public.card_describes(o, me)
    and public.story_matches(me, o);

  select count(*) into v_wanted
  from public.entries o
  where o.id <> me.id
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

create or replace function public.get_stats()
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
       and b.my_sign = a.twin_sign
       and b.my_age between a.twin_age - 1 and a.twin_age + 1
      where public.card_describes(a, b)
        and public.card_describes(b, a)
        and public.story_matches(a, b)
    )
  )
$$;
