import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { activityOf, ACTIVITIES } from '../lib/agenda';
import { useAuth } from '../lib/auth';
import { Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, space, typo } from '../lib/theme';
import { Habitudes } from '../components/Habitudes';
import { BackLink, Body, Card, Chip, Divider, Label, Row, Screen, Skeleton, Title } from '../components/ui';

// Tableau de bord du coach : fréquentation, remplissage, heures chargées.
type B = { status: string; late_cancel: boolean | null; client_id: string; profiles: { full_name: string | null; email: string | null } | null };
type S = { id: string; starts_at: string; activity: string | null; location: string; capacity: number; bookings: B[] };
type Period = '30' | '90' | 'next';

const DAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7h → 21h
const active = (b: B) => b.status === 'confirmed' || b.status === 'pending';

function Kpi({ value, label, color = colors.text }: { value: string; label: string; color?: string }) {
  return (
    <View style={{ flexGrow: 1, flexBasis: 140, backgroundColor: colors.surface2, borderRadius: 10, padding: 14, gap: 4 }}>
      <Text style={{ fontFamily: fonts.head, fontWeight: '600', color, fontSize: 28 }}>{value}</Text>
      <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{t(label)}</Text>
    </View>
  );
}

function Bar({ label, value, max, color, right }: { label: string; value: number; max: number; color: string; right: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{t(label)}</Text>
        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{right}</Text>
      </Row>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.surface2, overflow: 'hidden' }}>
        <View style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%`, height: 10, backgroundColor: color }} />
      </View>
    </View>
  );
}

export default function Statistiques() {
  const router = useRouter();
  const { profile } = useAuth();
  const [period, setPeriod] = useState<Period>('30');
  const [slots, setSlots] = useState<S[] | null>(null);

  useEffect(() => {
    setSlots(null);
    const now = Date.now();
    const from = period === 'next' ? new Date(now) : new Date(now - Number(period) * 86400000);
    const to = period === 'next' ? new Date(now + 28 * 86400000) : new Date(now);
    supabase
      .from('slots')
      .select('id, starts_at, activity, location, capacity, bookings(status, late_cancel, client_id, profiles(full_name, email))')
      .gte('starts_at', from.toISOString())
      .lt('starts_at', to.toISOString())
      .order('starts_at')
      .limit(3000)
      .then(({ data }) => setSlots((data as unknown as S[]) ?? []));
  }, [period]);

  const st = useMemo(() => {
    if (!slots) return null;
    const all = slots.flatMap((s) => s.bookings.map((b) => ({ s, b })));
    const booked = all.filter((x) => active(x.b));
    const group = slots.filter((s) => (s.activity ?? 'pt') !== 'pt');
    const groupCap = group.reduce((n, s) => n + s.capacity, 0);
    const groupBooked = group.reduce((n, s) => n + s.bookings.filter(active).length, 0);
    const pt = slots.filter((s) => (s.activity ?? 'pt') === 'pt');
    const ptBooked = pt.filter((s) => s.bookings.some(active)).length;
    const clients = new Map<string, { name: string; n: number }>();
    for (const x of booked) {
      const name = x.b.profiles?.full_name ?? x.b.profiles?.email ?? t('Client');
      clients.set(x.b.client_id, { name, n: (clients.get(x.b.client_id)?.n ?? 0) + 1 });
    }
    const byAct = ACTIVITIES.map((a) => {
      const ss = slots.filter((s) => (s.activity ?? 'pt') === a.key);
      const cap = ss.reduce((n, s) => n + s.capacity, 0);
      const n = ss.reduce((m, s) => m + s.bookings.filter(active).length, 0);
      return { a, slots: ss.length, cap, n };
    });
    const locs = new Map<string, number>();
    for (const x of booked) locs.set(x.s.location, (locs.get(x.s.location) ?? 0) + 1);
    // Heures chargées : réservations par jour de la semaine et heure
    const heat = new Map<string, number>();
    for (const x of booked) {
      const d = new Date(x.s.starts_at);
      const k = `${(d.getDay() + 6) % 7}-${d.getHours()}`;
      heat.set(k, (heat.get(k) ?? 0) + 1);
    }
    const heatMax = Math.max(0, ...heat.values());
    const top = [...heat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    return {
      booked: booked.length,
      cancelled: all.filter((x) => x.b.status === 'cancelled').length,
      late: all.filter((x) => x.b.late_cancel).length,
      fill: groupCap ? Math.round((groupBooked / groupCap) * 100) : null,
      ptFill: pt.length ? Math.round((ptBooked / pt.length) * 100) : null,
      clients: [...clients.values()].sort((a, b) => b.n - a.n),
      byAct,
      locs: [...locs.entries()].sort((a, b) => b[1] - a[1]),
      heat,
      heatMax,
      top,
    };
  }, [slots]);

  if (profile && profile.role !== 'coach') return null;

  return (
    <Screen wide>
      <BackLink label="Retour" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <Title accent="Fréquentation.">Tableau de bord</Title>
      <Row style={{ gap: 6 }}>
        <Chip label="30 derniers jours" active={period === '30'} onPress={() => setPeriod('30')} />
        <Chip label="90 derniers jours" active={period === '90'} onPress={() => setPeriod('90')} />
        <Chip label="4 prochaines semaines" active={period === 'next'} onPress={() => setPeriod('next')} />
      </Row>

      {!st ? (
        <Card><Skeleton lines={5} /></Card>
      ) : (
        <>
          <Row style={{ gap: 10 }}>
            <Kpi value={String(st.booked)} label="Séances réservées" color={colors.text} />
            <Kpi value={st.fill != null ? `${st.fill} %` : '—'} label="Remplissage des cours collectifs" color={colors.text} />
            <Kpi value={st.ptFill != null ? `${st.ptFill} %` : '—'} label="Créneaux PT réservés" color={colors.text} />
            <Kpi value={String(st.clients.length)} label="Clients actifs" />
            <Kpi value={`${st.cancelled}${st.late ? ` (${st.late})` : ''}`} label="Annulations (dont tardives)" color={st.late ? colors.danger : colors.text} />
          </Row>

          <Card>
            <Label>Par activité</Label>
            {st.byAct.map(({ a, slots: n, cap, n: b }) => (
              <Bar
                key={a.key}
                label={a.label}
                value={b}
                max={cap}
                color={a.color}
                right={`${b} ${t('réservation(s)')} · ${n} ${t('créneau(x)')}${cap ? ` · ${Math.round((b / cap) * 100)} %` : ''}`}
              />
            ))}
          </Card>

          <Card>
            <Label>Heures chargées</Label>
            {st.heatMax === 0 ? (
              <Body muted>Pas encore de réservation sur cette période.</Body>
            ) : (
              <>
                <View style={{ gap: 3 }}>
                  <View style={{ flexDirection: 'row', gap: 3 }}>
                    <View style={{ width: 36 }} />
                    {/* Une colonne fait ~20 px de large : « 10 » en 16 px n'y entre pas et
                        poussait la dernière heure hors de la carte. 13 px (l'exception
                        d'en-tête de colonne de la charte) et une heure sur deux. */}
                    {HOURS.map((h) => (
                      <Text key={h} style={{ flex: 1, textAlign: 'center', fontFamily: fonts.body, ...typo.columnHeader, color: colors.muted }}>
                        {h % 2 === 1 ? h : ''}
                      </Text>
                    ))}
                  </View>
                  {DAYS.map((d, di) => (
                    <View key={d} style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}>
                      <Text style={{ width: 36, fontFamily: fonts.bodyBold, fontWeight: '600', ...typo.columnHeader, color: colors.muted }}>{t(d)}</Text>
                      {HOURS.map((h) => {
                        const v = st.heat.get(`${di}-${h}`) ?? 0;
                        return (
                          <View
                            key={h}
                            accessibilityLabel={`${d} ${h}h : ${v}`}
                            style={{ flex: 1, height: 22, borderRadius: 4, backgroundColor: v ? colors.accent : colors.surface2, opacity: v ? 0.25 + 0.75 * (v / st.heatMax) : 1 }}
                          />
                        );
                      })}
                    </View>
                  ))}
                </View>
                <Body muted>
                  {`${t('Les plus demandés')} : ` +
                    st.top.map(([k, v]) => {
                      const [di, h] = k.split('-').map(Number);
                      return `${t(DAYS[di])} ${h}h (${v})`;
                    }).join(' · ')}
                </Body>
              </>
            )}
          </Card>

          <Row style={{ gap: 12, alignItems: 'flex-start' }}>
            <View style={{ flexGrow: 1, flexBasis: 260 }}>
              <Card>
                <Label>Par lieu</Label>
                {st.locs.length === 0 ? <Body muted>—</Body> : null}
                {st.locs.map(([l, n]) => (
                  <Bar key={l} label={l} value={n} max={st.booked} color={colors.muted} right={`${n} · ${Math.round((n / st.booked) * 100)} %`} />
                ))}
              </Card>
            </View>
            <View style={{ flexGrow: 1, flexBasis: 260 }}>
              <Card>
                <Label>Clients les plus assidus</Label>
                {st.clients.length === 0 ? <Body muted>—</Body> : null}
                {st.clients.slice(0, 8).map((c, i) => (
                  <Row key={c.name + i} style={{ justifyContent: 'space-between' }}>
                    <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>{`${i + 1}. ${c.name}`}</Text>
                    <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.accent, fontSize: 16 }}>{c.n}</Text>
                  </Row>
                ))}
              </Card>
            </View>
          </Row>
          {/* Les habitudes quotidiennes, demandees par Eric le 15.12. Elles vivent ici
              plutot que dans un sixieme onglet du bas : a 375 px, six onglets tombent a
              62 px chacun et les libelles se serrent. Cette page EST deja son tableau de
              bord. */}
          <View style={{ gap: space.md }}>
            <Divider />
            <Label>Habitudes quotidiennes</Label>
            <Habitudes />
          </View>

          {/* Note de bas de page : un filet dit qu'elle commente la page entière, au lieu
              de flotter sur le fond comme une phrase oubliée sous la dernière carte. */}
          <View style={{ gap: space.md }}>
            <Divider />
            <Text style={{ fontFamily: fonts.body, ...typo.caption, color: colors.muted }}>
              {`${slots?.length ?? 0} ${t('créneau(x) sur la période')} · ${activityOf('pt').label} ${t('compté comme réservé dès 1 inscrit')}`}
            </Text>
          </View>
        </>
      )}
    </Screen>
  );
}
