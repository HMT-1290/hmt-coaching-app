// Signer les URL d'un bucket privé, et les garder en mémoire.
//
// Extrait de `lib/avatars.ts` le 21.12, quand les photos de repas ont eu besoin
// exactement du même mécanisme. Les deux buckets sont privés : une image ne
// s'affiche qu'avec une URL signée, signer coûte un aller-retour, et une liste en
// demande dix d'un coup. D'où les deux mêmes précautions, écrites une seule fois :
//
//   1. `createSignedUrls` au pluriel. Dix chemins, une requête.
//   2. Un cache en mémoire par bucket, vidé avant l'expiration. Revenir sur la
//      liste ne resigne rien tant que les URL sont encore valables.
//
// Le cache vit le temps de la session. Il n'est pas persisté : une URL signée
// stockée sur le disque du téléphone survivrait à la déconnexion.

import { supabase } from './supabase';

/** Durée demandée à Supabase. */
const VALIDITE_S = 3600;
/** On resigne 5 min avant l'échéance : une URL qui expire pendant l'affichage
 *  donne une image cassée, et personne ne comprend pourquoi. */
const MARGE_MS = 5 * 60 * 1000;

export type Signeur = {
  /** Signe une liste de chemins et renvoie `chemin → URL`. Un chemin qui échoue est
   *  simplement absent du résultat : une image manquante retombe sur son substitut,
   *  ce n'est pas une erreur à remonter à l'utilisateur. */
  signer: (chemins: (string | null | undefined)[]) => Promise<Map<string, string>>;
  /** Signe un seul chemin. */
  signerUn: (chemin: string | null | undefined) => Promise<string | null>;
  /** Vide le cache. À appeler à la déconnexion. */
  oublier: () => void;
  /** Oublie un seul chemin. Pour un fichier qu'on vient de supprimer : garder son
   *  URL signée en cache ferait réapparaître une image morte pendant une heure. */
  oublierUn: (chemin: string) => void;
};

export function creerSigneur(bucket: string): Signeur {
  const cache = new Map<string, { url: string; expire: number }>();

  async function signer(chemins: (string | null | undefined)[]): Promise<Map<string, string>> {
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

    const { data, error } = await supabase.storage.from(bucket).createSignedUrls(aSigner, VALIDITE_S);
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

  return {
    signer,
    signerUn: async (chemin) => {
      if (!chemin) return null;
      return (await signer([chemin])).get(chemin) ?? null;
    },
    oublier: () => cache.clear(),
    oublierUn: (chemin) => {
      cache.delete(chemin);
    },
  };
}
