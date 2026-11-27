import { Linking } from 'react-native';
import { supabase } from './supabase';

export type Resource = {
  id: string;
  title: string;
  category: string;
  summary: string | null;
  body?: string | null;
  url: string | null;
  storage_path?: string | null;
  lang: 'fr' | 'en' | 'all';
  published: boolean;
  position: number;
  updated_at: string;
  price_chf: number | null;
  pay_url: string | null;
};

/** Colonnes visibles par tous (le contenu passe par get_resource_content). */
export const RESOURCE_COLS = 'id, title, category, summary, url, lang, published, position, updated_at, price_chf, pay_url';

export const isPaid = (r: Pick<Resource, 'price_chf' | 'pay_url'>) => r.pay_url != null || r.price_chf != null;

export async function getContent(id: string): Promise<{ body: string | null; storage_path: string | null; unlocked: boolean } | null> {
  const { data } = await supabase.rpc('get_resource_content', { rid: id });
  return (Array.isArray(data) ? data[0] : data) ?? null;
}

export async function openResourcePdf(path: string) {
  const { data } = await supabase.storage.from('resources').createSignedUrl(path, 3600);
  if (data?.signedUrl) Linking.openURL(data.signedUrl);
}
