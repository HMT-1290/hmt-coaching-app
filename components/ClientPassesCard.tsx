import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text, dl, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, space, typo } from '../lib/theme';
import { Badge, Body, Button, Card, Chip, DateField, Field, Label, Notice, ProgressBar, Row, SectionHead, Skeleton } from './ui';

/**
 * L'offre souscrite par un client, sur sa fiche coach : ce qu'il a pris, quand, jusqu'à
 * quand, combien de séances il lui reste, et la correction à la main de ce solde.
 *
 * TROIS CHOSES QUI NE SE DEVINENT PAS EN LISANT L'ÉCRAN.
 *
 * 1. Un client peut avoir PLUSIEURS cartes en même temps. Ce n'est pas une hypothèse :
 *    `book_slot` choisit, parmi les cartes valables, celle qui expire le plus tôt
 *    (`order by valid_until nulls last limit 1`). Une carte 10 cours et un personal
 *    training à l'unité coexistent donc très bien, et n'afficher que la dernière
 *    mentirait sur ce que le client possède.
 *
 * 2. `remaining` est une colonne STOCKÉE, pas un calcul. La réservation fait
 *    `remaining - 1`, l'annulation fait `least(total, remaining + 1)`. Corriger le solde,
 *    c'est donc écrire cette colonne — et c'est exactement pour ça que ça passe par une
 *    RPC `security definer` qui vérifie `is_coach()` et qui écrit une ligne d'audit dans
 *    le même geste. Un UPDATE direct depuis le client aurait marché aussi, et c'est bien
 *    le problème.
 *
 * 3. L'online coaching n'est pas une carte : zéro séance, seulement des dates. Il porte
 *    `kind = 'subscription'`, valeur que `credit_kind(activity)` ne rend jamais, donc
 *    `book_slot` ne le choisira JAMAIS comme carte à débiter. Son bloc ne montre pas de
 *    compteur de séances, parce qu'un « 0 séance restante » en gros sur un abonnement
 *    en cours se lit comme une panne.
 */

type Pass = {
  id: string;
  client_id: string;
  offer_id: string | null;
  label: string;
  kind: 'group' | 'pt' | 'subscription';
  total: number;
  remaining: number;
  validity_days: number;
  valid_until: string | null;
  status: 'pending' | 'active' | 'declined';
  source: 'sumup' | 'studio';
  created_at: string;
  activated_at: string | null;
};

type Adjustment = {
  id: string;
  pass_id: string;
  remaining_before: number;
  remaining_after: number;
  total_before: number;
  total_after: number;
  valid_until_before: string | null;
  valid_until_after: string | null;
  reason: string;
  created_at: string;
};

type Offer = { id: string; title: string; credits: number | null; credit_kind: 'group' | 'pt' | null; validity_days: number | null };

