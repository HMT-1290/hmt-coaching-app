import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, View } from 'react-native';
import { RichText } from './RichText';
import { PackBand } from './Relief';
import { BackLink, Body, Button, Card, Chip, Field, Label, Notice, Row, Section, Skeleton, Title } from './ui';
import { useAuth } from '../lib/auth';
import { Text, dl, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, relief, space, typo } from '../lib/theme';

type Offer = {
  id: string;
  title: string;
  description: string | null;
  price_chf: number | null;
  period: string | null;
  url: string | null;
  active: boolean;
  position: number;
  credits?: number | null;
  credit_kind?: 'group' | 'pt' | null;
  validity_days?: number | null;
};

/**
 * La couleur et la famille d'un pack se DEDUISENT des colonnes qui existent deja
 * (`credit_kind`, `price_chf`). Aucune migration, aucune colonne a saisir : une offre
 * creee demain depuis l'app prend sa couleur toute seule.
 *
 * La palette est celle des activites de `lib/agenda.ts`, deja actee — c'est la seule
 * famille de couleurs que la charte autorise a cote de l'orange.
 */
const couleurPack = (o: Offer) =>
  // Reassombries le 23.12 avec le pave #E9EEF5 : 4,37 / 4,30 / 4,37:1 avant correction.
  o.credit_kind === 'pt' ? '#AE4666' : o.credit_kind === 'group' ? (Number(o.price_chf) >= 200 ? '#65702E' : '#876415') : colors.accent;
const famillePack = (o: Offer) =>
  o.credit_kind === 'pt' ? 'PERSONAL TRAINING' : o.credit_kind === 'group' ? (Number(o.price_chf) >= 200 ? 'CARTE DE COURS' : 'COURS À L’UNITÉ') : 'COACHING EN LIGNE';

const price = (o: Offer) =>
  o.price_chf != null ? `CHF ${Number(o.price_chf).toLocaleString(dl(), { minimumFractionDigits: Number(o.price_chf) % 1 ? 2 : 0 })}` : null;

