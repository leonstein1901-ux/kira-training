-- =====================================================================
-- Familie und Hund anlegen – einmalig nach schema.sql ausführen.
--
-- VORHER ANPASSEN:
--   * 'Unsere Familie' -> Name der Familie (nur Anzeige)
--   * 'HIER-CODE'      -> euer Familien-Code. Am besten etwas, das man
--                         leicht eintippen, aber nicht erraten kann,
--                         z. B. 'kira-wiese-4711'. Groß-/Kleinschreibung
--                         ist egal.
--
-- Den echten Code am besten direkt im Supabase SQL Editor eintragen,
-- nicht hier in der Datei (sonst landet er auf GitHub).
-- =====================================================================

with new_family as (
  insert into families (name, join_code)
  values ('Unsere Familie', 'HIER-CODE')
  returning id
)
insert into dogs (family_id, name)
select id, 'Kira' from new_family;

-- Familien-Code später ändern:
-- update families set join_code = 'neuer-code' where name = 'Unsere Familie';
