import { useLocalSearchParams, useRouter } from 'expo-router';
import { RichText } from '../../components/RichText';
import { Body, Button, Card, Screen } from '../../components/ui';
import { t, useLang } from '../../lib/i18n';
import { CGV, LEGAL_UPDATED, PRIVACY } from '../../lib/legal';

// Lecture des CGV (/legal/cgv) ou de la politique de confidentialité (/legal/confidentialite).
export default function LegalDoc() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  const router = useRouter();
  const { lang } = useLang();
  const text = (doc === 'confidentialite' ? PRIVACY : CGV)[lang];
  return (
    <Screen>
      <Button title="‹ Retour" variant="ghost" small onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Card>
        <RichText text={text} />
        <Body muted>{`${t('Dernière mise à jour')} : ${LEGAL_UPDATED[lang]}`}</Body>
      </Card>
    </Screen>
  );
}
