// Photos de repas : signer les URL du bucket privé.
//
// Même mécanisme que les avatars, même module sous-jacent. Le bucket `meal-photos`
// est privé (voir supabase/meal_photos.sql) : le coach voit toutes les photos, un
// client ne voit que les siennes, et chaque affichage passe par une URL signée
// d'une heure.
import { creerSigneur } from './signer';

const signeur = creerSigneur('meal-photos');

export const signerPhotosRepas = signeur.signer;
export const signerPhotoRepas = signeur.signerUn;
export const oublierPhotosRepas = signeur.oublier;
export const oublierPhotoRepas = signeur.oublierUn;
