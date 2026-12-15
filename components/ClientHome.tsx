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
import { Body, Button, Card, EmptyState, Label, ProgressBar, Row, Screen, Section, SectionHead, Skeleton, Title } from './ui';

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
      <Row style={{ justifyContent: 'space-between' }}>
        <Image source={require('../assets/favicon.png')} style={{ width: 44, height: 44 }} accessibilityLabel="Health & Mobility Training" />
      </Row>
      <View style={{ gap: 6 }}>
        <Body muted>{today.charAt(0).toUpperCase() + today.slice(1)}</Body>
        <Title accent="On continue.">{`Bonjour ${firstName}.`}</Title>
      </View>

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
                <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 24 }}>Phase · <Text style={{ fontFamily: fonts.headItalic, color: colors.accent }}>{phase}</Text></Text>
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
                  <Text style={{ fontFamily: fonts.label, color: 'rgba(0,0,0,0.75)', ...typo.label, fontSize: 14 }}>
                    {next ? `${t('PROCHAINE SÉANCE')} · ${t(DAYS[next.day - 1]).toUpperCase()}` : t('SEMAINE TERMINÉE')}
                  </Text>
                  <Text style={{ fontFamily: fonts.head, color: colors.onAccent, fontSize: 28, lineHeight: 30 }}>
                    {next ? next.title : t('Semaine complète à 100 % !')}
                  </Text>
                  {next?.duration_min ? (
                    <Text style={{ fontFamily: fonts.body, color: 'rgba(0,0,0,0.85)', fontSize: 16 }}>{next.duration_min} min</Text>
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

      {unlocked && session ? (
        <Section title="Ton quotidien">
          <DailyTracker
            clientId={session.user.id}
            waterGoal={(profile as { water_goal_ml?: number } | null)?.water_goal_ml ?? 2000}
            sleepGoal={Number((profile as { sleep_goal_h?: number } | null)?.sleep_goal_h ?? 8)}
          />
        </Section>
      ) : null}

      <Section title="Aussi dans ton espace">
        <Row>
          <Button title="Nutrition" variant="secondary" small icon="nutrition" onPress={() => router.push('/nutrition')} />
          <Button title="Fiches" variant="secondary" small icon="ressources" onPress={() => router.push('/ressources')} />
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
