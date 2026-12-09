import { OffersSection } from './OffersSection';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { addToPhoneCalendar } from '../lib/calendar';
import MonthCalendar, { monthStart } from './MonthCalendar';
import { ACTIVITIES, activityOf, dayKey, fmtSlot, fmtTime, fmtDay, LOCATIONS, statusLabel, type Activity, type Booking, type Pass, type Slot } from '../lib/agenda';
import { Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, relief, space, typo } from '../lib/theme';
import { Body, Button, Card, Chip, EmptyState, Field, Label, Notice, Row, Screen, Section, Skeleton, Title } from './ui';

const todayStr = () => dayKey(new Date().toISOString());
const who = (b: Booking) => b.profiles?.full_name ?? b.profiles?.email ?? t('Client');

export default function CoachAgenda() {
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [waiting, setWaiting] = useState<Map<string, string[]>>(new Map());
  const [busy, setBusy] = useState<string | null>(null);
  const [month, setMonth] = useState(() => monthStart(new Date()));
  const [day, setDay] = useState<string>(todayStr());
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  // Formulaire de création
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState('18:00');
  const [duration, setDuration] = useState('45');
  const [location, setLocation] = useState('Nations');
  const [capacity, setCapacity] = useState('1');
  const [title, setTitle] = useState('');
  const [repeat, setRepeat] = useState('1');
  const [activity, setActivity] = useState<Activity>('pt');
  const [pendingPasses, setPendingPasses] = useState<Pass[]>([]);
  const [clients, setClients] = useState<{ id: string; full_name: string | null; email: string | null }[]>([]);
  const [cardOffers, setCardOffers] = useState<{ id: string; title: string; credits: number; credit_kind: 'group' | 'pt'; validity_days: number | null }[]>([]);
  const [studioClient, setStudioClient] = useState<string | null>(null);
  const [studioOffer, setStudioOffer] = useState<string | null>(null);

  const load = useCallback(async () => {
    const from = new Date(Date.now() - 3600000).toISOString();
    const [s, b] = await Promise.all([
      supabase.from('slots').select('*').gte('starts_at', from).order('starts_at').limit(1500),
      supabase
        .from('bookings')
        .select('*, slots!inner(*), profiles(full_name, email)')
        .gte('slots.starts_at', from)
        .in('status', ['pending', 'confirmed'])
        .limit(500),
    ]);
    setSlots((s.data as Slot[]) ?? []);
    setBookings((b.data as Booking[]) ?? []);
    const { data: wl } = await supabase.from('waitlist').select('slot_id, created_at, profiles(full_name, email)').order('created_at');
    const wm = new Map<string, string[]>();
    for (const w of (wl as unknown as { slot_id: string; profiles: { full_name: string | null; email: string | null } | null }[]) ?? [])
      wm.set(w.slot_id, [...(wm.get(w.slot_id) ?? []), (w.profiles?.full_name ?? w.profiles?.email ?? t('Client')).split(' ')[0]]);
    setWaiting(wm);
    const [pp, cl, of] = await Promise.all([
      supabase.from('passes').select('*, profiles(full_name, email)').eq('status', 'pending').order('created_at'),
      supabase.from('profiles').select('id, full_name, email').eq('role', 'client').order('full_name'),
      supabase.from('offers').select('id, title, credits, credit_kind, validity_days').not('credits', 'is', null).order('position'),
    ]);
    setPendingPasses((pp.data as Pass[]) ?? []);
    setClients(cl.data ?? []);
    setCardOffers((of.data as typeof cardOffers) ?? []);
  }, []);

  async function activatePass(p: Pass, ok: boolean) {
    setBusy(p.id);
    const { error } = ok ? await supabase.rpc('activate_pass', { p_pass: p.id }) : await supabase.from('passes').update({ status: 'declined' }).eq('id', p.id);
    if (!error) {
      const { data: me } = await supabase.auth.getUser();
      if (me.user)
        await supabase.from('messages').insert({
          client_id: p.client_id,
          sender_id: me.user.id,
          kind: 'text',
          body: ok
            ? `✅ ${t('Ta carte est activée')} : ${p.label} (${p.total} ${t('séance(s)')}). ${t('Tu peux réserver tes créneaux dans l’onglet Réserver.')}`
            : `${t('Je n’ai pas encore reçu ton paiement pour')} « ${p.label} ». ${t('Écris-moi si besoin.')}`,
        });
    }
    setBusy(null);
    setMsg(error ? { kind: 'error', text: t('Action impossible. Réessaie.') } : { kind: 'ok', text: ok ? t('Carte activée : le client peut réserver.') : t('Demande refusée. Le client est prévenu.') });
    load();
  }

  async function addStudioPass() {
    const o = cardOffers.find((x) => x.id === studioOffer);
    if (!studioClient || !o) return setMsg({ kind: 'error', text: t('Choisis un client et une formule.') });
    setBusy('studio');
    const days = o.validity_days ?? 180;
    const until = new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    const { error } = await supabase.from('passes').insert({
      client_id: studioClient, offer_id: o.id, label: o.title, kind: o.credit_kind, total: o.credits, remaining: o.credits,
      validity_days: days, valid_until: until, status: 'active', source: 'studio', activated_at: new Date().toISOString(),
    });
    setBusy(null);
    setMsg(error ? { kind: 'error', text: t('Action impossible. Réessaie.') } : { kind: 'ok', text: t('Carte ajoutée et activée pour ce client.') });
    setStudioOffer(null);
    load();
  }

  useEffect(() => {
    load();
    const ch = supabase
      .channel('agenda-coach')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings' }, load)
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [load]);

  async function decide(b: Booking, status: 'confirmed' | 'declined') {
    setBusy(b.id);
    const { error } = await supabase.from('bookings').update({ status }).eq('id', b.id);
    setBusy(null);
    setMsg(error ? { kind: 'error', text: t('Action impossible. Réessaie.') } : { kind: 'ok', text: status === 'confirmed' ? t('Réservation confirmée. Le client est prévenu.') : t('Demande refusée. Le client est prévenu.') });
    load();
  }

  async function create() {
    setMsg(null);
    const start = new Date(`${date.trim()}T${time.trim()}:00`);
    const n = Math.max(1, Math.min(12, Number(repeat) || 1));
    if (Number.isNaN(start.getTime())) return setMsg({ kind: 'error', text: t('Vérifie la date (AAAA-MM-JJ) et l’heure (HH:MM).') });
    const rows = Array.from({ length: n }, (_, i) => ({
      starts_at: new Date(start.getTime() + i * 7 * 86400000).toISOString(),
      duration_min: Number(duration) || 60,
      location,
      capacity: Math.max(1, Number(capacity) || 1),
      title: title.trim() || activityOf(activity).label,
      activity,
    }));
    const { error } = await supabase.from('slots').insert(rows);
    if (error) return setMsg({ kind: 'error', text: t('Les créneaux n’ont pas pu être créés.') });
    setMsg({ kind: 'ok', text: n > 1 ? `${n} ${t('créneaux publiés (chaque semaine).')}` : t('Créneau publié. Tes clients le voient tout de suite.') });
    load();
  }

  async function removeSlot(s: Slot) {
    setBusy(s.id);
    await supabase.from('slots').delete().eq('id', s.id);
    setBusy(null);
    load();
  }

  const pending = bookings.filter((b) => b.status === 'pending').sort((a, b) => (a.slots!.starts_at < b.slots!.starts_at ? -1 : 1));
  const bySlot = new Map<string, Booking[]>();
  bookings.forEach((b) => bySlot.set(b.slot_id, [...(bySlot.get(b.slot_id) ?? []), b]));

  return (
    <Screen wide>
      <Title accent="Tes créneaux.">Agenda</Title>
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {/* Le calendrier dessine déjà sa propre carte : l'envelopper dans une seconde
          donnait deux bordures et deux surfaces pour une seule chose. Il est posé
          directement dans la section, comme côté client. */}
      <Section title="Agenda du mois" first>
        {slots && slots.some((x) => (bySlot.get(x.id) ?? []).length) ? (
          <Button
            title="Exporter vers mon agenda"
          icon="reserver"
            variant="ghost"
            small
            onPress={() =>
              addToPhoneCalendar(
                slots
                  .filter((x) => (bySlot.get(x.id) ?? []).length)
                  .map((x) => ({ ...x, note: (bySlot.get(x.id) ?? []).map((b) => who(b)).join(', ') })),
                'hmt-agenda-coach'
              )
            }
          />
        ) : null}
        {slots === null ? (
          <Card>
            <Skeleton lines={6} />
          </Card>
        ) : slots.length === 0 ? (
          <Card>
            <EmptyState title="Aucun créneau publié" text="Publie des créneaux plus bas : ils apparaîtront ici et dans l'app de tes clients." />
          </Card>
        ) : null}
        {slots && slots.length ? (
          <MonthCalendar
            month={month}
            slots={slots}
            selected={day}
            onSelect={setDay}
            onMonth={(m) => {
              setMonth(m);
              const k = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
              const first = slots.find((x) => dayKey(x.starts_at).startsWith(k));
              if (first) setDay(dayKey(first.starts_at));
            }}
            minMonth={new Date()}
          />
        ) : null}
        {slots && slots.length && !slots.some((x) => dayKey(x.starts_at) === day) ? (
          <Card>
            <Body muted>Aucun créneau ce jour-là.</Body>
          </Card>
        ) : null}
        {(slots ?? []).filter((x) => dayKey(x.starts_at) === day).map((s, i, arr) => {
          const list = bySlot.get(s.id) ?? [];
          const newDay = i === 0 || dayKey(arr[i - 1].starts_at) !== dayKey(s.starts_at);
          return (
            <View key={s.id} style={{ gap: space.sm }}>
              {newDay ? <Text style={{ fontFamily: fonts.label, color: colors.muted, ...typo.label, paddingTop: space.sm }}>{fmtDay(s.starts_at).toUpperCase()}</Text> : null}
              <Row style={{ ...relief.card, padding: space.md, justifyContent: 'space-between' }}>
                <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: activityOf(s.activity).color }} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>
                    {fmtTime(s.starts_at)} · {t(activityOf(s.activity).label)} · {s.duration_min} min · {t(s.location)}
                  </Text>
                  <Body muted>
                    {`${list.length}/${s.capacity}`}
                    {list.length ? ' · ' + list.map((b) => `${who(b).split(' ')[0]}${b.status === 'pending' ? ' (?)' : ''}`).join(', ') : ''}
                    {waiting.get(s.id)?.length ? ` · ⏳ ${t('Liste d’attente')} : ${waiting.get(s.id)!.join(', ')}` : ''}
                  </Body>
                </View>
                <Button title="Supprimer" variant="ghost" small loading={busy === s.id} onPress={() => removeSlot(s)} />
              </Row>
            </View>
          );
        })}
      </Section>

      {pendingPasses.length > 0 ? (
        <Card style={{ borderColor: colors.brand }}>
          <Label>{`${t('Cartes à activer')} (${pendingPasses.length})`}</Label>
          <Body muted>Vérifie le paiement dans SumUp, puis active la carte : les séances sont créditées et le client est prévenu.</Body>
          {pendingPasses.map((p) => (
            <View key={p.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>{p.profiles?.full_name ?? p.profiles?.email ?? ''}</Text>
              <Body muted>{`${p.label} · ${p.total} ${t('séance(s)')}`}</Body>
              <Row>
                <Button title="Activer la carte" small loading={busy === p.id} onPress={() => activatePass(p, true)} />
                <Button title="Refuser" variant="ghost" small onPress={() => activatePass(p, false)} />
              </Row>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <Label>Ajouter une carte (paiement au studio)</Label>
        <Body muted>Client</Body>
        <Row style={{ gap: 6 }}>
          {clients.map((c) => (
            <Chip key={c.id} label={(c.full_name ?? c.email ?? '').split(' ').slice(0, 2).join(' ')} active={studioClient === c.id} onPress={() => setStudioClient(c.id)} />
          ))}
        </Row>
        <Body muted>Formule</Body>
        <Row style={{ gap: 6 }}>
          {cardOffers.map((o) => (
            <Chip key={o.id} label={t(o.title)} active={studioOffer === o.id} onPress={() => setStudioOffer(o.id)} />
          ))}
        </Row>
        <Button title="Créditer la carte" loading={busy === 'studio'} onPress={addStudioPass} />
      </Card>

      <OffersSection />

      {pending.length > 0 ? (
      <Card>
        <Label>{`Demandes à valider (${pending.length})`}</Label>
        {pending.map((b) => (
          <View key={b.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
            <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>{who(b)}</Text>
            <Body muted>{b.slots ? fmtSlot(b.slots) : ''}</Body>
            <Row>
              <Button title="Valider" small loading={busy === b.id} onPress={() => decide(b, 'confirmed')} />
              <Button title="Refuser" variant="ghost" small onPress={() => decide(b, 'declined')} />
            </Row>
          </View>
        ))}
      </Card>

      ) : null}

      <Card>
        <Label>Publier des créneaux</Label>
        <Row style={{ gap: 6 }}>
          {ACTIVITIES.map((a) => (
            <Chip key={a.key} label={a.label} active={activity === a.key} onPress={() => { setActivity(a.key); setCapacity(String(a.capacity)); setDuration(String(a.duration)); }} />
          ))}
        </Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Date (AAAA-MM-JJ)" value={date} onChangeText={setDate} />
          <Field label="Heure (HH:MM)" value={time} onChangeText={setTime} />
          <Field label="Durée (min)" value={duration} onChangeText={setDuration} keyboardType="number-pad" />
        </Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Places" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
          <Field label="Répéter (semaines)" value={repeat} onChangeText={setRepeat} keyboardType="number-pad" />
          <Field label="Titre (facultatif)" value={title} onChangeText={setTitle} placeholder="Personal training, small group…" />
        </Row>
        <Row style={{ gap: 6 }}>
          {LOCATIONS.map((l) => (
            <Chip key={l} label={l} active={location === l} onPress={() => setLocation(l)} />
          ))}
        </Row>
        <Button title="Publier" onPress={create} />
      </Card>

    </Screen>
  );
}
