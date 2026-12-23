import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../lib/i18n';
import { enablePush, isIOS, isStandalone, isWeb, pushLieAuCompte, pushStatus } from '../lib/push';
import { colors, fonts } from '../lib/theme';
import { PackBand } from './Relief';
import { Body, Button, Card, Label, Notice } from './ui';

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

/** Carte « Installe l'app » + « Active tes rappels », affichée tant que ce n'est pas fait. */
export default function PhoneSetup() {
  const [status, setStatus] = useState<Awaited<ReturnType<typeof pushStatus>> | null>(null);
  // Abonnement vu du SERVEUR, pour ce compte-ci. null tant qu'on ne sait pas.
  const [lie, setLie] = useState<boolean | null>(null);
  const [installEvt, setInstallEvt] = useState<InstallEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  useEffect(() => {
    if (!isWeb) return;
    pushStatus().then(setStatus);
    pushLieAuCompte().then(setLie);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvt(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (!isWeb || status === null || status === 'unsupported') return null;
  // Le cas qui a coûté le plus cher : le navigateur est abonné, mais sous un AUTRE
  // compte. L'écran disait « tout va bien » et rien ne partait. Un seul clic répare,
  // parce que réactiver réenregistre l'abonnement existant sous le compte courant.
  const detache = status === 'on' && lie === false;
  if (status === 'on' && !detache) return null;
  const installed = isStandalone();

  if (detache)
    return (
      <Card style={{ borderColor: colors.warning }}>
        <View style={{ gap: 10 }}>
          <Label>Tes notifications n'arrivent pas sur ce compte</Label>
          <Body muted>
            Cet appareil est bien abonné, mais sous un autre compte. Rien ne t'est envoyé ici. Un clic suffit
            à le rattacher.
          </Body>
          <Button
            title="Recevoir les notifications sur ce compte"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              const r = await enablePush();
              setBusy(false);
              setMsg(r.ok ? { kind: 'ok', text: 'C’est rattaché. Tu viens de recevoir une notification de test.' } : { kind: 'error', text: r.error! });
              pushStatus().then(setStatus);
              pushLieAuCompte().then(setLie);
            }}
          />
          <Notice text={msg?.text ?? null} kind={msg?.kind} />
        </View>
      </Card>
    );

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
          {/* Le bandeau degrade des maquettes du 15.12, pose sur le seul endroit de l'app
              qui le demandait vraiment : une invitation, pas une information. Le titre
              « Active tes rappels » etait deja celui de la maquette, au mot pres.

              La teinte est le BLEU D'INFORMATION, pas l'orange. Un bandeau orange pleine
              largeur aurait crie plus fort que le bouton orange qu'il contient, et c'est
              le bouton qu'on doit toucher. L'accent reste a l'action. */}
          <PackBand color={colors.info} style={{ borderRadius: 12, marginHorizontal: -4, paddingHorizontal: 14, paddingVertical: 12, gap: 4 }}>
            <Label>Active tes rappels</Label>
            {/* Pas `muted` : le gris ne tient que 4,19:1 sur ce bandeau depuis qu'il
                s'eclaircit au lieu de s'assombrir. Voir la note de `PackBand`. */}
            <Body>Séance du jour, messages de ton coach et petits encouragements, directement sur ton téléphone.</Body>
          </PackBand>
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
                pushLieAuCompte().then(setLie);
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
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.accent, fontSize: 16 }}>{n}</Text>
      </View>
      <Text style={{ flex: 1, fontFamily: fonts.body, color: colors.text, fontSize: 17, lineHeight: 21 }}>{text}</Text>
    </View>
  );
}
