import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { Body, Button, Card, Chip, Field, Label, Notice, Row } from './ui';
import { isWaCallLink } from './WhatsAppButton';

type C = { id: string; full_name: string | null; email: string | null };

/** Cours vidéo de groupe : le coach colle un lien d'appel WhatsApp et l'envoie aux clients choisis. */
export function VideoClassCard({ clients, me, onlyClientId }: { clients: C[]; me: string; onlyClientId?: string }) {
  const [link, setLink] = useState('');
  const [note, setNote] = useState('');
  const [sel, setSel] = useState<Set<string>>(new Set(onlyClientId ? [onlyClientId] : []));
  const [busy, setBusy] = useState(false);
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

  return (
    <Card>
      <Label>{onlyClientId ? 'Appel vidéo' : 'Cours vidéo de groupe'}</Label>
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
          <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 16 }}>Participants</Text>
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
