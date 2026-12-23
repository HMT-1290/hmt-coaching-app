import { Sheen } from './Relief';
import { CallButtons } from './WhatsAppButton';
import { SocialCard } from './SocialLinks';
import { DailyTracker } from './DailyTracker';
import { LegalLinks } from './LegalLinks';
import { LockedCard, useUnlocked } from './Locked';
import { CoachingModesCard } from './CoachingModesCard';
import { LangSwitch } from './LangSwitch';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { supabase } from '../lib/supabase';
import { Image, View } from 'react-native';
import { Text, dl, t } from '../lib/i18n';
import { ClientSummary } from './ClientSummary';
import PhoneSetup from './PhoneSetup';
import { AvatarPicker } from './AvatarPicker';
import { useAuth } from '../lib/auth';
import { DAYS, phaseFor } from '../lib/data';
import { useCurrentWeek } from '../lib/useProgram';
import { colors, fonts, radius, shadow, space, typo } from '../lib/theme';
import { useUnread } from '../lib/unread';
import { usePending } from '../lib/pending';
import { NutritionCard, TapCard } from './HomeCards';
import { Body, Button, Card, EmptyState, Label, ProgressBar, RoundButton, Row, Screen, Section, SectionHead, Skeleton, Title } from './ui';

import { COACH_WHATSAPP } from '../lib/config';

