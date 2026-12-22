// Réduire une image avant de l'envoyer.
//
// Extrait de `app/photo-plat.tsx` le 21.12, quand la bibliothèque de mouvements a eu
// besoin de la même chose. Trois raisons de réduire, et elles valent pour les deux :
// une photo de téléphone pèse 4 à 6 Mo et le dépôt échoue sur un réseau de studio ;
// une image analysée par un modèle se paie en pixels ; et au-delà de 1024 px de côté
// ni l'œil ni le modèle n'y gagnent quoi que ce soit.
//
// Web uniquement : le canvas n'existe pas sur natif. Sur natif le fichier part tel
// quel — l'app n'est exportée qu'en web aujourd'hui, ce chemin est une sécurité, pas
// le cas courant, et les buckets plafonnent de toute façon.

import { Platform } from 'react-native';

/** Côté le plus long par défaut. */
export const COTE_MAX = 1024;

/**
 * Réduit à `coteMax` px de côté, en JPEG. Ne déforme rien : le rapport est conservé,
 * et une image déjà plus petite n'est pas agrandie.
 *
 * Renvoie le fichier d'origine si le canvas n'est pas disponible ou si l'encodage
 * échoue. Un envoi qui passe avec une image lourde vaut mieux qu'un envoi qui
 * n'arrive jamais.
 */
export async function reduireImage(fichier: Blob, coteMax = COTE_MAX): Promise<{ data: Blob; ext: string }> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return { data: fichier, ext: 'jpg' };

  const img = document.createElement('img');
  const src = URL.createObjectURL(fichier);
  try {
    await new Promise<void>((ok, ko) => {
      img.onload = () => ok();
      img.onerror = () => ko(new Error('image_illisible'));
      img.src = src;
    });
    const facteur = Math.min(1, coteMax / Math.max(img.naturalWidth, img.naturalHeight));
    const l = Math.round(img.naturalWidth * facteur);
    const h = Math.round(img.naturalHeight * facteur);

    const canvas = document.createElement('canvas');
    canvas.width = l;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { data: fichier, ext: 'jpg' };
    ctx.drawImage(img, 0, 0, l, h);

    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    return blob ? { data: blob, ext: 'jpg' } : { data: fichier, ext: 'jpg' };
  } finally {
    URL.revokeObjectURL(src);
  }
}