/** Offres et liens de paiement (online coaching), intégrées dans l'onglet Réserver / Agenda. */
export function OffersSection() {
  const { profile, session } = useAuth();
  const coach = profile?.role === 'coach';
  const [list, setList] = useState<Offer[] | null>(null);
  const [editing, setEditing] = useState<Offer | 'new' | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('offers').select('*').order('position').order('title');
    setList((data as Offer[]) ?? []);
  }, []);
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function paid(o: Offer) {
    if (!session) return;
    // Toutes les offres, y compris l'online coaching qui n'a pas de séances. Avant, le
    // `if (o.credits)` qui entourait cet appel faisait que souscrire un online coaching
    // ne laissait AUCUNE trace en base : un message dans la messagerie, et rien d'autre.
    // Ni date de souscription, ni date de fin, donc rien à afficher sur la fiche client.
    const { error: pe } = await supabase.rpc('request_pass', { p_offer: o.id });
    if (pe && !pe.message.includes('already_pending')) return setMsg({ kind: 'error', text: t("La demande n'a pas pu être envoyée. Réessaie.") });
    const { error } = await supabase.from('messages').insert({
      client_id: session.user.id,
      sender_id: session.user.id,
      kind: 'text',
      body: `💳 ${t("J'ai effectué le paiement")} : ${o.title}${price(o) ? ` (${price(o)})` : ''}.`,
    });
    setMsg(error ? { kind: 'error', text: t("Le message n'a pas pu être envoyé. Réessaie.") } : { kind: 'ok', text: t('Merci ! Ton coach est prévenu et confirme ton accès.') });
  }

  if (list === null) return <Card><Skeleton lines={4} /></Card>;
  if (editing) return <OfferEditor offer={editing === 'new' ? null : editing} onDone={() => { setEditing(null); load(); }} />;
  if (!coach && list.length === 0) return null;

  return (
    // C'est une section de page, pas une carte : son titre prend le style de section
    // (« Agenda du mois », « Ses bilans »), pas le petit libellé en capitales qui sert
    // à nommer un bloc À L'INTÉRIEUR d'une carte.
    <Section title={coach ? 'Paiement · offres en ligne' : 'Online coaching · paiement'}>
      <Body muted>
        {coach
          ? 'Tes offres et leurs liens de paiement. Les clients voient les offres actives et paient sur la page sécurisée du prestataire.'
          : 'Choisis ta formule : le paiement se fait sur une page sécurisée. Ensuite, appuie sur « J’ai payé » pour prévenir ton coach.'}
      </Body>
      {coach ? <Button title="+ Nouvelle offre" variant="ghost" small onPress={() => setEditing('new')} /> : null}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {list.length === 0 ? (
        <Card>
          <Body muted>Aucune offre disponible pour le moment.</Body>
        </Card>
      ) : null}

      {list.map((o) => (
        <View key={o.id} style={[relief.card, { overflow: 'hidden' }, !o.active ? { opacity: 0.6 } : null]}>
          {/* Le bandeau de pack. Les offres se ressemblaient toutes : meme carte grise,
              meme titre blanc, meme prix orange. Rien ne disait qu'un abonnement de trois
              mois et un cours a l'unite ne sont pas la meme chose, et surtout rien ne
              donnait envie. Chaque famille a maintenant SA couleur, tiree de la palette
              d'activites deja actee, et le prix devient le chiffre heros du bandeau. */}
          <PackBand color={couleurPack(o)} style={{ padding: space.lg, gap: space.xs }}>
            {/* FONCE, et non blanc : sur le bandeau devenu clair, le blanc tombait a 1,85:1.
                Voir la note de `PackBand`. */}
            <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.text, ...typo.label }}>{t(famillePack(o))}</Text>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', rowGap: space.xs }}>
              <View style={{ flexGrow: 1, flexBasis: 150, gap: 2 }}>
                <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 22, lineHeight: 27 }}>{o.title}</Text>
                {o.period ? <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 16 }}>{o.period}</Text> : null}
              </View>
              {/* Le prix dans l'encre du theme et non dans la couleur du pack : sur un
                  bandeau deja colore, un chiffre de la meme famille se noie. 15,4:1 au
                  pire des quatre bandeaux. */}
              {price(o) ? <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 30, lineHeight: 34 }}>{price(o)}</Text> : null}
            </Row>
          </PackBand>
          <View style={{ padding: space.lg, gap: space.md }}>
          {o.description ? <RichText text={o.description} /> : null}
          {o.url ? (
            <>
              <Button title="Payer maintenant" onPress={() => Linking.openURL(o.url!)} />
              {!coach ? <Button title="J’ai payé" variant="ghost" small onPress={() => paid(o)} /> : null}
            </>
          ) : (
            <Body muted>{coach ? t('Ajoute le lien de paiement pour activer le bouton « Payer ».') : t('Le paiement en ligne sera bientôt disponible. Contacte ton coach.')}</Body>
          )}
          {coach ? (
            <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: o.active ? colors.success : colors.muted, fontSize: 16 }}>{o.active ? t('● Visible par les clients') : t('● Masquée')}</Text>
          ) : null}
          {coach ? <Button title="Modifier" variant="ghost" small onPress={() => setEditing(o)} /> : null}
          </View>
        </View>
      ))}
    </Section>
  );
}

