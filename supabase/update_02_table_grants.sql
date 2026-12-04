-- Update 2 (Schritt 3): Tabellenrechte für angemeldete Geräte.
-- Neue Supabase-Projekte vergeben diese Rechte nicht mehr automatisch.
-- Welche ZEILEN man sehen/ändern darf, regeln weiterhin die RLS-Regeln.

grant usage on schema public to authenticated;
grant select on families, members, member_devices, dogs, exercises,
                stages, entries, proposals, votes to authenticated;
grant insert, update, delete on entries to authenticated;

-- Nicht angemeldete Besucher bekommen gar nichts
revoke all on all tables in schema public from anon;
