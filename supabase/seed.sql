-- LOCAL ONLY test data for supabase/tests/acceptance.sql. NEVER run against production.
-- `supabase db reset --local` loads it automatically after the migrations.
--
-- Each scenario uses its own fake city ids (S1 uses real GeoNames ids for Budapest/Rotterdam)
-- so scenarios can never match each other. Text is stored the way the edge function stores it:
-- already passed through normalizeText(). Raw tokens are 'tok-<scenario><person>'.

insert into public.entries (
  token_hash,
  my_city_id, my_age, my_sign, my_listen_time, my_joined,
  twin_city_id, twin_age, twin_sign, twin_listen_time, twin_joined,
  artist_a, artist_b, shared_song, shared_genre, shared_count,
  contact_platform, contact_handle
) values
  -- S1 mutual pair: A (Budapest, 25, Leo) <-> B (Rotterdam, 24, Cancer). B also filled the optional fields.
  (extensions.digest('tok-1a', 'sha256'),
   3054643, 25, 'leo', null, null,
   2747891, 24, 'cancer', 'afternoon', '2017-09-01',
   'kanye west', 'girlhood', 'danza kuduro', null, 27, 'instagram', '@s1_alice'),
  (extensions.digest('tok-1b', 'sha256'),
   2747891, 24, 'cancer', 'afternoon', '2017-09-01',
   3054643, 25, 'leo', 'evening', '2015-03-01',
   'kanye west', 'girlhood', 'danza kuduro', null, 27, 'x', '@s1_bob'),

  -- S2 artists swapped: B entered the hop in the other order.
  (extensions.digest('tok-2a', 'sha256'),
   201, 22, 'virgo', null, null,
   202, 23, 'libra', 'night', '2019-05-01',
   'kanye west', 'girlhood', null, null, null, 'tiktok', '@s2_a'),
  (extensions.digest('tok-2b', 'sha256'),
   202, 23, 'libra', null, null,
   201, 22, 'virgo', 'morning', '2016-02-01',
   'girlhood', 'kanye west', null, null, null, 'threads', '@s2_b'),

  -- S3 typos: B typed "Kanye" and "danza kudoro" ("feat lucenzo" is already stripped by normalizeText).
  (extensions.digest('tok-3a', 'sha256'),
   301, 30, 'gemini', null, null,
   302, 31, 'taurus', 'evening', '2014-11-01',
   'kanye west', 'girlhood', 'danza kuduro', null, null, 'snapchat', 's3_a'),
  (extensions.digest('tok-3b', 'sha256'),
   302, 31, 'taurus', null, null,
   301, 30, 'gemini', 'evening', '2012-06-01',
   'kanye', 'girlhood', 'danza kudoro', null, null, 'discord', 's3_b'),

  -- S4 count disagreement: cards match each other, but 27 vs 26 shared artists -> no match.
  (extensions.digest('tok-4a', 'sha256'),
   401, 19, 'aries', null, null,
   402, 20, 'pisces', 'afternoon', '2021-01-01',
   'kanye west', 'girlhood', null, null, 27, 'instagram', '@s4_a'),
  (extensions.digest('tok-4b', 'sha256'),
   402, 20, 'pisces', null, null,
   401, 19, 'aries', 'afternoon', '2020-01-01',
   'kanye west', 'girlhood', null, null, 26, 'instagram', '@s4_b'),

  -- S5 age off by one: B's card says 25, A typed 26 (birthday since the Wrapped snapshot).
  (extensions.digest('tok-5a', 'sha256'),
   501, 26, 'scorpio', null, null,
   502, 40, 'capricorn', 'morning', '2010-10-01',
   'radiohead', 'portishead', null, null, null, 'x', '@s5_a'),
  (extensions.digest('tok-5b', 'sha256'),
   502, 40, 'capricorn', null, null,
   501, 25, 'scorpio', 'night', '2018-04-01',
   'radiohead', 'portishead', null, null, null, 'x', '@s5_b'),

  -- S6 one-sided: C's card describes A, but A's card points at someone who never submitted.
  (extensions.digest('tok-6a', 'sha256'),
   601, 30, 'aries', null, null,
   699, 30, 'aries', 'night', '2013-01-01',
   'bad bunny', 'rosalia', null, null, null, 'instagram', '@s6_a'),
  (extensions.digest('tok-6c', 'sha256'),
   602, 33, 'leo', null, null,
   601, 30, 'aries', 'night', '2013-01-01',
   'bad bunny', 'rosalia', null, null, null, 'instagram', '@s6_c'),

  -- S7 stranger: matches nothing.
  (extensions.digest('tok-7d', 'sha256'),
   701, 50, 'sagittarius', null, null,
   799, 50, 'aquarius', 'morning', '2009-01-01',
   'abba', 'queen', null, null, null, 'other', 's7_d'),

  -- S8 soft mismatch: B says they joined 2018-01, but A's card says 2017-09 -> A's card doesn't describe B.
  (extensions.digest('tok-8a', 'sha256'),
   801, 28, 'cancer', null, null,
   802, 29, 'leo', 'evening', '2017-09-01',
   'daft punk', 'justice', null, null, null, 'x', '@s8_a'),
  (extensions.digest('tok-8b', 'sha256'),
   802, 29, 'leo', null, '2018-01-01',
   801, 28, 'cancer', 'evening', '2016-01-01',
   'daft punk', 'justice', null, null, null, 'x', '@s8_b'),

  -- S9 optional fields on one side only: A filled song + genre + count, B filled none -> still a match.
  (extensions.digest('tok-9a', 'sha256'),
   901, 21, 'gemini', null, null,
   902, 21, 'virgo', 'afternoon', '2022-07-01',
   'sza', 'frank ocean', 'kill bill', 'r and b', 12, 'instagram', '@s9_a'),
  (extensions.digest('tok-9b', 'sha256'),
   902, 21, 'virgo', null, null,
   901, 21, 'gemini', 'afternoon', '2019-07-01',
   'sza', 'frank ocean', null, null, null, 'instagram', '@s9_b');

