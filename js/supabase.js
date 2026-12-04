// Der Supabase-Client – wird von allen anderen Dateien importiert.
// Die Bibliothek liegt lokal in js/vendor/ (kein CDN nötig, gut für offline).
import { createClient } from './vendor/supabase.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,      // Anmeldung bleibt auf dem Gerät gespeichert
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
