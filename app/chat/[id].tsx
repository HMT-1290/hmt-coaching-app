import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text, t } from '../../lib/i18n';
import { Icon } from '../../components/Icon';
import Chat from '../../components/Chat';
import { CallButtons } from '../../components/WhatsAppButton';
import { supabase } from '../../lib/supabase';
import { colors, fonts } from '../../lib/theme';

// Conversation du coach avec un client
export default function CoachChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [client, setClient] = useState<{ full_name: string | null; email: string | null; phone: string | null } | null>(null);

  useEffect(() => {
    supabase.from('profiles').select('full_name, email, phone').eq('id', id).single().then(({ data }) => setClient(data));
  }, [id]);

  return (
    <Chat
      clientId={id}
      header={
        <View style={{ gap: 10 }}>
          {/* Deux rangées, et non une seule : le bouton WhatsApp ne sait pas rétrécir,
              et sur une rangée unique il prenait toute la largeur disponible en écrasant
              la colonne du nom — à 375 px un nom de deux mots se coupait lettre par
              lettre. L'action d'appel passe donc sous le nom, sur toute la largeur. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Retour aux conversations"
              onPress={() => router.replace('/messages')}
              style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
            >
              <Text style={{ color: colors.text, fontSize: 20 }}>‹</Text>
            </Pressable>
            <Pressable accessibilityRole="link" onPress={() => router.push(`/client/${id}`)} style={{ flex: 1, minWidth: 0 }}>
              <Text numberOfLines={1} style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>{client?.full_name ?? client?.email ?? ''}</Text>
              <Text numberOfLines={1} style={{ fontFamily: fonts.body, color: colors.accent, fontSize: 16 }}>Voir la fiche client</Text>
            </Pressable>
          </View>
          {client?.phone ? (
            <CallButtons phone={client.phone} />
          ) : (
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push(`/client/${id}`)}
              style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: '#25D366', flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}
            >
              <Icon name="telephone" color="#25D366" size={18} />
              <Text numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: '#25D366', fontSize: 16 }}>{t('Ajouter son WhatsApp')}</Text>
            </Pressable>
          )}
        </View>
      }
    />
  );
}
