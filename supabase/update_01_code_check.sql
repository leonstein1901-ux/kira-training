-- Update 1 (Schritt 3): falscher Familien-Code gibt jetzt eine Fehlermeldung.
-- Einmal im Supabase SQL Editor ausführen.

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
