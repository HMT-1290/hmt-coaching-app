import { MODES } from '../lib/modes';
import { VideoClassCard } from './VideoClassCard';
import { LangSwitch } from './LangSwitch';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text, t } from '../lib/i18n';
import PhoneSetup from './PhoneSetup';
import { AvatarPicker } from './AvatarPicker';
import { useAuth } from '../lib/auth';
import type { ClientRow } from '../lib/data';
import { signerAvatars } from '../lib/avatars';
import { supabase } from '../lib/supabase';
import { colors, fonts, space, typo } from '../lib/theme';
import { Avatar, Badge, Body, Button, Card, Chip, Divider, EmptyState, Field, Label, Notice, Row, Screen, Section, Skeleton, Title } from './ui';

export default function CoachHome() {
  const { profile, signOut, session } = useAuth();
  const router = useRouter();
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());
  const [showInvite, setShowInvite] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email, active, created_at, coaching_modes, approved, avatar_path')
      .eq('role', 'client')
      .order('full_name');
    const { data: an } = await supabase.from('anamneses').select('client_id, status');
    const st = new Map((an ?? []).map((a) => [a.client_id as string, a.status as string]));
    const rows = ((data as ClientRow[]) ?? []).map((c) => ({ ...c, anamnese: st.get(c.id) ?? null }));
    setClients(rows);
    // Une seule requete de signature pour toute la liste, pas une par client.
    setPhotos(await signerAvatars(rows.map((c) => c.avatar_path)));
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
        <Text style={{ fontFamily: fonts.label, color: colors.muted, letterSpacing: 1.5, fontSize: 16 }}>ESPACE COACH</Text>
      </Row>
      <Title accent={clients ? `${clients.length} client${clients.length > 1 ? 's' : ''}.` : undefined}>
        {`Bonjour ${(profile?.full_name ?? 'coach').split(' ')[0]}.`}
      </Title>

      {/* L'ordre de cet écran a changé : la liste des clients passe avant l'installation
          sur le téléphone et les rappels. Le coach ouvre cette app tous les jours pour ses
          clients ; l'installation, il la fait une fois. Elle occupait tout le premier écran
          et repoussait le travail sous la ligne de flottaison. */}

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

      <Section title="Mes clients">
      <Card style={{ gap: 0 }}>
        {clients === null ? (
          <Skeleton lines={5} />
        ) : clients.length === 0 ? (
          <EmptyState
            title="Aucun client pour l'instant"
            text="Invite ton premier client : il reçoit un email avec son accès, et son espace s'ouvre ici."
          />
        ) : (
          clients.map((c, idx) => (
            <Pressable
              key={c.id}
              accessibilityRole="link"
              onPress={() => router.push(`/client/${c.id}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.lg,
                paddingVertical: space.lg,
                paddingHorizontal: space.sm,
                marginHorizontal: -space.sm,
                borderRadius: 10,
                // Pas de filet au-dessus de la PREMIÈRE ligne : il doublait le bord haut
                // de la carte, deux traits à un pixel d'écart.
                borderTopWidth: idx === 0 ? 0 : 1,
                borderTopColor: colors.lineSoft,
                backgroundColor: pressed ? colors.hover : 'transparent',
              })}
            >
              <Avatar name={c.full_name ?? c.email} url={c.avatar_path ? photos.get(c.avatar_path) : null} />
              <View style={{ flex: 1, gap: space.xs }}>
                {/* Le nom porte la ligne, l'email la complète. Avant les deux faisaient
                    presque la même taille et la liste ne se parcourait pas du regard. */}
                <Text style={{ fontFamily: fonts.head, color: colors.text, ...typo.h3 }}>{c.full_name ?? c.email}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>{c.email}</Text>
                {c.approved === false || c.coaching_modes?.length ? (
                  <Row style={{ gap: space.sm, marginTop: space.xs }}>
                    {/* Deux états, deux poids. « À valider » attend un geste DU COACH :
                        il prend l'accent. « En attente de son anamnèse » attend le client,
                        rien à faire ici, donc gris. Les deux étaient bleus, donc égaux. */}
                    {c.approved === false ? (
                      c.anamnese === 'submitted' ? (
                        <Badge label="Anamnèse à valider" kind="accent" />
                      ) : (
                        <Badge label="Anamnèse en attente" />
                      )
                    ) : null}
                    {MODES.filter((m) => (c.coaching_modes ?? []).includes(m.key)).map((m) => (
                      <Badge key={m.key} label={m.short} />
                    ))}
                  </Row>
                ) : null}
              </View>
              <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          ))
        )}
      </Card>
      </Section>

      {clients && clients.length > 0 && session?.user.id ? <VideoClassCard clients={clients} me={session.user.id} /> : null}

      <Section title="Suivi">
        <Button title="Tableau de bord · fréquentation" icon="progres" variant="secondary" onPress={() => router.push('/statistiques')} />
      </Section>

      {/* Réglages du téléphone en fin d'écran : on les traverse une fois, pas chaque jour. */}
      <Section title="Ton compte">
        {session?.user.id ? (
          <AvatarPicker profilId={session.user.id} nom={profile?.full_name ?? session.user.email} onChange={load} />
        ) : null}
        <PhoneSetup />
        <Divider />
        <Button title="Se déconnecter" variant="ghost" onPress={signOut} />
      </Section>
    </Screen>
  );
}
