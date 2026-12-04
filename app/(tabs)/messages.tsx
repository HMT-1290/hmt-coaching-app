import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '../../lib/i18n';
import Chat from '../../components/Chat';
import { Body, Card, Label, Loading, Screen, Title } from '../../components/ui';
import { CallButtons } from '../../components/WhatsAppButton';
import { useAuth } from '../../lib/auth';
import { supabase } from '../../lib/supabase';
import { colors, fonts } from '../../lib/theme';

import { COACH_WHATSAPP } from '../../lib/config';

export default function Messages() {
  const { profile, session } = useAuth();
  if (profile?.role === 'coach') return <Conversations />;
  if (!session) return null;
  return (
    <Chat
      clientId={session.user.id}
      header={
        <View style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tintBrandSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fonts.head, color: colors.brand, fontSize: 16 }}>ED</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 20 }}>ERIC DOMI</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>Ton coach HMT</Text>
          </View>
        </View>
        <CallButtons phone={COACH_WHATSAPP} />
        </View>
      }
    />
  );
}

type Conv = { id: string; full_name: string | null; email: string | null; last: { body: string | null; kind: string; created_at: string; sender_id: string } | null; unread: number };

function Conversations() {
  const router = useRouter();
  const { session } = useAuth();
  const [list, setList] = useState<Conv[] | null>(null);

  const load = useCallback(async () => {
    const { data: clients } = await supabase.from('profiles').select('id, full_name, email').eq('role', 'client').order('full_name');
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
  }, [session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const preview = (c: Conv) =>
    !c.last
      ? 'Pas encore de message'
      : c.last.kind === 'text'
        ? c.last.body
        : { image: '📷 Photo', video: '🎬 Vidéo', audio: '🎙 Message vocal', pdf: '📄 PDF' }[c.last.kind] ?? 'Pièce jointe';

  return (
    <Screen wide>
      <Title accent="Clients.">Messages.</Title>
      {list === null ? (
        <Loading />
      ) : list.length === 0 ? (
        <Card>
          <Body muted>Invite un client pour commencer une conversation.</Body>
        </Card>
      ) : (
        <Card style={{ gap: 0, paddingVertical: 6 }}>
          <View style={{ paddingVertical: 10 }}>
            <Label>Conversations</Label>
          </View>
          {list.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="link"
              onPress={() => router.push(`/chat/${c.id}`)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.line, opacity: pressed ? 0.7 : 1 })}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>{c.full_name ?? c.email}</Text>
                <Text numberOfLines={1} style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                  {preview(c)}
                </Text>
              </View>
              {c.unread ? (
                <View style={{ minWidth: 26, height: 26, borderRadius: 13, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, color: colors.onAccent, fontSize: 16 }}>{c.unread}</Text>
                </View>
              ) : null}
              <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
            </Pressable>
          ))}
        </Card>
      )}
    </Screen>
  );
}
