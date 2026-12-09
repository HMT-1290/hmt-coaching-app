// Déposer, remplacer ou retirer une photo de profil.
//
// Le même composant sert trois cas : le client pose la sienne, Eric pose la
// sienne, et Eric pose celle d'un client depuis sa fiche — pour ceux qui ne le
// feront jamais eux-mêmes. Seuls les mots changent, pas le mécanisme.

import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { poserAvatar, retirerAvatar, signerAvatar } from '../lib/avatars';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { space } from '../lib/theme';
import { Avatar, Body, Button, Card, Label, Notice, Row } from './ui';

/** Côté le plus long de la photo enregistrée. Elle s'affiche à 44 px dans une
 *  liste et à 96 px ici : 512 couvre les écrans à forte densité sans stocker
 *  les 4 Mo bruts d'un appareil photo de téléphone. */
const COTE = 512;

/**
 * Recadre au carré, centré, et réduit à 512 px — sur le web uniquement, où le
 * canvas est disponible. C'est aussi ce qui règle le recadrage : un avatar est
 * un cercle, une photo de téléphone est un rectangle, et laisser le navigateur
 * écraser l'image déformerait les visages.
 *
 * Sur natif, la photo part telle quelle : `resizeMode: 'cover'` s'occupe du
 * cadrage à l'affichage, au prix du poids du fichier. L'app n'est exportée
 * qu'en web aujourd'hui, ce chemin est une sécurité, pas le cas courant.
 */
async function carre(fichier: Blob): Promise<{ data: Blob; mime: string; nom: string }> {
  if (Platform.OS !== 'web' || typeof document === 'undefined')
    return { data: fichier, mime: fichier.type || 'image/jpeg', nom: 'photo.jpg' };

  const img = document.createElement('img');
  const src = URL.createObjectURL(fichier);
  try {
    await new Promise<void>((ok, ko) => {
      img.onload = () => ok();
      img.onerror = () => ko(new Error('image_illisible'));
      img.src = src;
    });
    const cote = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - cote) / 2;
    const sy = (img.naturalHeight - cote) / 2;
    const cible = Math.min(COTE, cote);

    const canvas = document.createElement('canvas');
    canvas.width = cible;
    canvas.height = cible;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { data: fichier, mime: fichier.type || 'image/jpeg', nom: 'photo.jpg' };
    ctx.drawImage(img, sx, sy, cote, cote, 0, 0, cible, cible);

    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85));
    if (!blob) return { data: fichier, mime: fichier.type || 'image/jpeg', nom: 'photo.jpg' };
    return { data: blob, mime: 'image/jpeg', nom: 'photo.jpg' };
  } finally {
    URL.revokeObjectURL(src);
  }
}

export function AvatarPicker({
  profilId,
  nom,
  pour = 'moi',
  onChange,
}: {
  profilId: string;
  nom: string | null | undefined;
  /** 'moi' : c'est ma photo. 'client' : Eric pose celle de quelqu'un d'autre. */
  pour?: 'moi' | 'client';
  onChange?: () => void;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let vivant = true;
    (async () => {
      const { data } = await supabase.from('profiles').select('avatar_path').eq('id', profilId).maybeSingle();
      const chemin = (data as { avatar_path: string | null } | null)?.avatar_path ?? null;
      const signee = await signerAvatar(chemin);
      if (vivant) setUrl(signee);
    })();
    return () => {
      vivant = false;
    };
  }, [profilId]);

  async function choisir() {
    setMsg(null);
    const res = await DocumentPicker.getDocumentAsync({ type: ['image/*'], copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    // La limite du bucket est à 5 Mo : on le dit avant l'envoi plutôt que de
    // laisser le serveur refuser sans explication.
    if ((a.size ?? 0) > 5 * 1024 * 1024 && Platform.OS !== 'web')
      return setMsg({ kind: 'error', text: t('Photo trop lourde (5 Mo maximum).') });

    setBusy(true);
    try {
      const brut = Platform.OS === 'web' && a.file ? a.file : await (await fetch(a.uri)).blob();
      const { data, mime, nom: nomFichier } = await carre(brut);
      await poserAvatar(profilId, data, nomFichier, mime);
      setUrl(await signerAvatar(await cheminActuel(profilId)));
      setMsg({ kind: 'ok', text: pour === 'client' ? t('Photo enregistrée pour ce client.') : t('Photo enregistrée.') });
      onChange?.();
    } catch {
      setMsg({ kind: 'error', text: t('La photo n’a pas pu être enregistrée. Réessaie.') });
    }
    setBusy(false);
  }

  async function retirer() {
    setMsg(null);
    setBusy(true);
    try {
      await retirerAvatar(profilId);
      setUrl(null);
      setMsg({ kind: 'ok', text: t('Photo retirée.') });
      onChange?.();
    } catch {
      setMsg({ kind: 'error', text: t('La photo n’a pas pu être retirée. Réessaie.') });
    }
    setBusy(false);
  }

  return (
    <Card>
      <Label>{pour === 'client' ? 'Photo du client' : 'Ta photo'}</Label>
      <Body muted>
        {pour === 'client'
          ? 'Elle apparaît dans ta liste de clients et dans la messagerie. Le client peut la changer ou la retirer depuis son espace.'
          : 'Elle apparaît dans la messagerie et en haut de ton espace. Sans photo, ce sont tes initiales qui s’affichent.'}
      </Body>
      <Notice text={msg?.text ?? null} kind={msg?.kind} />
      <Row>
        <Avatar name={nom} size={96} url={url} />
        <View style={{ flex: 1, gap: space.sm, minWidth: 160 }}>
          <Button title={url ? 'Changer la photo' : 'Choisir une photo'} variant="secondary" icon="photo" loading={busy} onPress={choisir} />
          {url ? <Button title="Retirer" variant="ghost" small disabled={busy} onPress={retirer} /> : null}
        </View>
      </Row>
    </Card>
  );
}

async function cheminActuel(profilId: string) {
  const { data } = await supabase.from('profiles').select('avatar_path').eq('id', profilId).maybeSingle();
  return (data as { avatar_path: string | null } | null)?.avatar_path ?? null;
}
