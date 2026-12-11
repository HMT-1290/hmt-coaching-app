import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Body, Button, Card, Screen, Title } from '../components/ui';
import { space } from '../lib/theme';

/**
 * Écran des adresses inconnues : faute de frappe, ancien lien partagé, lien de
 * notification périmé. Sans ce fichier, Expo Router affiche son écran de
 * développement « Unmatched Route », en anglais, avec un lien « Sitemap » qui
 * déballe toutes les routes de l'app — y compris en production, puisque
 * Cloudflare Pages sert index.html en repli sur n'importe quelle URL.
 *
 * Un seul geste proposé : revenir à l'accueil. `replace` et non `push`, pour que
 * l'adresse fautive ne reste pas dans l'historique du navigateur.
 */
export default function NotFound() {
  const router = useRouter();
  return (
    <Screen>
      <Title accent="Page introuvable.">Oups.</Title>
      <Card>
        <View style={{ gap: space.lg }}>
          <Body>
            Cette adresse ne correspond à aucune page de l'app. Le lien est peut-être périmé, ou recopié de travers.
          </Body>
          <Button title="Retour à l'accueil" onPress={() => router.replace('/')} />
        </View>
      </Card>
    </Screen>
  );
}
