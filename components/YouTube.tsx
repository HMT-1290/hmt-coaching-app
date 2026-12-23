import { createElement } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { Text } from '../lib/i18n';
import { colors, fonts } from '../lib/theme';

/** Lecteur YouTube officiel (intégration autorisée par YouTube). */
export function YouTube({ id, title, credit }: { id: string; title: string; credit?: string | null }) {
  const url = `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1`;
  return (
    <View style={{ gap: 6 }}>
      {Platform.OS === 'web' ? (
        <View style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: 8, overflow: 'hidden', backgroundColor: '#000' }}>
          {createElement('iframe', {
            src: url,
            title: `Vidéo : ${title}`,
            style: { width: '100%', height: '100%', border: 0 },
            allow: 'accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen',
            allowFullScreen: true,
            loading: 'lazy',
          })}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${id}`)}
          style={{ padding: 14, borderRadius: 8, backgroundColor: colors.surface2 }}
        >
          <Text style={{ color: colors.accent, fontFamily: fonts.bodyBold, fontWeight: '600' }}>▶ Voir la vidéo : {title}</Text>
        </Pressable>
      )}
      {credit ? <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: 16 }}>Vidéo : {credit}</Text> : null}
    </View>
  );
}