function OfferEditor({ offer, onDone }: { offer: Offer | null; onDone: () => void }) {
  const [title, setTitle] = useState(offer?.title ?? 'Online coaching · 1 mois');
  const [period, setPeriod] = useState(offer?.period ?? '1 mois');
  const [priceStr, setPriceStr] = useState(offer?.price_chf != null ? String(offer.price_chf) : '');
  const [url, setUrl] = useState(offer?.url ?? '');
  const [description, setDescription] = useState(offer?.description ?? '');
  const [active, setActive] = useState(offer?.active ?? true);
  const [credits, setCredits] = useState(offer?.credits != null ? String(offer.credits) : '');
  const [creditKind, setCreditKind] = useState<'group' | 'pt'>(offer?.credit_kind ?? 'group');
  const [validity, setValidity] = useState(offer?.validity_days != null ? String(offer.validity_days) : '');
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function save() {
    const u = url.trim();
    if (!title.trim()) return setMsg(t('Le titre est obligatoire.'));
    if (u && !/^https:\/\/\S+$/i.test(u)) return setMsg(t('Le lien doit commencer par https://'));
    setBusy(true);
    const p = Number(priceStr.replace(',', '.'));
    const row = {
      title: title.trim(),
      period: period.trim() || null,
      price_chf: priceStr.trim() && Number.isFinite(p) ? p : null,
      url: u || null,
      description: description.trim() || null,
      active,
      credits: Number(credits) > 0 ? Math.round(Number(credits)) : null,
      credit_kind: Number(credits) > 0 ? creditKind : null,
      validity_days: Number(validity) > 0 ? Math.round(Number(validity)) : null,
      updated_at: new Date().toISOString(),
    };
    const { error } = offer ? await supabase.from('offers').update(row).eq('id', offer.id) : await supabase.from('offers').insert(row);
    setBusy(false);
    if (error) return setMsg(t("L'enregistrement n'a pas fonctionné. Réessaie."));
    onDone();
  }

  async function remove() {
    if (!offer) return;
    await supabase.from('offers').delete().eq('id', offer.id);
    onDone();
  }

  return (
    <View style={{ gap: 16 }}>
      <BackLink label="Retour" onPress={onDone} />
      <Title>{offer ? 'Modifier l’offre' : 'Nouvelle offre'}</Title>
      <Card>
        <Row>
          <Field label="Titre" value={title} onChangeText={setTitle} />
        </Row>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Prix (CHF)" value={priceStr} onChangeText={setPriceStr} keyboardType="decimal-pad" placeholder="ex. 190" />
          <Field label="Durée" value={period} onChangeText={setPeriod} placeholder="1 mois" />
        </Row>
        <Row>
          <Field label="Lien de paiement" value={url} onChangeText={setUrl} placeholder="https://…" autoCapitalize="none" autoCorrect={false} />
        </Row>
        <Body muted>Colle ici le lien de paiement de ton prestataire (Stripe, SumUp, TWINT, PayPal…). Le client est redirigé vers cette page sécurisée.</Body>
        <Field label="Ce qui est inclus" value={description} onChangeText={setDescription} multiline style={{ height: 180 }} />
        <Body muted>Une ligne par élément, en commençant par « - ».</Body>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Validité (jours)" value={validity} onChangeText={setValidity} keyboardType="number-pad" placeholder="30" />
        </Row>
        {/* La validité vit ICI et plus dans le bloc « carte de séances » : un online
            coaching n'a pas de séances mais a une date de fin, et tant que ce champ
            était enfermé plus bas, elle était impossible à saisir. */}
        <Body muted>Durée de validité à partir de l’activation. Pour un abonnement comme l’online coaching, c’est elle qui donne la date de fin.</Body>
        <Label>Carte de séances (facultatif)</Label>
        <Body muted>Pour une carte, indique le nombre de séances : elles sont créditées au client quand tu actives sa carte, puis débitées à chaque réservation.</Body>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Séances incluses" value={credits} onChangeText={setCredits} keyboardType="number-pad" />
        </Row>
        <Row style={{ gap: 6 }}>
          <Chip label="Cours collectifs" active={creditKind === 'group'} onPress={() => setCreditKind('group')} />
          <Chip label="Personal training" active={creditKind === 'pt'} onPress={() => setCreditKind('pt')} />
        </Row>
        <Label>Visibilité</Label>
        <Row style={{ gap: 6 }}>
          <Chip label="Visible par les clients" active={active} onPress={() => setActive(true)} />
          <Chip label="Masquée" active={!active} onPress={() => setActive(false)} />
        </Row>
      </Card>
      <Notice text={msg} kind="error" />
      <Button title="Enregistrer" onPress={save} loading={busy} />
      {offer ? (
        confirmDel ? (
          <Row>
            <Body style={{ flex: 1 }}>Supprimer définitivement cette offre ?</Body>
            <Button title="Supprimer" variant="ghost" small onPress={remove} />
          </Row>
        ) : (
          <Button title="Supprimer l’offre" variant="ghost" small onPress={() => setConfirmDel(true)} />
        )
      ) : null}
    </View>
  );
}
