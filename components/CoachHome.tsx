import { MODES } from '../lib/modes';
import { VideoClassCard } from './VideoClassCard';
import { LangSwitch } from './LangSwitch';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text, t } from '../lib/i18n';
import PhoneSetup from './PhoneSetup';
import { useAuth } from '../lib/auth';
import type { ClientRow } from '../lib/data';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { Body, Button, Card, Chip, Field, Label, Loading, Notice, Row, Screen, Title } from './ui';

export default function CoachHome() {
  const { profile, signOut, session } = useAuth();
  const router = useRouter();
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email, active, created_at, coaching_modes, approved')
      .eq('role', 'client')
      .order('full_name');
    const { data: an } = await supabase.from('anamneses').select('client_id, status');
    const st = new Map((an ?? []).map((a) => [a.client_id as string, a.status as string]));
    setClients(((data as ClientRow[]) ?? []).map((c) => ({ ...c, anamnese: st.get(c.id) ?? null })));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function invite() {
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase.functions.invoke('invite-client', {
      body: { email, full_name: name, lang },
    });
    setBusy(false);
    if (error) {
      let code = '';
      try {
        code = (await (error as { context?: Response }).context?.json())?.error ?? '';
      } catch {}
      setMsg({
        kind: 'error',
        text:
          code === 'already_exists'
            ? 'Ce client a déjà un compte.'
            : code === 'invalid_email'
              ? 'Adresse email invalide.'
              : "L'invitation n'a pas pu être envoyée. Réessaie.",
      });
      return;
    }
    setMsg({ kind: 'ok', text: `Invitation envoyée à ${email}.` });
    setName('');
    setEmail('');
    setShowInvite(false);
    await load();
    if (data?.id) router.push(`/client/${data.id}`);
  }

  return (
    <Screen wide>
      <View style={{ alignItems: 'flex-end' }}>
        <LangSwitch />
      </View>
      <Row style={{ justifyContent: 'space-between' }}>
        <Image source={require('../assets/favicon.png')} style={{ width: 44, height: 44 }} accessibilityLabel="Health & Mobility Training" />
        <Text style={{ fontFamily: fonts.label, color: colors.orange, letterSpacing: 1.5, fontSize: 16 }}>ESPACE COACH</Text>
      </Row>
      <Title accent={clients ? `${clients.length} client${clients.length > 1 ? 's' : ''}.` : undefined}>
        {`Bonjour ${(profile?.full_name ?? 'coach').split(' ')[0]}.`}
      </Title>

      <PhoneSetup />
      <Button title="📊 Tableau de bord · fréquentation" variant="blue" onPress={() => router.push('/statistiques')} />

      {showInvite ? (
        <Card>
          <Label>Inviter un client</Label>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Prénom et nom" value={name} onChangeText={setName} placeholder="Sophie Dupont" autoComplete="name" />
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="sophie@exemple.ch"
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </Row>
          <Label>Langue de l'app</Label>
          <Row>
            <Chip label="Français" active={lang === 'fr'} onPress={() => setLang('fr')} />
            <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
          </Row>
          <Body muted>Le client reçoit un email « Ton accès à l'app HMT Coaching », puis se connecte avec un code.</Body>
          <Row>
            <View style={{ flexGrow: 1 }}>
              <Button title="Envoyer l'invitation" onPress={invite} loading={busy} disabled={!email.includes('@') || !name.trim()} />
            </View>
            <Button title="Annuler" variant="ghost" onPress={() => setShowInvite(false)} />
          </Row>
        </Card>
      ) : (
        <Button title="+ Inviter un client" onPress={() => setShowInvite(true)} />
      )}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      <Card style={{ gap: 0, paddingVertical: 6 }}>
        <View style={{ paddingVertical: 10 }}>
          <Label>Mes clients</Label>
        </View>
        {clients === null ? (
          <Loading />
        ) : clients.length === 0 ? (
          <Body muted style={{ paddingBottom: 12 }}>
            Aucun client pour l'instant. Commence par en inviter un.
          </Body>
        ) : (
          clients.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="link"
              onPress={() => router.push(`/client/${c.id}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 12,
                borderTopWidth: 1,
                borderTopColor: colors.line,
                opacity: pressed ? 0.7 : 1,
              })}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 99,
                  backgroundColor: colors.tintBlue,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: fonts.head, color: colors.blueText, fontSize: 17 }}>
                  {(c.full_name ?? c.email ?? '?')
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>{c.full_name ?? c.email}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{c.email}</Text>
                {c.approved === false ? (
                  <Text style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: c.anamnese === 'submitted' ? colors.orange : colors.muted, marginTop: 4 }}>
                    {c.anamnese === 'submitted' ? t('● Anamnèse à valider') : t('● En attente de son anamnèse')}
                  </Text>
                ) : null}
                {c.coaching_modes?.length ? (
                  <View style={{ flexDirection: 'row', gap: 4, marginTop: 4, flexWrap: 'wrap' }}>
                    {MODES.filter((m) => c.coaching_modes!.includes(m.key)).map((m) => (
                      <Text key={m.key} style={{ fontFamily: fonts.bodyBold, fontSize: 16, color: m.key === 'online' ? colors.blueText : colors.orange, borderWidth: 1, borderColor: m.key === 'online' ? colors.blue : colors.orange, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 }}>
                        {m.short}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </View>
              <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          ))
        )}
      </Card>

{clients && clients.length > 0 && session?.user.id ? <VideoClassCard clients={clients} me={session.user.id} /> : null}

      <Button title="Se déconnecter" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