const jour = (iso: string | null) =>
  iso ? new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso).toLocaleDateString(dl(), { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
const aujourdhui = () => new Date().toISOString().slice(0, 10);
const expiree = (p: Pass) => !!p.valid_until && p.valid_until < aujourdhui();
const abonnement = (p: Pass) => p.kind === 'subscription';
/** Utilisable = elle sert encore à quelque chose. Un abonnement non expiré sert, même à zéro séance. */
const vivante = (p: Pass) => p.status === 'active' && !expiree(p) && (abonnement(p) || p.remaining > 0);

function etat(p: Pass): { label: string; kind: 'ok' | 'warn' | 'neutral' | 'error' | 'accent' } {
  if (p.status === 'pending') return { label: 'En attente de validation', kind: 'warn' };
  if (p.status === 'declined') return { label: 'Refusée', kind: 'error' };
  if (expiree(p)) return { label: 'Expirée', kind: 'neutral' };
  if (!abonnement(p) && p.remaining === 0) return { label: 'Épuisée', kind: 'neutral' };
  return { label: abonnement(p) ? 'Abonnement en cours' : 'Active', kind: 'ok' };
}

export function ClientPassesCard({ clientId }: { clientId: string }) {
  const [passes, setPasses] = useState<Pass[] | null>(null);
  const [adjustments, setAdjustments] = useState<Adjustment[]>([]);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [openHistory, setOpenHistory] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [granting, setGranting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  // Formulaire de correction
  const [nb, setNb] = useState('');
  const [fin, setFin] = useState('');
  const [motif, setMotif] = useState('');
  // Formulaire d'attribution
  const [offreChoisie, setOffreChoisie] = useState<string | null>(null);
  const [debut, setDebut] = useState(aujourdhui());

  const load = useCallback(async () => {
    const [p, o] = await Promise.all([
      supabase.from('passes').select('*').eq('client_id', clientId).order('created_at', { ascending: false }),
      supabase.from('offers').select('id, title, credits, credit_kind, validity_days').eq('active', true).order('position'),
    ]);
    const liste = (p.data as Pass[]) ?? [];
    setPasses(liste);
    setOffers((o.data as Offer[]) ?? []);
    if (liste.length) {
      const { data: a } = await supabase
        .from('pass_adjustments')
        .select('*')
        .in('pass_id', liste.map((x) => x.id))
        .order('created_at', { ascending: false });
      setAdjustments((a as Adjustment[]) ?? []);
    } else setAdjustments([]);
  }, [clientId]);

  useEffect(() => {
    load();
  }, [load]);

  function ouvrirCorrection(p: Pass) {
    setEditing(p.id);
    setGranting(false);
    setMsg(null);
    setNb(String(p.remaining));
    setFin(p.valid_until ?? '');
    setMotif('');
  }

  async function corriger(p: Pass) {
    const n = Number(nb);
    if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) return setMsg({ kind: 'error', text: t('Indique un nombre de séances entier, zéro ou plus.') });
    if (!motif.trim()) return setMsg({ kind: 'error', text: t('Le motif est obligatoire : c’est lui qui rend la correction défendable plus tard.') });
    setBusy(true);
    const { error } = await supabase.rpc('coach_adjust_pass', {
      p_pass: p.id,
      p_remaining: abonnement(p) ? p.remaining : n,
      p_reason: motif.trim(),
      p_valid_until: fin.trim() || null,
    });
    setBusy(false);
    if (error) {
      if (error.code === 'PGRST202' || /schema cache|does not exist/i.test(error.message))
        return setMsg({ kind: 'error', text: t('Cette action n’est pas encore installée dans la base. Exécute supabase/pass_admin.sql dans l’éditeur SQL Supabase.') });
      return setMsg({ kind: 'error', text: t('La correction n’a pas pu être enregistrée. Réessaie.') });
    }
    setEditing(null);
    setMsg({ kind: 'ok', text: t('Correction enregistrée. Elle est tracée avec ton motif.') });
    load();
  }

  async function attribuer() {
    if (!offreChoisie) return setMsg({ kind: 'error', text: t('Choisis une offre.') });
    setBusy(true);
    const { error } = await supabase.rpc('coach_grant_pass', { p_client: clientId, p_offer: offreChoisie, p_start: debut || null });
    setBusy(false);
    if (error) {
      if (error.code === 'PGRST202' || /schema cache|does not exist/i.test(error.message))
        return setMsg({ kind: 'error', text: t('Cette action n’est pas encore installée dans la base. Exécute supabase/pass_admin.sql dans l’éditeur SQL Supabase.') });
      return setMsg({ kind: 'error', text: t('L’offre n’a pas pu être attribuée. Réessaie.') });
    }
    setGranting(false);
    setOffreChoisie(null);
    setMsg({ kind: 'ok', text: t('Offre attribuée et activée pour ce client.') });
    load();
  }

  if (passes === null)
    return (
      <>
        <SectionHead title="Son offre" />
        <Card>
          <Skeleton lines={4} />
        </Card>
      </>
    );

  const actives = passes.filter(vivante);
  const attente = passes.filter((p) => p.status === 'pending');
  const terminees = passes.filter((p) => !vivante(p) && p.status !== 'pending');

  return (
    <>
      <SectionHead
        title="Son offre"
        count={actives.length ? `${actives.length} ${t(actives.length > 1 ? 'offres en cours' : 'offre en cours')}` : t('Aucune offre en cours')}
        actionLabel="Attribuer"
        onAction={() => {
          setGranting((g) => !g);
          setEditing(null);
          setMsg(null);
        }}
      />
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {granting ? (
        <Card>
          <Label>Attribuer une offre à ce client</Label>
          <Body muted>Pour un paiement encaissé au studio, ou pour un client qui n’est jamais passé par le bouton « J’ai payé ». L’offre est active tout de suite et sa validité part de la date de début.</Body>
          <Row style={{ gap: 6 }}>
            {offers.map((o) => (
              <Chip
                key={o.id}
                label={`${o.title}${o.credits ? ` · ${o.credits}` : ''}`}
                active={offreChoisie === o.id}
                onPress={() => setOffreChoisie(o.id)}
              />
            ))}
          </Row>
          <Row style={{ alignItems: 'flex-end' }}>
            <DateField label="Date de début" value={debut} onChange={setDebut} />
          </Row>
          <Button title="Attribuer l’offre" onPress={attribuer} loading={busy} disabled={!offreChoisie} />
        </Card>
      ) : null}

      {actives.length === 0 && attente.length === 0 ? (
        <Card>
          <Body muted>Ce client n’a aucune offre en cours. Utilise « Attribuer » si tu as encaissé un paiement au studio.</Body>
        </Card>
      ) : null}

      {[...attente, ...actives].map((p) => (
        <PassCard
          key={p.id}
          p={p}
          adjustments={adjustments.filter((a) => a.pass_id === p.id)}
          editing={editing === p.id}
          busy={busy}
          nb={nb}
          fin={fin}
          motif={motif}
          setNb={setNb}
          setFin={setFin}
          setMotif={setMotif}
          onEdit={() => ouvrirCorrection(p)}
          onCancel={() => setEditing(null)}
          onSave={() => corriger(p)}
        />
      ))}

      {terminees.length ? (
        <>
          <Button
            title={`${t(openHistory ? 'Masquer l’historique' : 'Historique des offres')} (${terminees.length})`}
            variant="ghost"
            small
            onPress={() => setOpenHistory((v) => !v)}
          />
          {openHistory
            ? terminees.map((p) => (
                <PassCard
                  key={p.id}
                  p={p}
                  adjustments={adjustments.filter((a) => a.pass_id === p.id)}
                  editing={editing === p.id}
                  busy={busy}
                  nb={nb}
                  fin={fin}
                  motif={motif}
                  setNb={setNb}
                  setFin={setFin}
                  setMotif={setMotif}
                  onEdit={() => ouvrirCorrection(p)}
                  onCancel={() => setEditing(null)}
                  onSave={() => corriger(p)}
                  pale
                />
              ))
            : null}
        </>
      ) : null}
    </>
  );
}

function PassCard({
  p,
  adjustments,
  editing,
  busy,
  nb,
  fin,
  motif,
  setNb,
  setFin,
  setMotif,
  onEdit,
  onCancel,
  onSave,
  pale,
}: {
  p: Pass;
  adjustments: Adjustment[];
  editing: boolean;
  busy: boolean;
  nb: string;
  fin: string;
  motif: string;
  setNb: (v: string) => void;
  setFin: (v: string) => void;
  setMotif: (v: string) => void;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  pale?: boolean;
}) {
  const e = etat(p);
  const abo = abonnement(p);
  const pct = p.total > 0 ? (p.remaining / p.total) * 100 : 0;
  const pas = (d: number) => setNb(String(Math.max(0, (Number(nb) || 0) + d)));

  return (
    <View style={pale ? { opacity: 0.68 } : undefined}>
      <Card>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
          <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 22, lineHeight: 27, flex: 1 }}>{p.label}</Text>
          <Badge label={t(e.label)} kind={e.kind} />
        </Row>

        {/* Les deux dates qu'Eric a demandées, côte à côte et nommées. `activated_at` est
            la vraie date de souscription : `created_at` n'est que la date de la demande,
            et entre les deux il peut s'écouler les jours que met un paiement à être
            confirmé. Pour une carte posée au studio, les deux sont le même instant. */}
        <Row style={{ gap: space.xl }}>
          <View style={{ gap: 2 }}>
            <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label }}>{t('SOUSCRITE LE')}</Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{jour(p.activated_at ?? p.created_at)}</Text>
          </View>
          <View style={{ gap: 2 }}>
            <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label }}>{t('VALABLE JUSQU’AU')}</Text>
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{jour(p.valid_until)}</Text>
          </View>
        </Row>

        {abo ? (
          <Body muted>Abonnement de coaching : pas de séances à décompter, seulement une période de validité.</Body>
        ) : (
          <>
            {/* Le chiffre qui compte prend l'accent, et c'est le seul orange de la carte. */}
            <Row style={{ alignItems: 'baseline', gap: space.sm }}>
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.accent, fontSize: 34, lineHeight: 38 }}>{p.remaining}</Text>
              {/* Une seule chaîne déjà traduite, pas trois enfants : `Text` joint ses
                  enfants texte AVANT de chercher la traduction, donc une phrase coupée
                  par une valeur dynamique ne trouve jamais sa clé et reste en français
                  pour les clients anglophones. */}
              <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 17 }}>
                {`/ ${p.total} ${t('séance(s) restante(s)')} ${t(p.kind === 'pt' ? 'de personal training' : 'de cours collectifs')}`}
              </Text>
            </Row>
            <ProgressBar pct={pct} />
          </>
        )}

        {p.status === 'pending' ? (
          <Body muted>Le client a signalé son paiement. Valide-la depuis l’agenda, onglet Réserver, pour qu’elle démarre.</Body>
        ) : null}

        {editing ? (
          <View style={{ gap: space.md, paddingTop: space.sm }}>
            <Label>Corriger à la main</Label>
            {abo ? (
              <Body muted>Un abonnement n’a pas de séances : seule sa date de fin se corrige.</Body>
            ) : (
              <>
                <Row style={{ alignItems: 'flex-end' }}>
                  <Button title="− 1 séance" variant="secondary" small onPress={() => pas(-1)} />
                  <Field label="Séances restantes" value={nb} onChangeText={setNb} keyboardType="number-pad" />
                  <Button title="+ 1 séance" variant="secondary" small onPress={() => pas(1)} />
                </Row>
                {Number(nb) > p.total ? (
                  <Body muted>Au-dessus du nombre de séances achetées : le total de la carte suivra, sans quoi la séance offerte serait reprise à la première annulation.</Body>
                ) : null}
              </>
            )}
            <Row style={{ alignItems: 'flex-end' }}>
              <DateField label="Valable jusqu’au" value={fin} onChange={setFin} />
            </Row>
            <Field label="Motif (obligatoire)" value={motif} onChangeText={setMotif} placeholder={t('ex. séance offerte, erreur de saisie, blessure')} />
            <Row>
              <Button title="Enregistrer la correction" onPress={onSave} loading={busy} />
              <Button title="Annuler" variant="ghost" small onPress={onCancel} />
            </Row>
          </View>
        ) : p.status === 'active' ? (
          <Button title="Corriger les séances ou la date" variant="ghost" small onPress={onEdit} />
        ) : null}

        {adjustments.length ? (
          <View style={{ gap: space.xs, paddingTop: space.sm }}>
            <Label>Corrections enregistrées</Label>
            {adjustments.map((a) => (
              <Text key={a.id} style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                {jour(a.created_at)} ·{' '}
                {a.remaining_after !== a.remaining_before ? `${a.remaining_before} → ${a.remaining_after} ${t('séance(s)')}` : t('date de fin')}
                {a.valid_until_after !== a.valid_until_before ? ` · ${t('fin au')} ${jour(a.valid_until_after)}` : ''} · « {a.reason} »
              </Text>
            ))}
          </View>
        ) : null}
      </Card>
    </View>
  );
}
