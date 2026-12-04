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
import PhoneSetup from './PhoneSetup';
import { useAuth } from '../lib/auth';
import { DAYS, phaseFor } from '../lib/data';
import { useCurrentWeek } from '../lib/useProgram';
import { colors, fonts, radius } from '../lib/theme';
import { Body, Button, Card, Label, Loading, ProgressBar, Row, Screen, Title } from './ui';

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

      {profile ? <CoachingModesCard value={profile.coaching_modes} onSaved={() => refreshProfile()} /> : null}
      <PhoneSetup />
      <Card>
        <Label>Ton coach</Label>
        <Body muted>Une question, un doute ? Appelle Eric directement sur WhatsApp.</Body>
        <CallButtons phone={COACH_WHATSAPP} />
      </Card>

      <SocialCard />
      <LegalLinks />

      {!unlocked ? (
        <LockedCard />
      ) : !anamneseDone ? (
        <Card style={{ borderColor: colors.brand }}>
          <Label>À faire avant ton premier rendez-vous</Label>
          <Body>Complète ton anamnèse : santé, objectifs, habitudes. 10 à 15 minutes, et ton coach prépare un programme vraiment adapté.</Body>
          <Button title="Compléter mon anamnèse" onPress={() => router.push('/anamnese')} />
        </Card>
      ) : null}

      {unlocked && session ? (
        <DailyTracker
          clientId={session.user.id}
          waterGoal={(profile as { water_goal_ml?: number } | null)?.water_goal_ml ?? 2000}
          sleepGoal={Number((profile as { sleep_goal_h?: number } | null)?.sleep_goal_h ?? 8)}
        />
      ) : null}

      {!unlocked ? null : loading ? (
        <Loading />
      ) : !program ? (
        <Card>
          <Label>Ton programme</Label>
          <Body>Ton coach prépare ton programme. Il apparaîtra ici dès qu'il sera prêt.</Body>
        </Card>
      ) : (
        <>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <Label>{program.title}</Label>
              <Text style={{ fontFamily: fonts.bodyBold, color: colors.brand }}>
                Semaine {week} / {program.weeks}
              </Text>
            </Row>
            <Text style={{ fontFamily: fonts.head, color: colors.text, fontSize: 24 }}>Phase · <Text style={{ fontFamily: fonts.headItalic, color: colors.brand }}>{phase}</Text></Text>
            <ProgressBar pct={(week / program.weeks) * 100} />
            <Body muted>
              {doneIds.size} / {workouts.length} séance(s) faite(s) cette semaine
            </Body>
          </Card>

          {/* Le seul aplat orange de l'écran : la prochaine séance, ce qu'on vient chercher.
              Texte en bleu nuit dessus, jamais en blanc — blanc sur orange tombe à 2,9:1. */}
          <View style={{ backgroundColor: colors.accent, borderRadius: radius.card, padding: 20, gap: 14 }}>
            <Text style={{ fontFamily: fonts.label, color: 'rgba(10,14,26,0.75)', letterSpacing: 2.4, fontSize: 16 }}>
              {next ? `PROCHAINE SÉANCE · ${t(DAYS[next.day - 1]).toUpperCase()}` : 'SEMAINE TERMINÉE'}
            </Text>
            <Text style={{ fontFamily: fonts.head, color: colors.onAccent, fontSize: 28, lineHeight: 29 }}>
              {next ? next.title : 'Semaine complète à 100 % !'}
            </Text>
            {next?.duration_min ? (
              <Text style={{ fontFamily: fonts.body, color: 'rgba(10,14,26,0.85)', fontSize: 16 }}>{next.duration_min} min</Text>
            ) : null}
            {next ? (
              <Button title="Commencer la séance" variant="onBrand" onPress={() => router.push(`/seance?w=${next.id}`)} />
            ) : (
              <Text style={{ fontFamily: fonts.body, color: colors.onAccent, fontSize: 17, lineHeight: 21 }}>
                Toutes tes séances de la semaine sont faites. Récupère bien : la semaine prochaine t'attend !
              </Text>
            )}
          </View>
        </>
      )}

      <Card>
        <Label>Aussi dans ton espace</Label>
        <Row>
          <Button title="Nutrition" variant="blue" small onPress={() => router.push('/nutrition')} />
          <Button title="Ressources" variant="blue" small onPress={() => router.push('/ressources')} />
        </Row>
      </Card>

      <Button title="Se déconnecter" variant="ghost" onPress={signOut} />
    </Screen>
  );
}
