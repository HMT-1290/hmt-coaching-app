import { OffersSection } from './OffersSection';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { addToPhoneCalendar } from '../lib/calendar';
import MonthCalendar, { monthStart } from './MonthCalendar';
import { ACTIVITIES, activityOf, dayKey, fmtSlot, fmtTime, fmtDay, loadActivityMonth, LOCATIONS, statusLabel, type Activity, type ActivityMonth, type Booking, type Pass, type Slot } from '../lib/agenda';
import { Text, dl, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, relief, space, typo } from '../lib/theme';
import { Body, Button, Card, Chip, DateField, EmptyState, Field, Label, Notice, Row, Screen, Section, Skeleton, Title } from './ui';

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
  // Formulaire : le même sert à publier et à corriger. `editing` porte l'identifiant
  // du créneau en cours de modification, ou null quand on en crée un nouveau.
  const [editing, setEditing] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [confirmDup, setConfirmDup] = useState(false);
  const [activites, setActivites] = useState<ActivityMonth[]>([]);
  const [confirmMasque, setConfirmMasque] = useState<Activity | null>(null);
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
  // Gestion des inscrits, repliee par creneau : ouverte partout, elle faisait une page de
  // boutons pour un geste rare.
  const [openSlot, setOpenSlot] = useState<string | null>(null);
  const [confirmOut, setConfirmOut] = useState<string | null>(null);
  const [rendre, setRendre] = useState(true);
  const [prevenir, setPrevenir] = useState(true);
  const [activePasses, setActivePasses] = useState<Pass[]>([]);
  const [confirmPass, setConfirmPass] = useState<string | null>(null);

  const chargerActivites = useCallback(async () => {
    setActivites(await loadActivityMonth(month));
  }, [month]);

  useEffect(() => {
    chargerActivites();
  }, [chargerActivites]);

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
    const [pp, ap, cl, of] = await Promise.all([
      supabase.from('passes').select('*, profiles(full_name, email)').eq('status', 'pending').order('created_at'),
      supabase.from('passes').select('*, profiles(full_name, email)').eq('status', 'active').order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, full_name, email').eq('role', 'client').order('full_name'),
      supabase.from('offers').select('id, title, credits, credit_kind, validity_days').not('credits', 'is', null).order('position'),
    ]);
    setPendingPasses((pp.data as Pass[]) ?? []);
    setActivePasses((ap.data as Pass[]) ?? []);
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
            ? p.kind === 'subscription'
              ? `✅ ${t('Ton abonnement est activé')} : ${p.label}. ${t('Bon entraînement !')}`
              : `✅ ${t('Ta carte est activée')} : ${p.label} (${p.total} ${t('séance(s)')}). ${t('Tu peux réserver tes créneaux dans l’onglet Réserver.')}`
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

  /**
   * Traduit une erreur de RPC en phrase utile.
   *
   * POURQUOI CE CAS A PART. Le 15.12 Eric a signale qu'inscrire un client « ne marchait
   * pas ». Le bouton etait parfait : il appelait `coach_book_slot`, qui N'EXISTAIT PAS en
   * base — le fichier `supabase/coach_inscriptions.sql` n'avait jamais ete execute.
   * PostgREST repond PGRST202, le code ne reconnaissait pas ce cas, et affichait
   * « Action impossible. Réessaie. » — c'est-a-dire : reessaie ce qui ne pourra jamais
   * marcher. Ca lui a coute un rapport de bug pour une cause qui tenait en une ligne.
   * Une fonction manquante n'est pas un echec passager, et le message doit le dire.
   */
  function erreurRpc(error: { code?: string; message?: string } | null, defaut?: string) {
    if (error?.code === 'PGRST202' || /schema cache|does not exist/i.test(error?.message ?? ''))
      return t('Cette action n’est pas encore installée dans la base. Exécute supabase/coach_inscriptions.sql dans l’éditeur SQL Supabase.');
    return defaut ?? t('Action impossible. Réessaie.');
  }

  /**
   * Inscrit un client a sa place. La RPC `coach_book_slot` refuse si sa carte ne couvre
   * pas cette activite : Eric a choisi de debiter comme une reservation normale, donc une
   * inscription sans credit n'existe pas.
   */
  async function inscrire(s: Slot, clientId: string) {
    setBusy(`in-${s.id}-${clientId}`);
    const { error } = await supabase.rpc('coach_book_slot', { p_slot: s.id, p_client: clientId });
    setBusy(null);
    // La RPC leve des CODES. Sans cette traduction le coach lit « no_credit » et ne sait
    // pas que c'est la carte du client qui manque, pas son propre geste qui a rate.
    const raisons: Record<string, string> = {
      no_credit: t('Ce client n’a pas de carte valable pour cette activité. Crédite-lui une carte d’abord.'),
      already_booked: t('Ce client est déjà inscrit sur ce créneau.'),
      slot_full: t('Ce créneau est complet.'),
      slot_past: t('Ce créneau est déjà passé.'),
    };
    const code = Object.keys(raisons).find((k) => error?.message?.includes(k));
    setMsg(
      error
        ? { kind: 'error', text: code ? raisons[code] : erreurRpc(error) }
        : { kind: 'ok', text: t('Client inscrit. Une séance a été décomptée de sa carte et il est prévenu.') },
    );
    load();
  }

  /** Retire un client d'un creneau, avec ou sans remboursement, avec ou sans message. */
  async function retirer(b: Booking) {
    setBusy(b.id);
    const { error } = await supabase.rpc('coach_cancel_booking', { p_booking: b.id, p_refund: rendre, p_notify: prevenir });
    setBusy(null);
    setConfirmOut(null);
    // Meme fichier SQL manquant que `coach_book_slot` : ce bouton-la est casse pour
    // exactement la meme raison, Eric ne l'avait simplement pas encore essaye.
    setMsg(
      error
        ? { kind: 'error', text: erreurRpc(error) }
        : { kind: 'ok', text: rendre ? t('Client retiré, sa séance lui est rendue.') : t('Client retiré, sa séance n’est pas rendue.') },
    );
    load();
  }

  /**
   * Supprime une carte attribuee par erreur. Pas de RPC : la politique
   * `passes_coach_write ... for all` couvre deja le delete. Et comme
   * `bookings.pass_id` est `on delete set null`, les seances deja reservees avec cette
   * carte RESTENT, le client garde sa place. C'est ce qu'Eric a choisi.
   */
  async function supprimerCarte(p: Pass) {
    setBusy(p.id);
    const { error } = await supabase.from('passes').delete().eq('id', p.id);
    setBusy(null);
    setConfirmPass(null);
    setMsg(
      error
        ? { kind: 'error', text: t('Action impossible. Réessaie.') }
        : { kind: 'ok', text: t('Carte supprimée. Les séances déjà réservées avec elle sont conservées.') },
    );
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

  /** Remplit le formulaire avec un créneau existant et passe en mode correction. */
  function startEdit(s: Slot) {
    const d = new Date(s.starts_at);
    setEditing(s.id);
    setConfirmDel(null);
    setMsg(null);
    setDate(dayKey(s.starts_at));
    setTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
    setDuration(String(s.duration_min));
    setLocation(s.location);
    setCapacity(String(s.capacity));
    setTitle(s.title ?? '');
    setActivity((s.activity as Activity) ?? 'pt');
    setRepeat('1');
  }

  function cancelEdit() {
    setEditing(null);
    setMsg(null);
    setDate(day);
    setTitle('');
    setRepeat('1');
  }

  async function save() {
    setMsg(null);
    const start = new Date(`${date.trim()}T${time.trim()}:00`);
    if (Number.isNaN(start.getTime())) return setMsg({ kind: 'error', text: t('Vérifie la date et l’heure.') });
    const dur = Number(duration) || 60;
    const cap = Math.max(1, Number(capacity) || 1);
    const name = title.trim() || activityOf(activity).label;

    if (editing) {
      setBusy(editing);
      const { data, error } = await supabase.rpc('update_slot', {
        p_slot: editing, p_starts_at: start.toISOString(), p_duration: dur,
        p_location: location, p_capacity: cap, p_activity: activity, p_title: name,
      });
      setBusy(null);
      if (error) {
        // Le seul refus qu'Eric peut corriger lui-même mérite d'être nommé.
        const trop = String(error.message ?? '').includes('capacity_below_booked');
        return setMsg({ kind: 'error', text: trop ? t('Il y a déjà plus d’inscrits que le nombre de places que tu demandes.') : t('La modification n’a pas pu être enregistrée.') });
      }
      const n = Number(data) || 0;
      setMsg({ kind: 'ok', text: n > 0 ? `${t('Créneau modifié.')} ${n} ${n > 1 ? t('clients prévenus.') : t('client prévenu.')}` : t('Créneau modifié.') });
      setEditing(null);
      setTitle('');
      return load();
    }

    const n = Math.max(1, Math.min(12, Number(repeat) || 1));
    const rows = Array.from({ length: n }, (_, i) => ({
      starts_at: new Date(start.getTime() + i * 7 * 86400000).toISOString(),
      duration_min: dur,
      location,
      capacity: cap,
      title: name,
      activity,
    }));
    setBusy('new');
    const { error } = await supabase.from('slots').insert(rows);
    setBusy(null);
    if (error) return setMsg({ kind: 'error', text: t('Les créneaux n’ont pas pu être créés.') });
    setMsg({ kind: 'ok', text: n > 1 ? `${n} ${t('créneaux publiés (chaque semaine).')}` : t('Créneau publié. Tes clients le voient tout de suite.') });
    load();
  }

  /**
   * Recopie les créneaux du mois affiché vers le mois suivant.
   *
   * Tout le calcul est fait en base par `duplicate_month` : le report se fait par jour
   * de la semaine, les créneaux déjà présents sont ignorés, et AUCUNE réservation n'est
   * recopiée. Un client inscrit en décembre n'est pas inscrit d'office en janvier.
   */
  /**
   * Retire une activité de l'offre pour le mois affiché, ou l'y remet.
   *
   * Rien n'est supprimé : les créneaux restent en base avec leurs réservations. Ils
   * cessent d'être proposés et ne sont plus réservables. Un client DÉJÀ INSCRIT continue
   * de voir sa séance — sinon il perdrait de vue sa propre réservation sans que personne
   * ne l'ait annulée. Et le passé n'est jamais touché.
   */
  async function masquerActivite(a: Activity, cacher: boolean) {
    const iso = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-01`;
    setBusy('masque');
    const { data, error } = await supabase.rpc('set_activity_hidden', { p_month: iso, p_activity: a, p_hidden: cacher });
    setBusy(null);
    setConfirmMasque(null);
    if (error) return setMsg({ kind: 'error', text: t("Le changement n'a pas pu se faire. Réessaie.") });
    const r = (data ?? {}) as { creneaux?: number; inscrits?: number };
    const n = r.creneaux ?? 0;
    const label = ACTIVITIES.find((x) => x.key === a)?.label ?? a;
    setMsg({
      kind: 'ok',
      text: cacher
        ? `${label} : ${n} ${n > 1 ? t('créneaux retirés de l’offre') : t('créneau retiré de l’offre')}${r.inscrits ? `, ${r.inscrits} ${r.inscrits > 1 ? t('clients gardent leur place') : t('client garde sa place')}` : ''}.`
        : `${label} : ${n} ${n > 1 ? t('créneaux remis dans l’offre') : t('créneau remis dans l’offre')}.`,
    });
    load();
    chargerActivites();
  }

  async function dupliquerMois() {
    const cible = new Date(month.getFullYear(), month.getMonth() + 1, 1);
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    setBusy('dup');
    const { data, error } = await supabase.rpc('duplicate_month', { p_source: iso(month), p_target: iso(cible) });
    setBusy(null);
    setConfirmDup(false);
    if (error) return setMsg({ kind: 'error', text: t('La duplication n’a pas pu se faire. Réessaie.') });
    const r = (data ?? {}) as { cree?: number; existant?: number; hors_mois?: number; passe?: number };
    const cree = r.cree ?? 0;
    // Le détail de ce qui n'a PAS été recopié compte autant que le reste : sans lui, le
    // coach croit son mois complet alors qu'un 5e lundi a été laissé de côté.
    const restes = [
      r.existant ? `${r.existant} ${t('déjà présents')}` : null,
      r.hors_mois ? `${r.hors_mois} ${t('sans équivalent le mois suivant')}` : null,
      r.passe ? `${r.passe} ${t('déjà passés')}` : null,
    ].filter(Boolean);
    setMsg({
      kind: cree ? 'ok' : 'error',
      text:
        (cree
          ? `${cree} ${cree > 1 ? t('créneaux copiés vers') : t('créneau copié vers')} ${moisSuivant()}.`
          : `${t('Rien à copier vers')} ${moisSuivant()}.`) + (restes.length ? ` ${t('Ignorés :')} ${restes.join(', ')}.` : ''),
    });
    load();
  }

  const moisSuivant = () =>
    new Date(month.getFullYear(), month.getMonth() + 1, 1).toLocaleDateString(dl(), { month: 'long', year: 'numeric' });
  const creneauxDuMois = (slots ?? []).filter((x) => {
    const d = new Date(x.starts_at);
    return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
  }).length;

  async function removeSlot(s: Slot) {
    setBusy(s.id);
    // Passe par delete_slot et non par un delete direct : la RPC rend la séance à la
    // carte de chaque inscrit et le prévient. Un delete sur la table détruisait la
    // réservation en cascade, sans remboursement et sans un mot.
    const { data, error } = await supabase.rpc('delete_slot', { p_slot: s.id });
    setBusy(null);
    setConfirmDel(null);
    if (editing === s.id) setEditing(null);
    const n = Number(data) || 0;
    setMsg(
      error
        ? { kind: 'error', text: t('Le créneau n’a pas pu être supprimé.') }
        : { kind: 'ok', text: n > 0 ? `${t('Créneau supprimé.')} ${n} ${n > 1 ? t('clients prévenus, séances rendues.') : t('client prévenu, séance rendue.')}` : t('Créneau supprimé.') }
    );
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
            // Choisir un jour arme le formulaire sur ce jour-là : c'est presque
            // toujours la date qu'on s'apprête à saisir juste en dessous.
            onSelect={(d) => {
              setDay(d);
              if (!editing) setDate(d);
            }}
            onMonth={(m) => {
              setMonth(m);
              const k = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`;
              const first = slots.find((x) => dayKey(x.starts_at).startsWith(k));
              if (first) setDay(dayKey(first.starts_at));
            }}
            minMonth={new Date()}
          />
        ) : null}
        {/* Les activités proposées ce mois-ci. Décocher retire l'activité de l'offre
            sans rien détruire : les créneaux restent, ils cessent d'être proposés.
            Le nombre d'inscrits est affiché AVANT la confirmation, parce que c'est
            exactement l'information qui fait hésiter, et qu'elle ne doit pas se
            découvrir après coup. */}
        {activites.length ? (
          <Card>
            <Label>{`${t('Activités proposées en')} ${month.toLocaleDateString(dl(), { month: 'long' })}`}</Label>
            {activites.map((a) => {
              const def = ACTIVITIES.find((x) => x.key === a.activity);
              const tout = a.caches >= a.a_venir && a.a_venir > 0;
              const enCours = confirmMasque === a.activity;
              return (
                <View key={a.activity} style={{ gap: 8 }}>
                  <Row style={{ gap: 10 }}>
                    <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: def?.color ?? colors.muted }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>
                        {def?.label ?? a.activity}
                      </Text>
                      <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                        {`${a.a_venir} ${a.a_venir > 1 ? t('créneaux à venir') : t('créneau à venir')}`}
                        {a.inscrits ? ` · ${a.inscrits} ${a.inscrits > 1 ? t('inscrits') : t('inscrit')}` : ''}
                        {tout ? ` · ${t('retiré de l’offre')}` : a.caches ? ` · ${a.caches} ${t('déjà retirés')}` : ''}
                      </Text>
                    </View>
                    {tout ? (
                      <Button
                        title="Remettre"
                        variant="ghost"
                        small
                        loading={busy === 'masque'}
                        onPress={() => masquerActivite(a.activity, false)}
                      />
                    ) : (
                      <Button
                        title="Retirer"
                        variant="ghost"
                        small
                        onPress={() => {
                          setMsg(null);
                          setConfirmMasque(enCours ? null : a.activity);
                        }}
                      />
                    )}
                  </Row>
                  {enCours ? (
                    <View style={{ gap: 8, paddingLeft: 22 }}>
                      <Body>
                        {`${t('Retirer')} ${def?.label ?? a.activity} ${t('de l’offre pour')} ${month.toLocaleDateString(dl(), { month: 'long', year: 'numeric' })} ?`}
                      </Body>
                      <Body muted>
                        {a.inscrits
                          ? `${a.a_venir} ${a.a_venir > 1 ? t('créneaux à venir disparaissent de l’agenda de tes clients et ne sont plus réservables. Rien n’est supprimé.') : t('créneau à venir disparaît de l’agenda de tes clients et n’est plus réservable. Rien n’est supprimé.')} ${a.inscrits} ${a.inscrits > 1 ? t('clients déjà inscrits gardent leur place et continuent de voir leur séance.') : t('client déjà inscrit garde sa place et continue de voir sa séance.')}`
                          : `${a.a_venir} ${a.a_venir > 1 ? t('créneaux à venir disparaissent de l’agenda de tes clients et ne sont plus réservables. Rien n’est supprimé.') : t('créneau à venir disparaît de l’agenda de tes clients et n’est plus réservable. Rien n’est supprimé.')} ${t('Personne n’est inscrit.')}`}
                      </Body>
                      <Body muted>Les séances déjà passées ne bougent pas. Tu peux remettre l'activité quand tu veux.</Body>
                      <Row>
                        <View style={{ flexGrow: 1 }}>
                          <Button
                            title="Retirer de l'offre"
                            loading={busy === 'masque'}
                            onPress={() => masquerActivite(a.activity, true)}
                          />
                        </View>
                        <Button title="Annuler" variant="ghost" onPress={() => setConfirmMasque(null)} />
                      </Row>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Card>
        ) : null}

        {/* Dupliquer le mois : posé sous le calendrier, parce que le mois concerné est
            celui que le calendrier affiche, pas celui d'aujourd'hui. Le bouton nomme les
            deux mois, pour qu'on ne se trompe pas de sens. */}
        {creneauxDuMois > 0 ? (
          confirmDup ? (
            <Card>
              <Body>
                {`${t('Copier les')} ${creneauxDuMois} ${creneauxDuMois > 1 ? t('créneaux de') : t('créneau de')} ${month.toLocaleDateString(dl(), { month: 'long' })} ${t('vers')} ${moisSuivant()} ?`}
              </Body>
              <Body muted>
                Les créneaux gardent leur jour de la semaine : un cours du 2e lundi reste un 2e lundi. Les
                réservations ne sont pas copiées, et un créneau déjà présent est ignoré.
              </Body>
              <Row>
                <View style={{ flexGrow: 1 }}>
                  <Button title="Copier le mois" onPress={dupliquerMois} loading={busy === 'dup'} />
                </View>
                <Button title="Annuler" variant="ghost" onPress={() => setConfirmDup(false)} />
              </Row>
            </Card>
          ) : (
            <Button
              title={`Dupliquer vers ${moisSuivant()}`}
              icon="reserver"
              variant="ghost"
              small
              onPress={() => {
                setMsg(null);
                setConfirmDup(true);
              }}
            />
          )
        ) : null}
        {slots && slots.length && !slots.some((x) => dayKey(x.starts_at) === day) ? (
          <Card>
            <Body muted>Aucun créneau ce jour-là.</Body>
          </Card>
        ) : null}
        {(slots ?? []).filter((x) => dayKey(x.starts_at) === day).map((s, i, arr) => {
          const list = bySlot.get(s.id) ?? [];
          const libres = clients.filter((c) => !list.some((b) => b.client_id === c.id));
          const newDay = i === 0 || dayKey(arr[i - 1].starts_at) !== dayKey(s.starts_at);
          const enAttente = waiting.get(s.id)?.length ?? 0;
          return (
            <View key={s.id} style={{ gap: space.sm }}>
              {newDay ? <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label, paddingTop: space.sm }}>{fmtDay(s.starts_at).toUpperCase()}</Text> : null}
              <View style={{ ...relief.card, padding: space.md, gap: space.sm, borderColor: editing === s.id ? colors.focus : undefined }}>
                {/* La carte etait illisible et la cause tenait en une ligne : le texte et
                    les trois boutons se partageaient la MEME rangee. A 390 px, il restait
                    une colonne de 150 px au texte, et « 09:00 · Personal training · 45 min
                    · Visio, Nations ou Versoix » s'y repliait sur six lignes pendant que
                    les boutons tenaient confortablement a cote.

                    Reprise sur la structure de la reference : l'heure est traitee en
                    CHIFFRE HEROS, l'activite a sa ligne, le lieu et la duree passent en
                    gris dessous, le remplissage devient une statistique a droite avec son
                    libelle minuscule, et les trois actions descendent sur leur PROPRE
                    rangee, separees par un filet. Plus rien ne se dispute la largeur. */}
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md }}>
                  <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: activityOf(s.activity).color }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 26, lineHeight: 30 }}>{fmtTime(s.starts_at)}</Text>
                    <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 18 }}>{t(activityOf(s.activity).label)}</Text>
                    <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, lineHeight: 21 }}>
                      {s.duration_min} min · {t(s.location)}
                    </Text>
                  </View>
                  {/* Le remplissage en statistique : le chiffre porte, le libelle explique.
                      Il etait noye en tete d'une ligne grise qui continuait sur les prenoms. */}
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: list.length >= s.capacity ? colors.accent : colors.text, fontSize: 24, lineHeight: 28 }}>
                      {`${list.length}/${s.capacity}`}
                    </Text>
                    <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label }}>{t('INSCRITS')}</Text>
                  </View>
                </Row>
                {list.length || enAttente ? (
                  <Body muted>
                    {list.length ? list.map((b) => `${who(b).split(' ')[0]}${b.status === 'pending' ? ' (?)' : ''}`).join(', ') : ''}
                    {enAttente ? `${list.length ? ' · ' : ''}${t('Liste d’attente')} : ${waiting.get(s.id)!.join(', ')}` : ''}
                  </Body>
                ) : null}
                {/* Le coach continue de voir ses créneaux retirés, sinon il ne saurait
                    plus ce qu'il a dans son agenda. Il faut juste que ce soit dit. */}
                {s.hidden ? (
                  <Text style={{ fontFamily: fonts.body, color: colors.warning, fontSize: 16 }}>
                    Retiré de l'offre : tes clients ne le voient plus, sauf ceux déjà inscrits.
                  </Text>
                ) : null}
                <Row style={{ gap: space.xs, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.line }}>
                  {/* Le crayon a saute : avec lui les trois actions demandaient encore
                      320 px pour une rangee de 311. Un bouton nomme « Modifier » n'a
                      pas besoin d'une icone pour dire ce qu'il fait. */}
                  <Button title={editing === s.id ? 'En cours' : 'Modifier'} variant="secondary" small disabled={editing === s.id} onPress={() => startEdit(s)} />
                  <Button
                    title={openSlot === s.id ? 'Fermer' : 'Inscrits'}
                    variant="ghost"
                    small
                    onPress={() => {
                      setMsg(null);
                      setConfirmOut(null);
                      setOpenSlot(openSlot === s.id ? null : s.id);
                    }}
                  />
                  <Button title="Supprimer" variant="ghost" small onPress={() => setConfirmDel(confirmDel === s.id ? null : s.id)} />
                </Row>
                {/* Inscrire et retirer a la main. Les deux pastilles ne sont pas un detail :
                    sans elles, retirer quelqu'un rendait TOUJOURS sa seance, meme un client
                    qui ne s'est pas presente. */}
                {openSlot === s.id ? (
                  <View style={{ gap: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.line }}>
                    {list.map((b) => (
                      <View key={b.id} style={{ gap: 6 }}>
                        <Row style={{ justifyContent: 'space-between' }}>
                          <Body>{`${who(b)}${b.status === 'pending' ? ` · ${t('à valider')}` : ''}`}</Body>
                          <Button
                            title="Retirer"
                            variant="ghost"
                            small
                            onPress={() => {
                              setMsg(null);
                              setRendre(true);
                              setPrevenir(true);
                              setConfirmOut(confirmOut === b.id ? null : b.id);
                            }}
                          />
                        </Row>
                        {confirmOut === b.id ? (
                          <View style={{ gap: space.sm }}>
                            <Body muted>Décoche si tu ne veux pas lui rendre la séance, ou si tu l’as déjà prévenu.</Body>
                            <Row style={{ gap: 6 }}>
                              <Chip label={rendre ? 'Séance rendue' : 'Séance perdue'} active={rendre} onPress={() => setRendre(!rendre)} />
                              <Chip label={prevenir ? 'Client prévenu' : 'Sans message'} active={prevenir} onPress={() => setPrevenir(!prevenir)} />
                            </Row>
                            <Row>
                              <Button title="Confirmer le retrait" variant="danger" small loading={busy === b.id} onPress={() => retirer(b)} />
                              <Button title="Annuler" variant="ghost" small onPress={() => setConfirmOut(null)} />
                            </Row>
                          </View>
                        ) : null}
                      </View>
                    ))}
                    {list.length === 0 ? <Body muted>Personne n’est inscrit sur ce créneau.</Body> : null}
                    {list.length >= s.capacity ? (
                      <Notice kind="info" text={t('Ce créneau est complet. Ajoute une place avec « Modifier » si tu veux y caler quelqu’un.')} />
                    ) : (
                      <View style={{ gap: 6 }}>
                        <Body muted>Inscrire un client. Une séance part de sa carte.</Body>
                        {libres.length === 0 ? (
                          <Body muted>Tous tes clients sont déjà inscrits.</Body>
                        ) : (
                          <Row style={{ gap: 6 }}>
                            {libres.map((c) => (
                              <Chip
                                key={c.id}
                                label={(c.full_name ?? c.email ?? '').split(' ').slice(0, 2).join(' ')}
                                active={busy === `in-${s.id}-${c.id}`}
                                onPress={() => inscrire(s, c.id)}
                              />
                            ))}
                          </Row>
                        )}
                      </View>
                    )}
                  </View>
                ) : null}
                {/* La confirmation dit ce que la suppression va coûter aux clients,
                    pas seulement qu'elle est définitive. */}
                {confirmDel === s.id ? (
                  <View style={{ gap: space.sm }}>
                    <Notice
                      kind={list.length || enAttente ? 'warn' : 'info'}
                      text={
                        list.length
                          ? `${list.length} ${list.length > 1 ? t('clients sont inscrits.') : t('client est inscrit.')} ${t('Leur séance sera remise sur leur carte et ils recevront un message.')}`
                          : enAttente
                            ? t('Personne n’est inscrit, mais la liste d’attente de ce créneau sera effacée.')
                            : t('Personne n’est inscrit sur ce créneau.')
                      }
                    />
                    <Row>
                      <Button title="Confirmer la suppression" variant="danger" small loading={busy === s.id} onPress={() => removeSlot(s)} />
                      <Button title="Annuler" variant="ghost" small onPress={() => setConfirmDel(null)} />
                    </Row>
                  </View>
                ) : null}
              </View>
            </View>
          );
        })}

        {/* Le formulaire vit sous le jour affiché, pas en bas de page derrière les
            cartes et les offres : on regarde une journée, on y ajoute un créneau. */}
        <Card style={editing ? { borderColor: colors.focus } : undefined}>
          <Label>{editing ? 'Modifier ce créneau' : 'Publier des créneaux'}</Label>
          {editing ? <Body muted>Tes clients inscrits seront prévenus si tu changes l’heure ou le lieu.</Body> : null}
          <Row style={{ gap: 6 }}>
            {ACTIVITIES.map((a) => (
              <Chip key={a.key} label={a.label} active={activity === a.key} onPress={() => { setActivity(a.key); setCapacity(String(a.capacity)); setDuration(String(a.duration)); }} />
            ))}
          </Row>
          <Row style={{ alignItems: 'flex-end' }}>
            <DateField label="Date" value={date} onChange={setDate} min={todayStr()} />
            <DateField label="Heure" value={time} onChange={setTime} mode="time" />
            <Field label="Durée (min)" value={duration} onChangeText={setDuration} keyboardType="number-pad" />
          </Row>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Places" value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
            {editing ? null : <Field label="Répéter (semaines)" value={repeat} onChangeText={setRepeat} keyboardType="number-pad" />}
            <Field label="Titre (facultatif)" value={title} onChangeText={setTitle} placeholder="Personal training, small group…" />
          </Row>
          <Row style={{ gap: 6 }}>
            {LOCATIONS.map((l) => (
              <Chip key={l} label={l} active={location === l} onPress={() => setLocation(l)} />
            ))}
          </Row>
          <Row>
            <Button title={editing ? 'Enregistrer' : 'Publier'} loading={busy === (editing ?? 'new')} onPress={save} />
            {editing ? <Button title="Annuler" variant="ghost" onPress={cancelEdit} /> : null}
          </Row>
        </Card>
      </Section>

      {pendingPasses.length > 0 ? (
        <Card style={{ borderColor: colors.accent }}>
          <Label>{`${t('Cartes à activer')} (${pendingPasses.length})`}</Label>
          <Body muted>Vérifie le paiement dans SumUp, puis active la carte : les séances sont créditées et le client est prévenu.</Body>
          {pendingPasses.map((p) => (
            <View key={p.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{p.profiles?.full_name ?? p.profiles?.email ?? ''}</Text>
              <Body muted>{p.kind === 'subscription' ? `${t(p.label)} · ${t('abonnement')}` : `${p.label} · ${p.total} ${t('séance(s)')}`}</Body>
              <Row>
                <Button title={p.kind === 'subscription' ? 'Activer l’abonnement' : 'Activer la carte'} small loading={busy === p.id} onPress={() => activatePass(p, true)} />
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

      {/* Les cartes en cours, pour en retirer une attribuee par erreur. Le nombre de
          seances DEJA RESERVEES avec elle est affiche avant la confirmation : c'est le
          seul chiffre qui dit ce que la suppression laisse derriere elle. */}
      <Card>
        <Label>{`${t('Cartes attribuées')} (${activePasses.length})`}</Label>
        {activePasses.length === 0 ? <Body muted>Aucune carte active en ce moment.</Body> : null}
        {activePasses.map((p) => {
          const reservees = bookings.filter((b) => b.pass_id === p.id).length;
          return (
            <View key={p.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{p.profiles?.full_name ?? p.profiles?.email ?? ''}</Text>
                  <Body muted>
                    {`${t(p.label)} · ${p.kind === 'subscription' ? t('abonnement') : `${p.remaining}/${p.total} ${t('séance(s)')}`}${p.valid_until ? ` · ${t('jusqu’au')} ${new Date(p.valid_until).toLocaleDateString(dl())}` : ''}`}
                  </Body>
                </View>
                <Button
                  title="Supprimer"
                  variant="ghost"
                  small
                  onPress={() => {
                    setMsg(null);
                    setConfirmPass(confirmPass === p.id ? null : p.id);
                  }}
                />
              </Row>
              {confirmPass === p.id ? (
                <View style={{ gap: space.sm }}>
                  <Notice
                    kind={reservees ? 'warn' : 'info'}
                    text={
                      reservees
                        ? `${reservees} ${reservees > 1 ? t('séances à venir ont été réservées avec cette carte : elles sont conservées et le client garde sa place.') : t('séance à venir a été réservée avec cette carte : elle est conservée et le client garde sa place.')} ${t('Les séances non utilisées sont perdues.')}`
                        : t('Aucune séance à venir n’a été réservée avec cette carte. Les séances non utilisées sont perdues.')
                    }
                  />
                  <Row>
                    <Button title="Confirmer la suppression" variant="danger" small loading={busy === p.id} onPress={() => supprimerCarte(p)} />
                    <Button title="Annuler" variant="ghost" small onPress={() => setConfirmPass(null)} />
                  </Row>
                </View>
              ) : null}
            </View>
          );
        })}
      </Card>

      <OffersSection />

      {pending.length > 0 ? (
      <Card>
        <Label>{`Demandes à valider (${pending.length})`}</Label>
        {pending.map((b) => (
          <View key={b.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{who(b)}</Text>
            <Body muted>{b.slots ? fmtSlot(b.slots) : ''}</Body>
            <Row>
              <Button title="Valider" small loading={busy === b.id} onPress={() => decide(b, 'confirmed')} />
              <Button title="Refuser" variant="ghost" small onPress={() => decide(b, 'declined')} />
            </Row>
          </View>
        ))}
      </Card>

      ) : null}

    </Screen>
  );
}
