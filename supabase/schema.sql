-- =====================================================================
-- Kira Training – Datenbank-Schema für Supabase
--
-- Einmal komplett im Supabase "SQL Editor" ausführen.
-- Danach supabase/setup_family.sql ausführen (Familie + Kira anlegen).
--
-- Grundprinzip:
--   * Jedes Gerät meldet sich anonym an (eigene auth.uid()).
--   * join_family(code, name) verknüpft das Gerät mit einem Mitglied.
--   * Row Level Security (RLS): man sieht nur Daten der eigenen Familie.
--   * Übungen anlegen, Vorschläge, Stimmen und deren Auswertung laufen
--     über Datenbankfunktionen – der Client darf diese Tabellen nicht
--     direkt ändern.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. Tabellen
-- ---------------------------------------------------------------------

create table families (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  join_code  text not null unique
);

create table members (
  id            uuid primary key default gen_random_uuid(),
  family_id     uuid not null references families(id) on delete cascade,
  display_name  text not null check (length(trim(display_name)) between 1 and 40),
  created_at    timestamptz not null default now()
);
-- Jeder Name nur einmal pro Familie (Groß-/Kleinschreibung egal)
create unique index members_name_unique on members (family_id, lower(display_name));

-- Welches Gerät (anonyme Anmeldung) gehört zu welchem Mitglied?
-- Eigene Tabelle statt einer Spalte members.auth_uid, damit eine Person
-- mehrere Geräte nutzen kann. Wichtig auf dem iPhone: die Home-Bildschirm-
-- App hat einen anderen Speicher als Safari und meldet sich daher neu an.
create table member_devices (
  auth_uid    uuid primary key,          -- = auth.uid() des Geräts
  member_id   uuid not null references members(id) on delete cascade,
  linked_at   timestamptz not null default now()
);

create table dogs (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references families(id) on delete cascade,
  name       text not null
);

create table exercises (
  id             uuid primary key default gen_random_uuid(),
  dog_id         uuid not null references dogs(id) on delete cascade,
  name           text not null check (length(trim(name)) between 1 and 80),
  description    text not null default '',
  current_stage  int  not null default 1 check (current_stage >= 1),
  archived       boolean not null default false,
  video_url      text,                          -- Erklärvideo, z. B. "videos/decke.mp4"
  category       text,                          -- z. B. 'Denkspiel', sonst leer
  slug           text,                          -- fester Kurzname vorgefertigter Übungen
  details        jsonb,                         -- {duration, material[], setup[], safety}
  created_by     uuid references members(id) on delete set null,
  created_at     timestamptz not null default now()
);
create unique index exercises_dog_slug on exercises (dog_id, slug);

create table stages (
  id           uuid primary key default gen_random_uuid(),
  exercise_id  uuid not null references exercises(id) on delete cascade,
  number       int  not null check (number >= 1),
  title        text not null check (length(trim(title)) between 1 and 80),
  description  text not null default '',
  unique (exercise_id, number)
);

