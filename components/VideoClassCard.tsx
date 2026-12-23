import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, space, touch, typo } from '../lib/theme';
import { Body, Button, Card, Chip, Field, Label, Notice, Row } from './ui';
import { Icon } from './Icon';
import { isWaCallLink } from './WhatsAppButton';

type C = { id: string; full_name: string | null; email: string | null };

/** Cours vidéo de groupe : le coach colle un lien d'appel WhatsApp et l'envoie aux clients choisis. */
export function VideoClassCard({ clients, me, onlyClientId }: { clients: C[]; me: string; onlyClientId?: string }) {
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set(onlyClientId ? [onlyClientId] : []));
  const [busy, setBusy] = useState(false);
  const [ouvert, setOuvert] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  function toggle(id: string) {
    const n = new Set(sel);
    n.has(id) ? n.delete(id) : n.add(id);
    setSel(n);
  }

  async function send() {
    setMsg(null);
    const url = link.trim();
    if (!isWaCallLink(url)) return setMsg({ kind: 'error', text: t("Colle un lien d'appel WhatsApp (il commence par https://call.whatsapp.com/).") });
    if (sel.size === 0) return setMsg({ kind: 'error', text: t('Choisis au moins un client.') });
    setBusy(true);
    const body = (note.trim() ? note.trim() + '\n' : '') + url;
    const rows = [...sel].map((client_id) => ({ client_id, sender_id: me, kind: 'text', body }));
    const { error } = await supabase.from('messages').insert(rows);
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: t("L'envoi n'a pas fonctionné. Réessaie.") });
    setMsg({ kind: 'ok', text: t('Lien envoyé. Tes clients reçoivent une notification et un bouton pour rejoindre.') });
    setLink('');
    setNote('');
  }

  /**
   * La carte est REPLIEE par defaut. Deplie, c'est un formulaire complet — explication,
   * bouton WhatsApp, deux champs, parfois la liste des participants — et sur une fiche
   * client il poussait le programme et les mesures hors de l'ecran alors qu'un appel
   * video est l'exception, pas la routine. Replie, il tient en une ligne qui dit ce
   * qu'il fait et ne coute rien a qui ne s'en sert pas aujourd'hui.
   */
  if (!ouvert)
    return (
      <Card>
        <Pressable accessibilityRole="button" onPress={() => setOuvert(true)} style={{ minHeight: touch.min, flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <Icon name="video" size={20} color={colors.muted} />
          <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.caption }}>
            {onlyClientId ? 'Appel vidéo' : 'Cours vidéo de groupe'}
          </Text>
          <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
        </Pressable>
      </Card>
    );

  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Label>{onlyClientId ? 'Appel vidéo' : 'Cours vidéo de groupe'}</Label>
        <Button title="Fermer" variant="ghost" small onPress={() => setOuvert(false)} />
      </Row>
      <Body muted>
        Dans WhatsApp : onglet Appels › « Créer un lien d’appel » › Vidéo, puis copie le lien. Colle-le ici : chaque client reçoit un bouton « Rejoindre le cours vidéo ».
      </Body>
      <Button title="Ouvrir WhatsApp" variant="ghost" small onPress={() => Linking.openURL('https://wa.me/')} />
      <Row>
        <Field label="Lien d'appel WhatsApp" value={link} onChangeText={setLink} placeholder="https://call.whatsapp.com/video/…" autoCapitalize="none" autoCorrect={false} />
      </Row>
      <Row>
        <Field label="Message (facultatif)" value={note} onChangeText={setNote} placeholder="Cours de mobilité ce soir 19h, on commence à l'heure !" />
      </Row>
      {!onlyClientId ? (
        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>Participants</Text>
          <Row style={{ gap: 6 }}>
            <Chip label={sel.size === clients.length && clients.length > 0 ? 'Aucun' : 'Tous'} onPress={() => setSel(sel.size === clients.length ? new Set() : new Set(clients.map((c) => c.id)))} />
            {clients.map((c) => (
              <Chip key={c.id} label={(c.full_name ?? c.email ?? '').split(' ')[0]} active={sel.has(c.id)} onPress={() => toggle(c.id)} />
            ))}
          </Row>
        </View>
      ) : null}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />
      <Button title="Envoyer le lien" onPress={send} loading={busy} />
    </Card>
  );
}
