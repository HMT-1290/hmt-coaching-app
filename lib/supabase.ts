import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const extra = (Constants.expoConfig?.extra ?? {}) as {
  supabaseUrl: string;
  supabasePublishableKey: string;
};

// La clé "publishable" est publique : la sécurité est assurée par les règles RLS de la base.
export const supabase = createClient(extra.supabaseUrl, extra.supabasePublishableKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

export type Profile = {
  id: string;
  role: 'client' | 'coach';
  full_name: string | null;
  email: string | null;
  lang: 'fr' | 'en';
  coaching_modes?: string[] | null;
  approved?: boolean;
  measure_frequency?: 'none' | 'weekly' | 'biweekly' | 'monthly';
  measure_tape?: boolean;
  approved_at?: string | null;
  start_weight_kg: number | null;
  target_weight_kg: number | null;
  daily_kcal_target: number | null;
};