-- 0002: cities by name. Rows carry a name + country code; typed cities have no id.
insert into public.entries (
  token_hash,
  my_city_id, my_city_name, my_city_cc, my_age, my_sign, my_listen_time, my_joined,
  twin_city_id, twin_city_name, twin_city_cc, twin_age, twin_sign, twin_listen_time, twin_joined,
  artist_a, artist_b, shared_song, shared_genre, shared_count,
  contact_platform, contact_handle
) values
  -- S10 typed city: A picked Budapest from the list and typed B's town; B typed both, with a typo.
  (extensions.digest('tok-10a', 'sha256'),
   1001, 'budapest', 'HU', 40, 'aquarius', null, null,
   null, 'kleinstadt', 'DE', 41, 'pisces', 'night', '2012-04-01',
   'radiohead', 'portishead', null, null, null, 'instagram', '@s10_a'),
  (extensions.digest('tok-10b', 'sha256'),
   null, 'kleinstad', 'DE', 41, 'pisces', null, null,
   null, 'budapest', 'HU', 40, 'aquarius', 'evening', '2011-02-01',
   'radiohead', 'portishead', null, null, null, 'x', '@s10_b'),

  -- S11 same town name, different country: never the same city.
  (extensions.digest('tok-11a', 'sha256'),
   1101, 'wien', 'AT', 42, 'aries', null, null,
   null, 'neustadt', 'AT', 43, 'taurus', 'morning', '2013-06-01',
   'bjork', 'mum', null, null, null, 'instagram', '@s11_a'),
  (extensions.digest('tok-11b', 'sha256'),
   null, 'neustadt', 'CH', 43, 'taurus', null, null,
   1101, 'wien', 'AT', 42, 'aries', 'morning', '2010-06-01',
   'bjork', 'mum', null, null, null, 'x', '@s11_b'),

  -- S12 two different listed cities that share a name: ids decide, so no match.
  (extensions.digest('tok-12a', 'sha256'),
   1201, 'portland', 'US', 44, 'capricorn', null, null,
   1202, 'springfield', 'US', 45, 'scorpio', 'afternoon', '2015-08-01',
   'mitski', 'phoebe bridgers', null, null, null, 'instagram', '@s12_a'),
  (extensions.digest('tok-12b', 'sha256'),
   1203, 'springfield', 'US', 45, 'scorpio', null, null,
   1201, 'portland', 'US', 44, 'capricorn', 'afternoon', '2014-08-01',
   'mitski', 'phoebe bridgers', null, null, null, 'x', '@s12_b');
