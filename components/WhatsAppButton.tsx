import { Linking, Pressable, View } from 'react-native';
import { Text, t } from '../lib/i18n';
import { colors, fonts, radius, touch } from '../lib/theme';
import { Icon } from './Icon';

/**
 * Le vert de marque WhatsApp, et l'encre qui va dessus.
 *
 * Deux corrections ici, toutes deux mesurées :
 *   — en contour, le texte était `#1A7F43`, un vert assombri pour fond clair : 3,8:1 sur
 *     une carte, sous le seuil. C'est maintenant le vert de marque lui-même, 8,4:1.
 *   — en plein, le texte était BLANC sur le vert : 1,98:1, le pire contraste de l'app.
 *     C'est la même faute que « blanc sur orange » que le thème interdit déjà. L'encre
 *     posée sur un aplat vif est le bleu nuit, ici 9,8:1.
 * Le vert reste celui de WhatsApp : c'est le texte qui change, pas la marque.
 */
const WA = '#25D366';
// NOIR en dur, et non `colors.onAccent` : depuis le 23.12 celui-ci vaut du blanc, qui
// sur le vert WhatsApp #25D366 donne 1,9:1. Le noir y donne 10,59:1.
const WA_INK = '#000000';

export const waDigits = (phone: string | null | undefined) => (phone ?? '').replace(/\D/g, '').replace(/^00/, '');

/** Ouvre la conversation WhatsApp : les boutons appel et vidéo sont en haut de la conversation. */
export function WhatsAppButton({
  phone,
  label = 'WhatsApp',
  icon = 'telephone',
  outline,
}: {
  phone: string | null | undefined;
  label?: string;
  /** Nom d'une icône dessinée de `Icon.tsx`, plus l'emoji qui tenait ce rôle avant. */
  icon?: string;
  outline?: boolean;
}) {
  const digits = waDigits(phone);
  if (!digits) return null;
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${t(label)} : WhatsApp`}
      onPress={() => Linking.openURL(`https://wa.me/${digits}`)}
      style={({ pressed }) => ({
        minHeight: touch.min,
        paddingHorizontal: 16,
        borderRadius: radius.pill,
        backgroundColor: outline ? 'transparent' : WA,
        borderWidth: outline ? 1 : 0,
        borderColor: WA,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        justifyContent: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name={icon} color={outline ? WA : WA_INK} size={18} />
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: outline ? WA : WA_INK, fontSize: 16 }}>{t(label)}</Text>
    </Pressable>
  );
}

/** Deux boutons : appel et appel vidéo WhatsApp. */
export function CallButtons({ phone }: { phone: string | null | undefined }) {
  if (!waDigits(phone)) return null;
  return (
    <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
      <WhatsAppButton phone={phone} label="Appel" icon="telephone" />
      <WhatsAppButton phone={phone} label="Vidéo" icon="video" outline />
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
      style={({ pressed }) => ({
        minHeight: touch.min,
        paddingHorizontal: 16,
        borderRadius: radius.pill,
        backgroundColor: WA,
        flexDirection: 'row',
        gap: 10,
        justifyContent: 'center',
        alignItems: 'center',
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icon name="video" color={WA_INK} size={20} />
      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: WA_INK, fontSize: 17 }}>{t('Rejoindre le cours vidéo')}</Text>
    </Pressable>
  );
}
