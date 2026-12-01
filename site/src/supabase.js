import { createClient } from "@supabase/supabase-js";

const fallbackUrl = "https://xkyaumxkysyrfwumvswi.supabase.co";
const fallbackAnonKey = "sb_publishable_U7ucBfUpDtgVklRlhS1uYA_xOSOQ5cU";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || fallbackUrl;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || fallbackAnonKey;

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);
export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;