export default function ClientHome() {
  const { profile, session, signOut, refreshProfile } = useAuth();
  const router = useRouter();
  const { program, week, workouts, doneIds, loading } = useCurrentWeek(session?.user.id);
  const firstName = (profile?.full_name ?? '').split(' ')[0] || 'à toi';
  const today = new Date().toLocaleDateString(dl(), { weekday: 'long', day: 'numeric', month: 'long' });
  const todayDay = ((new Date().getDay() + 6) % 7) + 1; // 1 = lundi
  const next = workouts.find((w) => !doneIds.has(w.id) && w.day >= todayDay) ?? workouts.find((w) => !doneIds.has(w.id));
  const phase = phaseFor(week);
  const [anamneseDone, setAnamneseDone] = useState(true);
  const unlocked = useUnlocked();
  const nonLus = useUnread(session?.user.id);
  const attentes = usePending(session?.user.id);
  useFocusEffect(
    useCallback(() => {
      refreshProfile();
    }, [])
  );
  useFocusEffect(
    useCallback(() => {
      if (!session) return;
      supabase
        .from('anamneses')
        .select('status')
        .eq('client_id', session.user.id)
        .maybeSingle()
        .then(({ data }) => setAnamneseDone(data?.status === 'submitted'));
    }, [session])
  );

  return (
    <Screen>
      <View style={{ alignItems: 'flex-end' }}>
        <LangSwitch />
      </View>
      {/* La ligne de marque de l'app SSC : l'identite a gauche, les boutons ronds a
          droite. C'est le seul endroit de l'app ou l'on accede aux messages sans
          passer par la barre d'onglets, et c'est la que la pastille de non-lus se
          voit depuis n'importe quel ecran d'accueil.

          Pas de cloche a cote : SSC en a une, HMT n'a pas d'ecran de notifications
          ou l'envoyer. Un disque qui ne mene nulle part est pire que pas de disque. */}
      <Row style={{ justifyContent: 'space-between' }}>
        <Image source={require('../assets/favicon.png')} style={{ width: 44, height: 44 }} accessibilityLabel="Health & Mobility Training" />
        <RoundButton icon="messages" label="Messages" badge={nonLus} onPress={() => router.push('/messages')} />
      </Row>
      {/* Titre « Accueil » et nom du client en sous-titre : c'est ce que demande le
          brief, au mot pres. Le « Bonjour Eric. On continue. » d'avant etait plus
          chaleureux ; si Eric le regrette, une ligne suffit a le remettre. */}
      <View style={{ gap: 6 }}>
        <Body muted>{today.charAt(0).toUpperCase() + today.slice(1)}</Body>
        <Title sub={profile?.full_name ?? firstName}>Accueil</Title>
      </View>

      {/* La carte des bilans du brief. Elle ne s'affiche QUE s'il y a quelque chose a
          faire : pas de « 0 bilan a remplir » pour meubler. */}
      {unlocked && attentes.length ? (
        <TapCard
          icon="document"
          tint={colors.tintOrange}
          title={`${attentes.length} ${attentes.length > 1 ? t('bilans à remplir') : t('bilan à remplir')}`}
          sub={attentes.map((a) => t(a.libelle)).join(' · ')}
          onPress={() => router.push(attentes[0].route as never)}
        />
      ) : null}

      {/* L'écran s'ouvrait sur un réglage, puis la notice d'installation, puis les réseaux
          sociaux et les mentions légales — et seulement après, l'anamnèse qui bloque tout
          et le programme pour lequel le client ouvre l'app. L'ordre suit maintenant ce
          qu'il vient faire : ce qui le bloque, sa semaine, son quotidien, le reste. */}

      {!unlocked ? (
        <LockedCard />
      ) : !anamneseDone ? (
        <Card style={{ borderColor: colors.accent }}>
          <Label>À faire avant ton premier rendez-vous</Label>
          <Body>Complète ton anamnèse : santé, objectifs, habitudes. 10 à 15 minutes, et ton coach prépare un programme vraiment adapté.</Body>
          <Button title="Compléter mon anamnèse" onPress={() => router.push('/anamnese')} />
        </Card>
      ) : null}

      {!unlocked ? null : (
        <>
        {/* Les trois chiffres que le client cherche avant tout le reste : ce qu'il lui
            reste, jusqu'a quand, et quand il revient. Ils etaient lisibles, mais seulement
            en ouvrant l'agenda puis en descendant. */}
        {session?.user.id ? <ClientSummary me={session.user.id} /> : null}

        <Section first>
          {loading ? (
            <>
              <SectionHead title="Ta semaine" />
              <Card>
                <Skeleton lines={4} />
              </Card>
            </>
          ) : !program ? (
            <>
              <SectionHead title="Ta semaine" />
              <Card>
                <EmptyState title="Ton programme arrive" text="Ton coach le prépare. Il apparaîtra ici dès qu'il sera prêt." />
              </Card>
            </>
          ) : (
            <>
              {/* Le nom du programme et la semaine sont remontes dans l'en-tete de section.
                  Ils etaient une ligne DE PLUS a l'interieur de la carte, sous un titre
                  « Ta semaine » qui ne disait rien de plus qu'eux. */}
              <SectionHead title="Ta semaine" count={`${t(program.title)} · ${t('semaine')} ${week}/${program.weeks}`} />
              <Card>
                <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 24 }}>Phase · <Text style={{ fontFamily: fonts.headItalic, fontWeight: '600', color: colors.accent }}>{phase}</Text></Text>
                <ProgressBar pct={(week / program.weeks) * 100} />
                <Body muted>
                  {doneIds.size} / {workouts.length} séance(s) faite(s) cette semaine
                </Body>
              </Card>

              {/* Le seul aplat orange de l'écran : la prochaine séance, ce qu'on vient chercher.
                  Texte en bleu nuit dessus, jamais en blanc — blanc sur orange tombe à 2,9:1.
                  Trois états, pas deux : sans séance au programme, l'app annonçait « Semaine
                  complète à 100 % ! Toutes tes séances sont faites » sur zéro séance. */}
              {workouts.length === 0 ? (
                <Card>
                  <EmptyState title="Pas de séance cette semaine" text="Aucune séance n'est prévue au programme pour cette semaine. Tu peux réserver un cours ou écrire à ton coach." />
                </Card>
              ) : (
                /* Le plus grand aplat orange de l'app, et celui que le client vient
                   chercher : il recoit le degrade et la lueur en entier. `overflow` est
                   ce qui empeche le voile de deborder les coins arrondis. */
                <View style={{ backgroundColor: colors.accent, borderRadius: radius.card, padding: space.xl, gap: space.md, overflow: 'hidden', ...shadow.glow }}>
                  <Sheen radius={radius.card} />
                  <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: 'rgba(255,255,255,0.82)', ...typo.label }}>
                    {next ? `${t('PROCHAINE SÉANCE')} · ${t(DAYS[next.day - 1]).toUpperCase()}` : t('SEMAINE TERMINÉE')}
                  </Text>
                  <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.onAccent, fontSize: 28, lineHeight: 30 }}>
                    {next ? next.title : t('Semaine complète à 100 % !')}
                  </Text>
                  {next?.duration_min ? (
                    <Text style={{ fontFamily: fonts.body, color: 'rgba(255,255,255,0.88)', fontSize: 16 }}>{next.duration_min} min</Text>
                  ) : null}
                  {next ? (
                    <Button title="Commencer la séance" variant="onAccent" onPress={() => router.push(`/seance?w=${next.id}`)} />
                  ) : (
                    <Text style={{ fontFamily: fonts.body, color: colors.onAccent, fontSize: 17, lineHeight: 22 }}>
                      Toutes tes séances de la semaine sont faites. Récupère bien : la semaine prochaine t'attend !
                    </Text>
                  )}
                </View>
              )}
            </>
          )}
        </Section>
        </>
      )}

      {unlocked && session ? <NutritionCard clientId={session.user.id} /> : null}

      {unlocked && session ? (
        <Section title="Habitudes du jour">
          <DailyTracker
            clientId={session.user.id}
            waterGoal={(profile as { water_goal_ml?: number } | null)?.water_goal_ml ?? 2000}
            sleepGoal={Number((profile as { sleep_goal_h?: number } | null)?.sleep_goal_h ?? 8)}
          />
        </Section>
      ) : null}

      {/* Progres a quitte la barre d'onglets le 23.12 pour y faire entrer Nutrition.
          Cette carte est sa porte, et elle n'est pas optionnelle : un ecran que plus
          rien ne pointe est un ecran mort. */}
      <TapCard
        icon="progres"
        tint={colors.tintSante}
        title="Mes progrès"
        sub="Mesures, silhouette, bilans Biody"
        onPress={() => router.push('/progres')}
      />

      <Section title="Aussi dans ton espace">
        <Row>
          <Button title="Fiches" variant="secondary" small icon="ressources" onPress={() => router.push('/ressources')} />
          <Button title="Réserver" variant="secondary" small icon="reserver" onPress={() => router.push('/reserver')} />
        </Row>
      </Section>

      {/* La carte a disparu : elle ne contenait qu'une phrase et deux boutons, et la
          phrase tient dans le sous-titre de l'en-tete. Trois lignes de defilement en
          moins, sans rien perdre — le client sait toujours que ca part sur WhatsApp. */}
      <Section>
        <SectionHead title="Ton coach" count="Une question ? Appelle Eric sur WhatsApp." />
        <CallButtons phone={COACH_WHATSAPP} />
      </Section>

      <Section title="Ton compte">
        {session?.user.id ? (
          <AvatarPicker profilId={session.user.id} nom={profile?.full_name ?? session.user.email} onChange={() => refreshProfile()} />
        ) : null}
        {profile ? <CoachingModesCard value={profile.coaching_modes} onSaved={() => refreshProfile()} /> : null}
        <PhoneSetup />
        <Button title="Se déconnecter" variant="ghost" onPress={signOut} />
      </Section>

      {/* Pas de titre de section ici : la carte des réseaux porte déjà « Suis HMT », et
          le même mot deux fois de suite n'ajoute rien. C'est le pied de page. */}
      <Section>
        <SocialCard />
        <LegalLinks />
      </Section>
    </Screen>
  );
}
