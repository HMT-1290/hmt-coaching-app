// Images de mouvements : déposer, retirer, et fabriquer l'URL d'affichage.
//
// Le bucket `exercise-images` est PUBLIC (voir supabase/exercise_images.sql), à la
// différence des deux autres : l'illustration d'un squat n'est pas une donnée
// personnelle. Pas de signature, donc, et pas de cache à tenir — l'URL est stable,
// le navigateur et Cloudflare s'en chargent.

import { CREDIT_CATALOGUE } from './exercisecatalogue';
import { reduireImage } from './images';
import { supabase } from './supabase';

const BUCKET = 'exercise-images';

/** URL publique d'une image. `null` si l'exercice n'en a pas. */
export function urlImageExercice(chemin: string | null | undefined): string | null {
  if (!chemin) return null;
  return supabase.storage.from(BUCKET).getPublicUrl(chemin).data.publicUrl || null;
}

/**
 * Dépose l'image d'un exercice et met à jour sa ligne. L'ancienne est effacée APRÈS
 * que la nouvelle est en place : si quelque chose casse en route, l'exercice garde
 * l'image qu'il avait plutôt que de se retrouver nu.
 *
 * `credit` dit d'où vient l'image et à quel titre on l'affiche. Il n'est pas obligé
 * par la base, mais l'écran le réclame, et pour une bonne raison : dans six mois,
 * une image sans provenance est une image qu'on n'osera plus garder.
 */
export async function poserImageExercice(exerciceId: string, fichier: Blob, credit: string) {
  const ancien = await lireCheminImage(exerciceId);
  const { data: reduit, ext } = await reduireImage(fichier);
  const chemin = `${exerciceId}/${Date.now()}.${ext}`;

  const up = await supabase.storage.from(BUCKET).upload(chemin, reduit, {
    contentType: ext === 'jpg' ? 'image/jpeg' : fichier.type || 'image/jpeg',
    upsert: false,
  });
  if (up.error) throw up.error;

  const { error } = await supabase
    .from('exercises')
    .update({ image_path: chemin, image_credit: credit.trim() || null })
    .eq('id', exerciceId);
  if (error) {
    // La ligne n'a pas pris le chemin : on ne laisse pas le fichier orphelin.
    await supabase.storage.from(BUCKET).remove([chemin]);
    throw error;
  }

  if (ancien && ancien !== chemin) await supabase.storage.from(BUCKET).remove([ancien]);
  return chemin;
}

/** Retire l'image : la ligne d'abord, le fichier ensuite. Si le fichier résiste,
 *  l'exercice n'en montre plus aucune, ce qui est ce qu'on voulait. */
export async function retirerImageExercice(exerciceId: string) {
  const ancien = await lireCheminImage(exerciceId);
  const { error } = await supabase
    .from('exercises')
    .update({ image_path: null, image_credit: null })
    .eq('id', exerciceId);
  if (error) throw error;
  if (ancien) await supabase.storage.from(BUCKET).remove([ancien]);
}

async function lireCheminImage(exerciceId: string): Promise<string | null> {
  const { data } = await supabase.from('exercises').select('image_path').eq('id', exerciceId).maybeSingle();
  return (data as { image_path: string | null } | null)?.image_path ?? null;
}

/**
 * Recopie une image du catalogue libre dans le bucket, et la rattache au mouvement.
 *
 * On RECOPIE, on ne pointe pas vers GitHub. La licence le permet — domaine public —
 * et un lien vers un dépôt tiers en production casse le jour où ils renomment un
 * dossier, sans que personne s'en aperçoive avant qu'un client ouvre sa séance.
 *
 * Le crédit est posé d'office et il n'est pas négociable ici : c'est le seul moment
 * où le code sait d'où vient le fichier.
 */
export async function importerImageLibre(exerciceId: string, url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('telechargement');
  const blob = await r.blob();
  if (blob.size === 0) throw new Error('image_vide');
  return poserImageExercice(exerciceId, blob, CREDIT_CATALOGUE);
}
