import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { activityOf, ACTIVITIES, FLEX_LOCATION, bookingError, dayKey, estAbonnement, fmtDay, fmtSlot, fmtTime, loadSlots, passUsable, type Activity, type Booking, type Pass, type Slot } from '../lib/agenda';
import { useAuth } from '../lib/auth';
import { dl, Text, t } from '../lib/i18n';
import { locationsFor } from '../lib/modes';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { LockedCard, useUnlocked } from './Locked';
import { OffersSection } from './OffersSection';
import { addToPhoneCalendar, openGoogleCalendar } from '../lib/calendar';
import MonthCalendar, { addMonths, monthStart } from './MonthCalendar';
import { Badge, Body, Button, Card, Chip, Label, Notice, Row, Screen, Skeleton, Title } from './ui';

const fmtDate = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(dl(), { day: 'numeric', month: 'short', year: 'numeric' });

export default function ClientAgenda() {
  const { session, profile } = useAuth();
  const unlocked = useUnlocked();
  const me = session?.user.id;
  const myLocs = locationsFor(profile?.coaching_modes);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [mine, setMine] = useState<Booking[]>([]);
  const [passes, setPasses] = useState<Pass[]>([]);
  const [waits, setWaits] = useState<Set<string>>(new Set());
  const [day, setDay] = useState<string | null>(null);
  const [month, setMonth] = useState(() => monthStart(new Date()));
  const [act, setAct] = useState<Activity | 'all'>('all');
  const [allLocs, setAllLocs] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    if (!me) return;
    const [s, b, p, w] = await Promise.all([
      loadSlots(75),
      supabase.from('bookings').select('*, slots(*)').eq('client_id', me).in('status', ['pending', 'confirmed']).order('created_at', { ascending: false }).limit(50),
      supabase.from('passes').select('*').eq('client_id', me).neq('status', 'declined').order('created_at', { ascending: false }),
      supabase.from('waitlist').select('slot_id').eq('client_id', me),
    ]);
    setWaits(new Set(((w.data as { slot_id: string }[]) ?? []).map((x) => x.slot_id)));
    setSlots(s);
    setMine(((b.data as Booking[]) ?? []).filter((x) => x.slots && new Date(x.slots.starts_at).getTime() > Date.now() - 3600000).sort((a, c) => (a.slots!.starts_at < c.slots!.starts_at ? -1 : 1)));
    setPasses((p.data as Pass[]) ?? []);
  }, [me]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel('agenda-client')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'slots' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'passes' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'waitlist' }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  const visible = useMemo(
    () =>
      (slots ?? []).filter(
        (s) => (act === 'all' || (s.activity ?? 'pt') === act) && (allLocs || myLocs.length === 0 || myLocs.includes(s.location) || s.location === FLEX_LOCATION)
      ),
    [slots, act, allLocs, myLocs.join()]
  );
  const days = useMemo(() => [...new Set(visible.map((s) => dayKey(s.starts_at)))], [visible]);
  useEffect(() => {
    if (days.length && (!day || !days.includes(day))) {
      setDay(days[0]);
      setMonth(monthStart(new Date(days[0] + 'T12:00:00')));
    }
  }, [days]);
  function changeMonth(m: Date) {
    setMonth(m);
    const k = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
    const first = days.find((d) => d.startsWith(k));
    if (first) setDay(first);
  }

  const booked = new Map(mine.map((b) => [b.slot_id, b]));
  const credits = (kind: 'group' | 'pt') => passes.filter((p) => p.kind === kind && passUsable(p)).reduce((n, p) => n + p.remaining, 0);

  async function book(s: Slot) {
    setMsg(null);
    setBusy(s.id);
    const { error } = await supabase.rpc('book_slot', { p_slot: s.id });
    setBusy(null);
    if (error) return setMsg({ kind: 'error', text: bookingError(error.message) });
    setMsg({ kind: 'ok', text: `${t('C’est réservé !')} ${fmtSlot(s)}. ${t('1 séance a été débitée de ta carte.')} ${t('Ajoute-la à ton agenda depuis « Mes réservations ».')}` });
    load();
  }

  async function joinWait(s: Slot) {
    setMsg(null);
    setBusy(s.id);
    const { data, error } = await supabase.rpc('join_waitlist', { p_slot: s.id });
    setBusy(null);
    if (error) return setMsg({ kind: 'error', text: bookingError(error.message) });
    setMsg({
      kind: 'ok',
      text: `${t('Tu es sur la liste d’attente')} (${t('position')} ${data}) : ${fmtSlot(s)}. ${t('Si une place se libère, tu es inscrit automatiquement et une séance est débitée de ta carte.')}`,
    });
    load();
  }

  async function leaveWait(s: Slot) {
    setBusy(s.id);
    await supabase.from('waitlist').delete().eq('slot_id', s.id).eq('client_id', me!);
    setBusy(null);
    setMsg({ kind: 'ok', text: t('Tu as quitté la liste d’attente.') });
    load();
  }

  async function cancel(b: Booking) {
    setBusy(b.id);
    const { data, error } = await supabase.rpc('cancel_booking', { p_booking: b.id });
    setBusy(null);
    setConfirmCancel(null);
    if (error) return setMsg({ kind: 'error', text: t("L'annulation n'a pas fonctionné. Réessaie.") });
    setMsg({ kind: 'ok', text: data ? t('Réservation annulée : la séance est recréditée sur ta carte.') : t('Réservation annulée. Moins de 24 h avant le cours : la séance est due.') });
    load();
  }

  const daySlots = visible.filter((s) => dayKey(s.starts_at) === day);
  // Vrai dès qu'un créneau libre de la journée demande un crédit que le client n'a pas.
  const manqueCarte = daySlots.some((s) => {
    if (booked.has(s.id)) return false;
    if (s.capacity - (s.taken ?? 0) <= 0) return false;
    return credits(s.activity === 'pt' || !s.activity ? 'pt' : 'group') === 0;
  });
  const isLate = (b: Booking) => !!b.slots && new Date(b.slots.starts_at).getTime() - Date.now() < 24 * 3600000;

  return (
    <Screen>
      <Title accent="Ton agenda.">Réserver</Title>
      {/* Trois lignes d'explication sont devenues une. Les activites sont listees juste
          en dessous dans les creneaux eux-memes : les renommer ici ne disait rien de plus
          et repoussait les cartes du client sous la ligne de flottaison. */}
      <Body muted>Une séance est débitée de ta carte à chaque réservation.</Body>
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {!unlocked ? (
        <LockedCard />
      ) : (
        <>
          <Card>
            <Label>Mes cartes</Label>
            <Row style={{ gap: 10 }}>
              <View style={{ flex: 1, minWidth: 140, padding: 12, borderRadius: 10, backgroundColor: colors.surface2, gap: 2 }}>
                <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.accent, fontSize: 30 }}>{credits('group')}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{t('séance(s) de cours collectifs')}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 140, padding: 12, borderRadius: 10, backgroundColor: colors.surface2, gap: 2 }}>
                <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.accent, fontSize: 30 }}>{credits('pt')}</Text>
                <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>{t('séance(s) de personal training')}</Text>
              </View>
            </Row>
            {passes.map((p) => (
              <View key={p.id} style={{ borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8, gap: 2 }}>
                <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 16 }}>{p.label}</Text>
                <Text style={{ fontFamily: fonts.body, color: p.status === 'pending' ? colors.warning : colors.muted, fontSize: 16 }}>
                  {/* Un abonnement affiche ses dates et rien d'autre. Ecrit comme une
                      carte, il annoncait « 0/0 seance(s) restante(s) » a un client dont
                      le coaching tourne tres bien : un compteur a zero se lit comme une
                      panne, et c'est le coach qui recoit le message. */}
                  {p.status === 'pending'
                    ? t('En attente de validation du paiement par ton coach')
                    : estAbonnement(p)
                      ? `${t('Abonnement en cours')}${p.valid_until ? ` · ${t('valable jusqu’au')} ${fmtDate(p.valid_until)}` : ''}`
                      : `${p.remaining}/${p.total} ${t('séance(s) restante(s)')}${p.valid_until ? ` · ${t('valable jusqu’au')} ${fmtDate(p.valid_until)}` : ''}`}
                </Text>
              </View>
            ))}
            {passes.length === 0 ? <Body muted>Tu n’as pas encore de carte. Choisis une formule ci-dessous.</Body> : null}
          </Card>

          {/* Les formules passent APRES les reservations des qu'il reste des seances.
              Un client qui a une carte valable venait chercher son prochain cours, et
              devait faire defiler toute la liste des prix pour l'atteindre. Sans credit,
              en revanche, les formules sont exactement ce qu'il vient voir : elles
              remontent juste sous ses cartes. */}
          {credits('group') + credits('pt') === 0 ? <OffersSection /> : null}

          {mine.length ? (
            <Card>
              <Label>Mes réservations</Label>
              {mine.length > 1 ? (
                <Button
                  title="Tout ajouter à l’agenda du téléphone"
            icon="reserver"
                  variant="ghost"
                  small
                  onPress={() => addToPhoneCalendar(mine.filter((x) => x.slots).map((x) => x.slots!), 'hmt-reservations')}
                />
              ) : null}
              {mine.map((b) => (
                <View key={b.id} style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
                  <Row style={{ flexWrap: 'nowrap' }}>
                    <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: activityOf(b.slots?.activity).color }} />
                    <Text style={{ flex: 1, fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>
                      {t(activityOf(b.slots?.activity).label)} · {b.slots ? fmtSlot(b.slots) : ''}
                    </Text>
                  </Row>
                  {confirmCancel === b.id ? (
                    <View style={{ gap: 6 }}>
                      <Body style={{ color: isLate(b) ? colors.danger : colors.text }}>
                        {isLate(b) ? t('Moins de 24 h avant le cours : si tu annules, la séance ne sera pas recréditée.') : t('La séance sera recréditée sur ta carte.')}
                      </Body>
                      <Row>
                        <Button title="Confirmer l’annulation" variant="ghost" small loading={busy === b.id} onPress={() => cancel(b)} />
                        <Button title="Garder" small onPress={() => setConfirmCancel(null)} />
                      </Row>
                    </View>
                  ) : (
                    <Row>
                      {b.slots ? <Button title="Agenda du téléphone" icon="reserver" variant="ghost" small onPress={() => addToPhoneCalendar([b.slots!])} /> : null}
                      {b.slots ? <Button title="Google Agenda" variant="ghost" small onPress={() => openGoogleCalendar(b.slots!)} /> : null}
                      <Button title="Annuler" variant="ghost" small onPress={() => setConfirmCancel(b.id)} />
                    </Row>
                  )}
                </View>
              ))}
              <Body muted>Annulation gratuite jusqu’à 24 h avant le cours ; ensuite, la séance est due.</Body>
            </Card>
          ) : null}

          <Row style={{ gap: 6 }}>
            <Chip label="Tous" active={act === 'all'} onPress={() => setAct('all')} />
            {ACTIVITIES.map((a) => (
              <Chip key={a.key} label={a.label} active={act === a.key} onPress={() => setAct(a.key)} />
            ))}
          </Row>
          {myLocs.length > 0 && myLocs.length < 3 ? (
            <Row style={{ gap: 6 }}>
              <Chip label={`${t('Mes formats')} · ${myLocs.map((l) => t(l)).join(', ')}`} active={!allLocs} onPress={() => setAllLocs(false)} />
              <Chip label="Tous les lieux" active={allLocs} onPress={() => setAllLocs(true)} />
            </Row>
          ) : null}

          {slots === null ? (
            <Card><Skeleton lines={6} /></Card>
          ) : days.length === 0 ? (
            <Card>
              <Body muted>Aucun créneau disponible pour ce choix.</Body>
            </Card>
          ) : (
            <>
              <MonthCalendar
                month={month}
                slots={visible}
                selected={day}
                onSelect={setDay}
                onMonth={changeMonth}
                minMonth={new Date()}
                maxMonth={addMonths(new Date(), 2)}
              />
              {day ? (
                <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, fontSize: 16, letterSpacing: 1.6, paddingTop: 4 }}>
                  {new Date(day + 'T12:00:00').toLocaleDateString(dl(), { weekday: 'long', day: 'numeric', month: 'long' }).toUpperCase()}
                </Text>
              ) : null}
              {/* La phrase « il te faut une carte : choisis une formule plus haut » était
                  répétée sur CHAQUE créneau. Sur une journée à quatorze créneaux, elle
                  s'affichait quatorze fois et noyait l'heure, l'activité et le lieu.
                  Elle est dite une fois, ici, et chaque créneau porte une pastille. */}
              {manqueCarte ? (
                <Notice
                  kind="info"
                  text={t('Pour réserver, il te faut une carte ou une séance : choisis une formule plus haut.')}
                />
              ) : null}
              {daySlots.map((s) => {
                const a = activityOf(s.activity);
                const left = s.capacity - (s.taken ?? 0);
                const b = booked.get(s.id);
                const kind = s.activity === 'pt' || !s.activity ? 'pt' : 'group';
                const hasCredit = credits(kind) > 0;
                return (
                  <Card key={s.id} style={{ borderLeftWidth: 4, borderLeftColor: a.color }}>
                    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 22 }}>{fmtTime(s.starts_at)}</Text>
                        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: a.textColor, fontSize: 16 }}>{t(a.label)}</Text>
                        <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                          {s.duration_min} min · {t(s.location)}
                        </Text>
                      </View>
                      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: left > 0 ? colors.accent : colors.danger, fontSize: 16 }}>
                        {left > 0 ? (left === 1 ? t('1 place') : `${left} ${t('places')}`) : t('Complet')}
                      </Text>
                    </Row>
                    {s.location === FLEX_LOCATION && !b ? (
                      <Body muted>{t('Lieu au choix : après la réservation, dis à ton coach par message si tu viens à Nations, à Versoix ou en visio.')}</Body>
                    ) : null}
                    {b ? (
                      <Badge label="Réservé" kind="ok" />
                    ) : left <= 0 ? (
                      waits.has(s.id) ? (
                        <View style={{ gap: 6 }}>
                          <Badge label="Tu es sur la liste d’attente" kind="warn" />
                          <Button title="Quitter la liste d’attente" variant="ghost" small loading={busy === s.id} onPress={() => leaveWait(s)} />
                        </View>
                      ) : hasCredit ? (
                        <View style={{ gap: 6 }}>
                          {s.waiting ? <Body muted>{`${s.waiting} ${t('personne(s) en attente')}`}</Body> : null}
                          <Button title="M’inscrire sur la liste d’attente" variant="secondary" loading={busy === s.id} onPress={() => joinWait(s)} />
                        </View>
                      ) : (
                        <Body muted>{t('Complet. Achète une carte pour pouvoir t’inscrire sur la liste d’attente.')}</Body>
                      )
                    ) : hasCredit ? (
                      <Button title="Réserver · 1 séance débitée" loading={busy === s.id} onPress={() => book(s)} />
                    ) : (
                      <Badge label={kind === 'pt' ? 'Séance PT requise' : 'Carte de cours requise'} kind="warn" />
                    )}
                  </Card>
                );
              })}
            </>
          )}

          {credits('group') + credits('pt') > 0 ? <OffersSection /> : null}
        </>
      )}
    </Screen>
  );
}
