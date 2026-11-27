import { Linking, Pressable, View } from 'react-native';
import { Text, t } from '../lib/i18n';
import { fonts } from '../lib/theme';

export const waDigits = (phone: string | null | undefined) => (phone ?? '').replace(/\D/g, '').replace(/^00/, '');

/** Ouvre la conversation WhatsApp : les boutons appel et vidéo sont en haut de la conversation. */
export function WhatsAppButton({ phone, label = 'WhatsApp', icon = '📞', outline }: { phone: string | null | undefined; label?: string; icon?: string; outline?: boolean }) {
  const digits = waDigits(phone);
  if (!digits) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${t(label)} : WhatsApp`}
      onPress={() => Linking.openURL(`https://wa.me/${digits}`)}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: 22,
        backgroundColor: outline ? 'transparent' : '#25D366',
        borderWidth: outline ? 1 : 0,
        borderColor: '#25D366',
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Text style={{ fontFamily: fonts.bodyBold, color: outline ? '#25D366' : '#0A0E1A', fontSize: 14 }}>
        {icon} {t(label)}
      </Text>
    </Pressable>
  );
}

/** Deux boutons : appel et appel vidéo WhatsApp. */
export function CallButtons({ phone }: { phone: string | null | undefined }) {
  if (!waDigits(phone)) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      <WhatsAppButton phone={phone} label="Appel" icon="📞" />
      <WhatsAppButton phone={phone} label="Vidéo" icon="🎥" outline />
    </View>
  );
}

export const isWaCallLink = (s: string) => /https?:\/\/call\.whatsapp\.com\/\S+/i.test(s);

/** Bouton pour rejoindre un appel vidéo WhatsApp (lien créé dans WhatsApp › Appels › Créer un lien d'appel). */
export function JoinCallButton({ url }: { url: string }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => Linking.openURL(url)}
      style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, backgroundColor: '#25D366', justifyContent: 'center', alignItems: 'center', opacity: pressed ? 0.85 : 1 })}
    >
      <Text style={{ fontFamily: fonts.bodyBold, color: '#0A0E1A', fontSize: 15 }}>🎥 Rejoindre le cours vidéo</Text>
    </Pressable>
  );
}
