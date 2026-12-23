import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, dl, t } from '../../lib/i18n';
import Chat from '../../components/Chat';
import { Avatar, Badge, Card, EmptyState, Screen, SearchBox, Section, SectionHead, Skeleton, Title } from '../../components/ui';
import { CallButtons } from '../../components/WhatsAppButton';
import { useAuth } from '../../lib/auth';
import { signerAvatar, signerAvatars } from '../../lib/avatars';
import { supabase } from '../../lib/supabase';
import { colors, fonts, space, typo } from '../../lib/theme';

import { COACH_WHATSAPP } from '../../lib/config';

export default function Messages() {
  const { profile, session } = useAuth();
  if (profile?.role === 'coach') return <Conversations />;
  if (!session) return null;
  return <ChatCoach clientId={session.user.id} />;
}

/** La conversation du client avec Eric, avec la photo d'Eric en tête. */
function ChatCoach({ clientId }: { clientId: string }) {
  const [photo, setPhoto] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      (async () => {
        // Le client a le droit de lire la photo du coach, et elle seule :
        // voir la politique « avatars: lecture » dans supabase/avatars.sql.
        const { data } = await supabase.from('profiles').select('avatar_path').eq('role', 'coach').limit(1).maybeSingle();
        const url = await signerAvatar((data as { avatar_path: string | null } | null)?.avatar_path);
        if (vivant) setPhoto(url);
      })();
      return () => {
        vivant = false;
      };
    }, [])
  );

  return (
    <Chat
      clientId={clientId}
      header={
        <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Avatar name="Eric Domi" url={photo} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>ERIC DOMI</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>Ton coach HMT</Text>
          </View>
        </View>
        <CallButtons phone={COACH_WHATSAPP} />
        </View>
      }
    />
  );
}

type Conv = { id: string; full_name: string | null; email: string | null; avatar_path?: string | null; last: { body: string | null; kind: string; created_at: string; sender_id: string } | null; unread: number };

function Conversations() {
  const router = useRouter();
  const { session } = useAuth();
  const [list, setList] = useState<Conv[] | null>(null);
  const [recherche, setRecherche] = useState('');
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());

  const load = useCallback(async () => {
    const { data: clients } = await supabase.from('profiles').select('id, full_name, email, avatar_path').eq('role', 'client').order('full_name');
    const { data: msgs } = await supabase
      .from('messages')
      .select('client_id, body, kind, created_at, sender_id, read_at')
      .order('created_at', { ascending: false })
      .limit(1000);
    const conv: Conv[] = (clients ?? []).map((c) => {
      const mine = (msgs ?? []).filter((m) => m.client_id === c.id);
      return {
        ...c,
        last: mine[0] ?? null,
        unread: mine.filter((m) => m.sender_id !== session?.user.id && !m.read_at).length,
      };
    });
    conv.sort((a, b) => (b.last?.created_at ?? '').localeCompare(a.last?.created_at ?? ''));
    setList(conv);
    setPhotos(await signerAvatars(conv.map((c) => c.avatar_path)));
  }, [session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  /**
   * Quand remonte le dernier message. Une liste de conversations sans date ne se lit
   * pas : on ne sait ni ce qui est frais ni pourquoi l'ordre est celui-là, alors que
   * la liste est justement triée par date. Aujourd'hui l'heure, hier le mot, au-delà
   * la date courte — le format que tout le monde connaît des applis de messagerie.
   */
  const quand = (iso: string | undefined) => {
    if (!iso) return '';
    const d = new Date(iso);
    const jour = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const ecart = (jour(new Date()) - jour(d)) / 86400000;
    if (ecart <= 0) return d.toLocaleTimeString(dl(), { hour: '2-digit', minute: '2-digit' });
    if (ecart === 1) return t('hier');
    if (ecart < 7) return d.toLocaleDateString(dl(), { weekday: 'short' }).replace('.', '');
    return d.toLocaleDateString(dl(), { day: '2-digit', month: '2-digit' });
  };

  const preview = (c: Conv) =>
    !c.last
      ? 'Pas encore de message'
      : c.last.kind === 'text'
        ? c.last.body
        : // Aperçu d'une pièce jointe dans la liste des conversations. L'emoji qui
          // ouvrait chacun de ces quatre libellés était recopié tel quel en anglais
          // et changeait de dessin d'un téléphone à l'autre : le mot suffit.
          { image: 'Photo', video: 'Vidéo', audio: 'Message vocal', pdf: 'PDF' }[c.last.kind] ?? 'Pièce jointe';

  const q = recherche.trim().toLowerCase();
  const visibles = (list ?? []).filter((c) => !q || (c.full_name ?? '').toLowerCase().includes(q) || (c.email ?? '').toLowerCase().includes(q));
  const nonLus = (list ?? []).reduce((n, c) => n + (c.unread ?? 0), 0);

  return (
    <Screen wide>
      <Title accent="Clients.">Messages.</Title>
      {list === null ? (
        <Card>
          <Skeleton lines={6} />
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <EmptyState
            title="Aucune conversation"
            text="Invite un client : sa conversation s'ouvre ici dès qu'il a son accès."
          />
        </Card>
      ) : (
        <Section>
          {/* Le compte des non-lus monte dans l'en-tete : avant, il fallait descendre
              toute la liste pour savoir s'il restait quelqu'un a qui repondre. */}
          <SectionHead title="Conversations" count={nonLus ? `${nonLus} ${nonLus > 1 ? t('messages non lus') : t('message non lu')}` : t('tout est lu')} />
          {list.length >= 5 ? <SearchBox value={recherche} onChangeText={setRecherche} placeholder="Rechercher un client" /> : null}
          <Card style={{ gap: 0 }}>
            {visibles.length === 0 ? (
              <EmptyState title="Personne ici" text="Aucun client ne correspond. Enlève le filtre ou change ta recherche." />
            ) : null}
            {visibles.map((c, idx) => (
              <Pressable
                key={c.id}
                accessibilityRole="link"
                onPress={() => router.push(`/chat/${c.id}`)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.lg,
                  paddingVertical: space.lg,
                  paddingHorizontal: space.sm,
                  marginHorizontal: -space.sm,
                  borderRadius: 10,
                  borderTopWidth: idx === 0 ? 0 : 1,
                  borderTopColor: colors.lineSoft,
                  backgroundColor: pressed ? colors.hover : 'transparent',
                })}
              >
                <Avatar name={c.full_name ?? c.email} url={c.avatar_path ? photos.get(c.avatar_path) : null} />
                <View style={{ flex: 1, gap: space.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm }}>
                    {/* 18 px et non 20 comme dans la liste de clients : ici le nom partage
                        sa ligne avec l'heure, et à 375 px « Ilaria GARGIULO » se coupait. */}
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.body }}>
                      {c.full_name ?? c.email}
                    </Text>
                    <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>{quand(c.last?.created_at)}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Text numberOfLines={1} style={{ flex: 1, fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>
                      {preview(c)}
                    </Text>
                    {c.unread ? <Badge label={String(c.unread)} kind="accent" /> : null}
                  </View>
                </View>
                <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
              </Pressable>
            ))}
          </Card>
        </Section>
      )}
    </Screen>
  );
}
