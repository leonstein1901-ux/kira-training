// Anmeldung: Familien-Code + Namensauswahl.
//
// Ablauf:
//   1. Gerät meldet sich anonym bei Supabase an (passiert automatisch).
//   2. Mit dem Familien-Code holen wir die Namen der Familienmitglieder.
//   3. join_family(code, name) verknüpft dieses Gerät mit dem Mitglied.
//   4. Das Mitglied wird im Gerät (localStorage) gemerkt – auch offline nutzbar.

import { supabase } from './supabase.js';
import { friendlyError } from './utils.js';

const STORAGE_KEY = 'kira.member';

// Das angemeldete Mitglied aus dem Gerätespeicher, oder null
export function getMember() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function saveMember(member) {
  const { id, family_id, display_name } = member;
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, family_id, display_name }));
}

export function forgetMember() {
  localStorage.removeItem(STORAGE_KEY);
}

// Sorgt dafür, dass das Gerät eine (anonyme) Supabase-Anmeldung hat
async function ensureSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;

  const result = await supabase.auth.signInAnonymously();
  if (result.error) throw new Error(friendlyError(result.error));
  return result.data.session;
}

// Prüft den Code und liefert die Namen der Familienmitglieder
export async function lookupFamily(code) {
  await ensureSession();
  const { data, error } = await supabase.rpc('family_members_for_code', { p_code: code });
  if (error) throw new Error(friendlyError(error));
  return data.map((row) => row.display_name);
}

// Verknüpft dieses Gerät mit dem Mitglied <name> (legt es ggf. neu an)
export async function joinFamily(code, name) {
  await ensureSession();
  const { data, error } = await supabase.rpc('join_family', { p_code: code, p_name: name });
  if (error) throw new Error(friendlyError(error));
  saveMember(data);
  return data;
}

// Fragt online nach, ob das Gerät noch mit einem Mitglied verknüpft ist.
// Ergebnis: 'ok' | 'unlinked' | 'offline'
export async function verifyMember() {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) return 'unlinked';

    const { data, error } = await supabase
      .from('member_devices')
      .select('members(id, family_id, display_name)')
      .maybeSingle();

    if (error) return 'offline';         // Netzproblem o. Ä. -> nichts ändern
    if (!data?.members) return 'unlinked';

    saveMember(data.members);            // z. B. Name aktualisieren
    return 'ok';
  } catch {
    return 'offline';
  }
}