create table entries (
  id            uuid primary key,        -- wird auf dem Gerät erzeugt (Offline-Sync)
  exercise_id   uuid not null references exercises(id) on delete cascade,
  stage_number  int  not null check (stage_number >= 1),
  member_id     uuid not null references members(id) on delete cascade,
  rating        int  not null check (rating between 1 and 5),
  distraction   text not null check (distraction in ('niedrig', 'mittel', 'hoch')),
  note          text check (note is null or length(note) <= 1000),
  trained_at    timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index entries_exercise_idx on entries (exercise_id, trained_at desc);
create index entries_trained_idx  on entries (trained_at desc);

create table proposals (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null references families(id) on delete cascade,
  type         text not null check (type in ('edit_exercise', 'archive_exercise', 'stage_up')),
  exercise_id  uuid not null references exercises(id) on delete cascade,
  payload      jsonb not null default '{}',  -- {"before": {...}, "after": {...}}
  created_by   uuid references members(id) on delete set null,
  created_at   timestamptz not null default now(),
  deadline     timestamptz not null default now() + interval '3 days',
  status       text not null default 'open' check (status in ('open', 'accepted', 'rejected')),
  resolved_at  timestamptz
);
create index proposals_open_idx on proposals (family_id) where status = 'open';

create table votes (
  proposal_id  uuid not null references proposals(id) on delete cascade,
  member_id    uuid not null references members(id) on delete cascade,
  vote         text not null check (vote in ('yes', 'no')),
  created_at   timestamptz not null default now(),
  primary key (proposal_id, member_id)    -- eine Stimme pro Mitglied und Vorschlag
);

-- updated_at bei jeder Änderung eines Eintrags automatisch setzen
create function set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger entries_updated_at
  before update on entries
  for each row execute function set_updated_at();


-- ---------------------------------------------------------------------
-- 2. Hilfsfunktionen: "Wer bin ich?"
--    security definer = laufen mit Admin-Rechten, damit die RLS-Regeln
--    sich nicht selbst im Kreis abfragen.
-- ---------------------------------------------------------------------

create function my_member_id() returns uuid
language sql stable security definer set search_path = public as $$
  select member_id from member_devices where auth_uid = auth.uid()
$$;

create function my_family_id() returns uuid
language sql stable security definer set search_path = public as $$
  select m.family_id
  from member_devices d join members m on m.id = d.member_id
  where d.auth_uid = auth.uid()
$$;

-- Gehört die Übung zur Familie des angemeldeten Mitglieds?
create function is_my_exercise(p_exercise_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from exercises e join dogs d on d.id = e.dog_id
    where e.id = p_exercise_id and d.family_id = my_family_id()
  )
$$;


-- ---------------------------------------------------------------------
-- 3. Row Level Security
--    Ohne passende Regel ist alles verboten. Wir erlauben nur:
--      * Lesen innerhalb der eigenen Familie
--      * Einträge: anlegen; eigene ändern/löschen
--    Alles andere läuft über die Funktionen in Abschnitt 4–6.
-- ---------------------------------------------------------------------

alter table families       enable row level security;
alter table members        enable row level security;
alter table member_devices enable row level security;
alter table dogs           enable row level security;
alter table exercises      enable row level security;
alter table stages         enable row level security;
alter table entries        enable row level security;
alter table proposals      enable row level security;
alter table votes          enable row level security;

create policy "families: eigene lesen" on families
  for select using (id = my_family_id());

create policy "members: Familie lesen" on members
  for select using (family_id = my_family_id());

create policy "member_devices: eigenes Gerät lesen" on member_devices
  for select using (auth_uid = auth.uid());

create policy "dogs: Familie lesen" on dogs
  for select using (family_id = my_family_id());

create policy "exercises: Familie lesen" on exercises
  for select using (is_my_exercise(id));

create policy "stages: Familie lesen" on stages
  for select using (is_my_exercise(exercise_id));

create policy "entries: Familie lesen" on entries
  for select using (is_my_exercise(exercise_id));

create policy "entries: selbst anlegen" on entries
  for insert with check (member_id = my_member_id() and is_my_exercise(exercise_id));

create policy "entries: eigene ändern" on entries
  for update using (member_id = my_member_id())
  with check (member_id = my_member_id() and is_my_exercise(exercise_id));

create policy "entries: eigene löschen" on entries
  for delete using (member_id = my_member_id());

create policy "proposals: Familie lesen" on proposals
  for select using (family_id = my_family_id());

create policy "votes: Familie lesen" on votes
  for select using (
    exists (select 1 from proposals p
            where p.id = votes.proposal_id and p.family_id = my_family_id())
  );


-- ---------------------------------------------------------------------
-- 4. Anmeldung
-- ---------------------------------------------------------------------

-- Liefert die Namen der Familienmitglieder zu einem Familien-Code,
-- damit man sich auf einem neuen Gerät selbst auswählen kann.
-- Falscher Code -> Fehler "Falscher Familien-Code".
create or replace function family_members_for_code(p_code text)
returns table (display_name text)
language plpgsql stable security definer set search_path = public as $$
declare
  v_family_id uuid;
begin
  select id into v_family_id from families where lower(join_code) = lower(trim(p_code));
  if v_family_id is null then
    raise exception 'Falscher Familien-Code';
  end if;
  return query
    select m.display_name from members m
    where m.family_id = v_family_id
    order by m.display_name;
end $$;

-- Prüft den Code und verknüpft dieses Gerät mit dem Mitglied <p_name>.
-- Gibt es den Namen noch nicht, wird das Mitglied neu angelegt.
create function join_family(p_code text, p_name text)
returns members
language plpgsql security definer set search_path = public as $$
declare
  v_family families;
  v_member members;
  v_name   text := trim(p_name);
begin
  if auth.uid() is null then
    raise exception 'Nicht angemeldet';
  end if;

  select * into v_family from families where lower(join_code) = lower(trim(p_code));
  if not found then
    raise exception 'Falscher Familien-Code';
  end if;

  if v_name is null or length(v_name) = 0 then
    raise exception 'Bitte einen Namen angeben';
  end if;

  select * into v_member from members
  where family_id = v_family.id and lower(display_name) = lower(v_name);

  if not found then
    insert into members (family_id, display_name)
    values (v_family.id, v_name)
    returning * into v_member;
  end if;

  -- Gerät verknüpfen (bzw. auf anderes Mitglied umstellen)
  insert into member_devices (auth_uid, member_id)
  values (auth.uid(), v_member.id)
  on conflict (auth_uid) do update
    set member_id = excluded.member_id, linked_at = now();

  return v_member;
end $$;


-- ---------------------------------------------------------------------
-- 5. Übungen anlegen (ohne Abstimmung)
--    p_stages: JSON-Liste, z. B.
--    [{"title": "Ruhige Straße", "description": "..."}, {"title": "..."}]
-- ---------------------------------------------------------------------

create function create_exercise(
  p_name        text,
  p_description text,
  p_stages      jsonb,
  p_dog_id      uuid default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_member uuid := my_member_id();
  v_dog    uuid := p_dog_id;
  v_id     uuid;
begin
  if v_member is null then
    raise exception 'Nicht mit einer Familie verknüpft';
  end if;

  -- Ohne Angabe: der (erste) Hund der Familie
  if v_dog is null then
    select id into v_dog from dogs where family_id = my_family_id() order by name limit 1;
  end if;
  if not exists (select 1 from dogs where id = v_dog and family_id = my_family_id()) then
    raise exception 'Hund nicht gefunden';
  end if;

  if coalesce(length(trim(p_name)), 0) = 0 then
    raise exception 'Bitte einen Namen für die Übung angeben';
  end if;
  if jsonb_typeof(p_stages) <> 'array' or jsonb_array_length(p_stages) = 0 then
    raise exception 'Mindestens eine Stufe angeben';
  end if;

  insert into exercises (dog_id, name, description, created_by)
  values (v_dog, trim(p_name), coalesce(trim(p_description), ''), v_member)
  returning id into v_id;

  perform insert_stages(v_id, p_stages);
  return v_id;
end $$;

-- Hilfsfunktion: legt die Stufen 1, 2, 3 … aus einer JSON-Liste an
create function insert_stages(p_exercise_id uuid, p_stages jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_stage jsonb;
  v_nr    int := 0;
begin
  for v_stage in select * from jsonb_array_elements(p_stages) loop
    v_nr := v_nr + 1;
    if coalesce(length(trim(v_stage->>'title')), 0) = 0 then
      raise exception 'Stufe % braucht einen Titel', v_nr;
    end if;
    insert into stages (exercise_id, number, title, description)
    values (p_exercise_id, v_nr, trim(v_stage->>'title'),
            coalesce(trim(v_stage->>'description'), ''));
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- 6. Abstimmungen
-- ---------------------------------------------------------------------

-- Momentaufnahme einer Übung (für "vorher/nachher" im Vorschlag)
create function exercise_snapshot(p_exercise_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'name', e.name,
    'description', e.description,
    'current_stage', e.current_stage,
    'archived', e.archived,
    'stages', coalesce((
      select jsonb_agg(jsonb_build_object('title', s.title, 'description', s.description)
                       order by s.number)
      from stages s where s.exercise_id = e.id), '[]'::jsonb)
  )
  from exercises e where e.id = p_exercise_id
$$;

-- Neuen Vorschlag anlegen. Der Vorschlagende stimmt automatisch mit Ja.
--   p_type = 'edit_exercise':    p_changes = {"name": "...", "description": "...",
--                                             "stages": [{"title": "...", "description": "..."}]}
--   p_type = 'archive_exercise': p_changes wird ignoriert
--   p_type = 'stage_up':         p_changes wird ignoriert
create function create_proposal(p_type text, p_exercise_id uuid, p_changes jsonb default '{}')
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_member uuid := my_member_id();
  v_ex     exercises;
  v_count  int;
  v_before jsonb;
  v_after  jsonb;
  v_id     uuid;
begin
  if v_member is null then
    raise exception 'Nicht mit einer Familie verknüpft';
  end if;
  if not is_my_exercise(p_exercise_id) then
    raise exception 'Übung nicht gefunden';
  end if;

  -- Erst abgelaufene Vorschläge auswerten, damit die Prüfungen unten stimmen
  perform resolve_proposals();

  select * into v_ex from exercises where id = p_exercise_id;
  if v_ex.archived then
    raise exception 'Die Übung ist archiviert';
  end if;
  if exists (select 1 from proposals
             where exercise_id = p_exercise_id and type = p_type and status = 'open') then
    raise exception 'Für diese Übung läuft bereits so eine Abstimmung';
  end if;

  v_before := exercise_snapshot(p_exercise_id);
  select count(*) into v_count from stages where exercise_id = p_exercise_id;

  if p_type = 'edit_exercise' then
    if coalesce(length(trim(p_changes->>'name')), 0) = 0 then
      raise exception 'Bitte einen Namen für die Übung angeben';
    end if;
    if jsonb_typeof(p_changes->'stages') <> 'array'
       or jsonb_array_length(p_changes->'stages') = 0 then
      raise exception 'Mindestens eine Stufe angeben';
    end if;
    if exists (select 1 from jsonb_array_elements(p_changes->'stages') s
               where coalesce(length(trim(s->>'title')), 0) = 0) then
      raise exception 'Jede Stufe braucht einen Titel';
    end if;
    v_after := jsonb_build_object(
      'name', trim(p_changes->>'name'),
      'description', coalesce(trim(p_changes->>'description'), ''),
      'stages', p_changes->'stages');

  elsif p_type = 'archive_exercise' then
    v_after := jsonb_build_object('archived', true);

  elsif p_type = 'stage_up' then
    if v_ex.current_stage >= v_count then
      raise exception 'Die letzte Stufe ist bereits erreicht';
    end if;
    v_after := jsonb_build_object('current_stage', v_ex.current_stage + 1);

  else
    raise exception 'Unbekannter Vorschlagstyp: %', p_type;
  end if;

  insert into proposals (family_id, type, exercise_id, payload, created_by)
  values (my_family_id(), p_type, p_exercise_id,
          jsonb_build_object('before', v_before, 'after', v_after), v_member)
  returning id into v_id;

  insert into votes (proposal_id, member_id, vote) values (v_id, v_member, 'yes');

  perform resolve_proposals();   -- z. B. bei nur einem Mitglied sofort angenommen
  return v_id;
end $$;

-- Stimme abgeben (oder ändern, solange der Vorschlag offen ist).
-- Gibt den Status des Vorschlags danach zurück.
create function cast_vote(p_proposal_id uuid, p_vote text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_member uuid := my_member_id();
  v_status text;
begin
  if v_member is null then
    raise exception 'Nicht mit einer Familie verknüpft';
  end if;
  if p_vote not in ('yes', 'no') then
    raise exception 'Stimme muss yes oder no sein';
  end if;
  if not exists (select 1 from proposals
                 where id = p_proposal_id and family_id = my_family_id()) then
    raise exception 'Vorschlag nicht gefunden';
  end if;

  perform resolve_proposals();   -- Frist evtl. schon abgelaufen?

  select status into v_status from proposals where id = p_proposal_id;
  if v_status <> 'open' then
    return v_status;             -- schon entschieden, Stimme zählt nicht mehr
  end if;

  insert into votes (proposal_id, member_id, vote)
  values (p_proposal_id, v_member, p_vote)
  on conflict (proposal_id, member_id) do update
    set vote = excluded.vote, created_at = now();

  perform resolve_proposals();
  select status into v_status from proposals where id = p_proposal_id;
  return v_status;
end $$;

-- Führt einen angenommenen Vorschlag aus. Gibt false zurück, wenn er
-- nicht mehr passt (z. B. Übung inzwischen archiviert) -> dann abgelehnt.
create function apply_proposal(p proposals) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_ex    exercises;
  v_count int;
begin
  select * into v_ex from exercises where id = p.exercise_id for update;
  if not found or v_ex.archived then
    return false;
  end if;

  if p.type = 'edit_exercise' then
    update exercises
       set name = p.payload->'after'->>'name',
           description = p.payload->'after'->>'description'
     where id = p.exercise_id;
    delete from stages where exercise_id = p.exercise_id;
    perform insert_stages(p.exercise_id, p.payload->'after'->'stages');
    -- Falls es jetzt weniger Stufen gibt: aktuelle Stufe begrenzen
    select count(*) into v_count from stages where exercise_id = p.exercise_id;
    update exercises set current_stage = least(current_stage, v_count)
     where id = p.exercise_id;

  elsif p.type = 'archive_exercise' then
    update exercises set archived = true where id = p.exercise_id;

  elsif p.type = 'stage_up' then
    select count(*) into v_count from stages where exercise_id = p.exercise_id;
    -- Nur wenn die Übung noch auf der Stufe steht, für die abgestimmt wurde
    if v_ex.current_stage <> (p.payload->'before'->>'current_stage')::int
       or v_ex.current_stage >= v_count then
      return false;
    end if;
    update exercises set current_stage = current_stage + 1 where id = p.exercise_id;
  end if;

  return true;
end $$;

-- Wertet alle offenen Vorschläge der eigenen Familie aus.
-- Regeln:
--   * angenommen, sobald Ja-Stimmen > Hälfte aller Mitglieder
--   * abgelehnt,  sobald Nein-Stimmen >= Hälfte aller Mitglieder
--   * nach Ablauf der Frist: Mehrheit der abgegebenen Stimmen;
--     Gleichstand oder keine Stimmen = abgelehnt
-- Gibt die Anzahl der entschiedenen Vorschläge zurück.
create function resolve_proposals() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_family  uuid := my_family_id();
  v_members int;
  v_yes     int;
  v_no      int;
  v_result  text;
  v_done    int := 0;
  v_applied boolean;
  p         proposals;
begin
  if v_family is null then
    return 0;
  end if;

  select count(*) into v_members from members where family_id = v_family;

  for p in
    select * from proposals
    where family_id = v_family and status = 'open'
    order by created_at
    for update skip locked
  loop
    select count(*) filter (where vote = 'yes'),
           count(*) filter (where vote = 'no')
      into v_yes, v_no
      from votes where proposal_id = p.id;

    v_result := null;
    if v_yes > v_members / 2.0 then
      v_result := 'accepted';
    elsif v_no >= v_members / 2.0 then
      v_result := 'rejected';
    elsif now() >= p.deadline then
      v_result := case when v_yes > v_no then 'accepted' else 'rejected' end;
    end if;

    -- Angenommen -> Änderung ausführen (genau einmal!)
    if v_result = 'accepted' then
      v_applied := apply_proposal(p);
      if not v_applied then
        v_result := 'rejected';
      end if;
    end if;

    if v_result is not null then
      update proposals set status = v_result, resolved_at = now() where id = p.id;
      v_done := v_done + 1;
    end if;
  end loop;

  -- Vorschläge zu inzwischen archivierten Übungen sind hinfällig
  update proposals pr set status = 'rejected', resolved_at = now()
    from exercises e
   where pr.exercise_id = e.id and e.archived
     and pr.family_id = v_family and pr.status = 'open';

  return v_done;
end $$;


-- ---------------------------------------------------------------------
-- 7. Rechte für Funktionen
--    Standardmäßig darf jeder jede Funktion aufrufen – das schränken wir
--    ein. Angemeldete Geräte (auch anonyme) haben die Rolle "authenticated".
-- ---------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  my_member_id(),
  my_family_id(),
  is_my_exercise(uuid),
  family_members_for_code(text),
  join_family(text, text),
  create_exercise(text, text, jsonb, uuid),
  create_proposal(text, uuid, jsonb),
  cast_vote(uuid, text),
  resolve_proposals()
to authenticated;


-- ---------------------------------------------------------------------
-- 8. Rechte für Tabellen
--    Neue Supabase-Projekte vergeben diese nicht mehr automatisch.
--    Welche ZEILEN man sehen/ändern darf, regeln die RLS-Regeln oben.
-- ---------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select on families, members, member_devices, dogs, exercises,
                stages, entries, proposals, votes to authenticated;
grant insert, update, delete on entries to authenticated;
revoke all on all tables in schema public from anon;
