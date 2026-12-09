// Photos de profil : signer les URL du bucket privé, et les garder en mémoire.
//
// Le bucket `avatars` est privé (voir supabase/avatars.sql) : une photo ne
// s'affiche qu'avec une URL signée. Signer coûte un aller-retour, et la liste
// des clients en demande dix d'un coup — d'où deux précautions ici :
//
//   1. `createSignedUrls` au pluriel. Dix chemins, une requête.
//   2. Un cache en mémoire, vidé avant l'expiration. Revenir sur la liste des
//      clients ne resigne rien tant que les URL sont encore valables.
//
// Le cache vit le temps de la session. Il n'est pas persisté : une URL signée
// stockée sur le disque du téléphone survivrait à la déconnexion.

import { supabase } from './supabase';

const BUCKET = 'avatars';
/** Durée demandée à Supabase. */
const VALIDITE_S = 3600;
/** On resigne 5 min avant l'échéance : une URL qui expire pendant l'affichage
 *  donne une image cassée, et personne ne comprend pourquoi. */
const MARGE_MS = 5 * 60 * 1000;

const cache = new Map<string, { url: string; expire: number }>();

/** Vide le cache. À appeler à la déconnexion. */
export function oublierAvatars() {
  cache.clear();
}

/**
 * Signe une liste de chemins et renvoie `chemin → URL`. Les chemins déjà en
 * cache ne repartent pas au serveur. Un chemin qui échoue est simplement absent
 * du résultat : une photo manquante retombe sur les initiales, ce n'est pas une
 * erreur à remonter à l'utilisateur.
 */
export async function signerAvatars(chemins: (string | null | undefined)[]): Promise<Map<string, string>> {
  const maintenant = Date.now();
  const out = new Map<string, string>();
  const aSigner: string[] = [];

  for (const c of chemins) {
    if (!c) continue;
    const hit = cache.get(c);
    if (hit && hit.expire - MARGE_MS > maintenant) out.set(c, hit.url);
    else if (!aSigner.includes(c)) aSigner.push(c);
  }
  if (aSigner.length === 0) return out;

  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(aSigner, VALIDITE_S);
  if (error || !data) return out;

  for (const row of data) {
    if (!row.signedUrl || row.error) continue;
    // `path` peut être null dans le type retourné ; on retrouve alors la place
    // par l'ordre, que Supabase conserve.
    const chemin = row.path ?? aSigner[data.indexOf(row)];
    if (!chemin) continue;
    cache.set(chemin, { url: row.signedUrl, expire: maintenant + VALIDITE_S * 1000 });
    out.set(chemin, row.signedUrl);
  }
  return out;
}

/** Signe un seul chemin. Raccourci sur `signerAvatars`. */
export async function signerAvatar(chemin: string | null | undefined): Promise<string | null> {
  if (!chemin) return null;
  const m = await signerAvatars([chemin]);
  return m.get(chemin) ?? null;
}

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
    cache.delete(ancien);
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
    cache.delete(ancien);
  }
}

async function lireCheminAvatar(profilId: string): Promise<string | null> {
  const { data } = await supabase.from('profiles').select('avatar_path').eq('id', profilId).maybeSingle();
  return (data as { avatar_path: string | null } | null)?.avatar_path ?? null;
}
