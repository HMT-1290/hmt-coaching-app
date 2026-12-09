import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../lib/i18n';
import { enablePush, isIOS, isStandalone, isWeb, pushStatus } from '../lib/push';
import { colors, fonts } from '../lib/theme';
import { Body, Button, Card, Label, Notice } from './ui';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Carte « Installe l'app » + « Active tes rappels », affichée tant que ce n'est pas fait. */
export default function PhoneSetup() {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof pushStatus>> | null>(null);
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  useEffect(() => {
    if (!isWeb) return;
    pushStatus().then(setStatus);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!isWeb || status === null || status === 'on' || status === 'unsupported') return null;
  const installed = isStandalone();

  return (
    <Card style={{ borderColor: colors.muted }}>
      {!installed ? (
        <View style={{ gap: 10 }}>
          <Label>Installe l'app sur ton téléphone</Label>
          {isIOS() ? (
            <View style={{ gap: 6 }}>
              <Step n={1} text="Ouvre ce lien dans Safari." />
              <Step n={2} text="Appuie sur le bouton Partager (le carré avec une flèche vers le haut)." />
              <Step n={3} text="Choisis « Sur l’écran d’accueil », puis « Ajouter »." />
              <Step n={4} text="Ouvre HMT depuis la nouvelle icône pour activer tes rappels." />
            </View>
          ) : installEvt ? (
            <Button
              title="Installer HMT sur mon téléphone"
              variant="secondary"
              onPress={async () => {
                await installEvt.prompt();
                setInstallEvt(null);
              }}
            />
          ) : (
            <View style={{ gap: 6 }}>
              <Step n={1} text="Ouvre ce lien dans Chrome." />
              <Step n={2} text="Appuie sur le menu ⋮ en haut à droite." />
              <Step n={3} text="Choisis « Installer l’application » ou « Ajouter à l’écran d’accueil »." />
            </View>
          )}
        </View>
      ) : null}

      {status !== 'needs-install' ? (
        <View style={{ gap: 10 }}>
          <Label>Active tes rappels</Label>
          <Body muted>Séance du jour, messages de ton coach et petits encouragements, directement sur ton téléphone.</Body>
          {status === 'denied' ? (
            <Body style={{ color: colors.warning }}>Les notifications sont bloquées pour HMT. Réactive-les dans les réglages de ton téléphone (Notifications › HMT).</Body>
          ) : (
            <Button
              title="Activer les rappels"
              loading={busy}
              onPress={async () => {
                setBusy(true);
                const r = await enablePush();
                setBusy(false);
                setMsg(r.ok ? { kind: 'ok', text: 'Rappels activés ! Tu viens de recevoir une notification de test.' } : { kind: 'error', text: r.error! });
                pushStatus().then(setStatus);
              }}
            />
          )}
          <Notice text={msg?.text ?? null} kind={msg?.kind} />
        </View>
      ) : null}
    </Card>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={{ width: 24, height: 24, borderRadius: 8, backgroundColor: colors.tintNeutral, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.bodyBold, color: colors.accent, fontSize: 16 }}>{n}</Text>
      </View>
      <Text style={{ flex: 1, fontFamily: fonts.body, color: colors.text, fontSize: 17, lineHeight: 21 }}>{text}</Text>
    </View>
  );
}
