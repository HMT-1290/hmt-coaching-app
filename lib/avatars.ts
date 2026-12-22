// Photos de profil : signer les URL du bucket privé, et les garder en mémoire.
//
// Le bucket `avatars` est privé (voir supabase/avatars.sql) : une photo ne
// s'affiche qu'avec une URL signée. Le mécanisme de signature et son cache vivent
// dans `lib/signer.ts` depuis le 21.12, parce que les photos de repas en avaient
// besoin à l'identique — ce fichier ne garde que ce qui est propre aux avatars.

import { creerSigneur } from './signer';
import { supabase } from './supabase';

const BUCKET = 'avatars';
const signeur = creerSigneur(BUCKET);

/** Vide le cache. À appeler à la déconnexion. */
export const oublierAvatars = signeur.oublier;

/**
 * Signe une liste de chemins et renvoie `chemin → URL`. Un chemin qui échoue est
 * simplement absent du résultat : une photo manquante retombe sur les initiales,
 * ce n'est pas une erreur à remonter à l'utilisateur.
 */
export const signerAvatars = signeur.signer;

/** Signe un seul chemin. */
export const signerAvatar = signeur.signerUn;

/** Chemin d'une nouvelle photo. Le premier dossier EST l'identifiant : toutes
 *  les politiques du bucket s'y adossent, et un trigger le vérifie en base. */
export function cheminAvatar(profilId: string, nomFichier: string) {
  const ext = (nomFichier.split('.').pop() ?? 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
  return `${profilId}/${Date.now()}.${ext}`;
}

/**
 * Remplace la photo d'un profil : dépose la nouvelle, écrit le chemin, puis
 * efface l'ancienne. Dans cet ordre, et pas l'inverse : si le dépôt échoue,
 * l'ancienne photo est toujours là. Effacer d'abord laisserait le profil sans
 * rien en cas de panne de réseau au mauvais moment.
 */
export async function poserAvatar(profilId: string, fichier: Blob | ArrayBuffer, nomFichier: string, mime: string) {
  const ancien = await lireCheminAvatar(profilId);
  const chemin = cheminAvatar(profilId, nomFichier);

  const up = await supabase.storage.from(BUCKET).upload(chemin, fichier, { contentType: mime, upsert: false });
  if (up.error) throw up.error;

  const { error } = await supabase.from('profiles').update({ avatar_path: chemin }).eq('id', profilId);
  if (error) {
    // La ligne n'a pas pris le chemin : on ne laisse pas le fichier orphelin.
    await supabase.storage.from(BUCKET).remove([chemin]);
    throw error;
  }

  if (ancien && ancien !== chemin) {
    await supabase.storage.from(BUCKET).remove([ancien]);
    signeur.oublierUn(ancien);
  }
  return chemin;
}

/** Retire la photo : la ligne d'abord, le fichier ensuite. Si le fichier
 *  résiste, le profil n'en montre plus aucune, ce qui est ce qu'on voulait. */
export async function retirerAvatar(profilId: string) {
  const ancien = await lireCheminAvatar(profilId);
  const { error } = await supabase.from('profiles').update({ avatar_path: null }).eq('id', profilId);
  if (error) throw error;
  if (ancien) {
    await supabase.storage.from(BUCKET).remove([ancien]);
    signeur.oublierUn(ancien);
  }
}

async function lireCheminAvatar(profilId: string): Promise<string | null> {
  const { data } = await supabase.from('profiles').select('avatar_path').eq('id', profilId).maybeSingle();
  return (data as { avatar_path: string | null } | null)?.avatar_path ?? null;
}
