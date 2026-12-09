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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour aux conversations"
            onPress={() => router.replace('/messages')}
            style={{ width: 44, height: 44, borderRadius: 8, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: colors.text, fontSize: 20 }}>‹</Text>
          </Pressable>
          <Pressable accessibilityRole="link" onPress={() => router.push(`/client/${id}`)} style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 20 }}>{client?.full_name ?? client?.email ?? ''}</Text>
            <Text style={{ fontFamily: fonts.body, color: colors.brand, fontSize: 16 }}>Voir la fiche client</Text>
          </Pressable>
          {client?.phone ? (
            <CallButtons phone={client.phone} />
          ) : (
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push(`/client/${id}`)}
              style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: '#25D366', flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}
            >
              <Icon name="telephone" color="#25D366" size={18} />
              <Text style={{ fontFamily: fonts.bodyBold, color: '#25D366', fontSize: 16 }}>{t('Ajouter son WhatsApp')}</Text>
            </Pressable>
          )}
        </View>
      }
    />
  );
}
