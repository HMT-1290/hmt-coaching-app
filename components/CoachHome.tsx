import { activityOf, fmtSlot, type Slot } from '../lib/agenda';
import { MODES } from '../lib/modes';
import { VideoClassCard } from './VideoClassCard';
import { LangSwitch } from './LangSwitch';
import { useFocusEffect, useRouter } from 'expo-router';
import { useUnread } from '../lib/unread';
import { useCallback, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Text, t } from '../lib/i18n';
import PhoneSetup from './PhoneSetup';
import { Icon } from './Icon';
import { AvatarPicker } from './AvatarPicker';
import { useAuth } from '../lib/auth';
import { currentWeek, type ClientRow } from '../lib/data';
import { signerAvatars } from '../lib/avatars';
import { supabase } from '../lib/supabase';
import { colors, fonts, space, touch, typo } from '../lib/theme';
import { Avatar, Badge, Body, Button, Card, Chip, Divider, EmptyState, Field, Label, Notice, RoundButton, Row, Screen, SearchBox, Section, SectionHead, Skeleton, StatRow, StatusDot, Title } from './ui';

/**
 * Ce que la liste dit d'un client, rendu par la RPC `clients_overview` en un seul appel.
 * Lu client par client, c'etait 48 allers-retours pour douze clients.
 */
/** Les quatre chiffres de l'encart du haut, plus l'heure de la prochaine seance. */
type Compteurs = { seances: number; prochaine: string | null; aValider: number; messages: number };

type Apercu = {
  client_id: string;
  program_title: string | null;
  program_start: string | null;
  program_weeks: number | null;
  last_activity: string | null;
};

/**
 * « Vu aujourd'hui », « hier », « il y a 3 jours », ou rien du tout. Le point vert ne
 * s'allume que pour aujourd'hui et hier : au-dela, l'oeil doit pouvoir reperer d'un coup
 * les clients qui ont decroche, et un point vert a trois jours d'inactivite mentirait.
 */
function joursDepuis(iso: string | null): number | null {
  if (!iso) return null;
  const jour = new Date(iso + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - jour.getTime()) / 86400000);
}

/**
 * A relancer : trois jours sans rien, ou jamais venu. Le seuil est a TROIS et non a deux
 * parce qu'un client qui s'entraine trois fois par semaine a des trous de deux jours par
 * construction — a deux jours, la liste des « decroches » aurait contenu tout le monde
 * tous les lundis, et n'aurait plus rien signale.
 */
const estDecroche = (iso: string | null) => {
  const j = joursDepuis(iso);
  return j === null || j >= 3;
};

/**
 * Une ligne de l'encart du haut : un chiffre, ce qu'il compte, ou ca mene.
 *
 * Le chiffre est orange au sens litteral de la regle du theme — « il porte le chiffre
 * qui compte » — parce que c'est la seule chose de cette ligne qui se lit a un metre.
 *
 * Une ligne a ZERO ne s'affiche pas, et c'est le coeur de l'encart : un tableau de bord
 * qui aligne cinq zeros n'apprend rien et repousse vers le bas les lignes qui, elles,
 * demandent quelque chose. L'encart entier disparait quand il n'y a rien a faire.
 */
function LigneDirecte({ n, label, detail, onPress }: { n: number; label: string; detail?: string | null; onPress: () => void }) {
  if (n === 0) return null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: touch.min,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.lg,
        paddingVertical: space.sm,
        paddingHorizontal: space.sm,
        marginHorizontal: -space.sm,
        borderRadius: 10,
        backgroundColor: pressed ? colors.hover : 'transparent',
      })}
    >
      {/* Le chiffre, le libelle ET le detail se partageaient UNE rangee. A 375 px il
          restait une colonne d'environ 150 px au libelle, et « seances encore a venir
          aujourd'hui » s'y repliait sur quatre lignes pendant que « prochaine 16:00 »
          tenait au large a cote. Meme faute que sur la carte de creneau de l'agenda,
          meme correction : le detail descend SOUS le libelle, qui reprend la largeur. */}
      <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.accent, ...typo.h2, minWidth: 36, textAlign: 'right' }}>{String(n)}</Text>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fonts.body, color: colors.text, ...typo.caption }}>{t(label)}</Text>
        {detail ? <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.muted, ...typo.caption }}>{detail}</Text> : null}
      </View>
      <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
    </Pressable>
  );
}

function vuQuand(iso: string | null): { texte: string; recent: boolean } {
  if (!iso) return { texte: t('Jamais venu sur l’app'), recent: false };
  const j = joursDepuis(iso)!;
  if (j <= 0) return { texte: t('Vu aujourd’hui'), recent: true };
  if (j === 1) return { texte: t('Vu hier'), recent: true };
  // La phrase ENTIERE passe par t(), via EN_PATTERNS : traduite en morceaux,
  // « Vu il y a 3 jours » devenait « Seen 3 days », sans le « ago ».
  return { texte: t(`Vu il y a ${j} jours`), recent: false };
}

export default function CoachHome() {
  const { profile, signOut, session } = useAuth();
  const router = useRouter();
  const nonLus = useUnread(session?.user.id);
  const [clients, setClients] = useState<ClientRow[] | null>(null);
  const [photos, setPhotos] = useState<Map<string, string>>(new Map());
  const [apercu, setApercu] = useState<Map<string, Apercu>>(new Map());
  const [compteurs, setCompteurs] = useState<Compteurs | null>(null);
  const [prochaine, setProchaine] = useState<(Slot & { taken: number }) | null>(null);
  /** La liste complete est REPLIEE par defaut : voir le commentaire a l'endroit du bouton. */
  const [toutLeMonde, setToutLeMonde] = useState(false);
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<'anamnese' | 'decroches' | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [lang, setLang] = useState<'fr' | 'en'>('fr');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase
      .from('profiles')
      .select('id, full_name, email, active, created_at, coaching_modes, approved, avatar_path')
      .eq('role', 'client')
      .order('full_name');
    const { data: an } = await supabase.from('anamneses').select('client_id, status');
    const st = new Map((an ?? []).map((a) => [a.client_id as string, a.status as string]));
    const rows = ((data as ClientRow[]) ?? []).map((c) => ({ ...c, anamnese: st.get(c.id) ?? null }));
    setClients(rows);
    // Une seule requete de signature pour toute la liste, pas une par client.
    setPhotos(await signerAvatars(rows.map((c) => c.avatar_path)));
    const { data: ap } = await supabase.rpc('clients_overview');
    const carte = new Map(((ap as Apercu[]) ?? []).map((a) => [a.client_id, a]));
    setApercu(carte);
    // Les quatre chiffres de l'encart. Quatre requetes en PARALLELE, dont trois ne
    // ramenent qu'un compte (`head: true`) : rien ne traverse le reseau a part le total.
    const me = session?.user.id;
    const d0 = new Date();
    d0.setHours(0, 0, 0, 0);
    const d1 = new Date(d0);
    d1.setDate(d1.getDate() + 1);
    const [sl, pp, bk, ms] = await Promise.all([
      supabase.from('slots').select('*').gte('starts_at', d0.toISOString()).lt('starts_at', d1.toISOString()).order('starts_at'),
      supabase.from('passes').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      // Non lu POUR LE COACH : jamais marque lu, et pas ecrit par lui. Meme regle que
      // l'onglet Messages, qui compte de la meme facon.
      me
        ? supabase.from('messages').select('id', { count: 'exact', head: true }).is('read_at', null).neq('sender_id', me)
        : Promise.resolve({ count: 0 }),
    ]);
    // On ne compte que les seances A VENIR, pas toutes celles du jour. Compter tout le
    // jour faisait dire a l'accueil « 6 seances aujourd'hui » pendant que l'agenda
    // affichait « Aucun creneau ce jour-la » : l'agenda, lui, ne charge que le futur.
    // Deux chiffres justes chacun dans son coin, et un coach qui ne sait plus lequel
    // croire. Vu a l'ecran le 11.12.
    const futures = ((sl.data as Slot[]) ?? []).filter((x) => new Date(x.starts_at) >= new Date());
    // L'heure seule ne disait pas grand-chose : « prochaine 16:00 » laissait ouvertes les
    // deux questions qui suivent toujours, QUOI et AVEC QUI. On charge donc le creneau
    // entier, et le nombre d'inscrits en une requete pour tous les creneaux du jour
    // plutot qu'une par creneau.
    const { data: bj } = futures.length
      ? await supabase.from('bookings').select('slot_id').in('status', ['pending', 'confirmed']).in('slot_id', futures.map((f) => f.id))
      : { data: [] };
    const pris = new Map<string, number>();
    for (const b of ((bj as { slot_id: string }[]) ?? [])) pris.set(b.slot_id, (pris.get(b.slot_id) ?? 0) + 1);
    setProchaine(futures[0] ? { ...futures[0], taken: pris.get(futures[0].id) ?? 0 } : null);
    setCompteurs({
      seances: futures.length,
      prochaine: futures[0]
        ? new Date(futures[0].starts_at).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })
        : null,
      aValider: (pp.count ?? 0) + (bk.count ?? 0),
      messages: (ms as { count: number | null }).count ?? 0,
    });
  }, [session?.user.id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function invite() {
    setBusy(true);
    setMsg(null);
    const { data, error } = await supabase.functions.invoke('invite-client', {
      body: { email, full_name: name, lang },
    });
    setBusy(false);
    if (error) {
      let code = '';
      try {
        code = (await (error as { context?: Response }).context?.json())?.error ?? '';
      } catch {}
      setMsg({
        kind: 'error',
        text:
          code === 'already_exists'
            ? 'Ce client a déjà un compte.'
            : code === 'invalid_email'
              ? 'Adresse email invalide.'
              : "L'invitation n'a pas pu être envoyée. Réessaie.",
      });
      return;
    }
    setMsg({ kind: 'ok', text: `Invitation envoyée à ${email}.` });
    setName('');
    setEmail('');
    setShowInvite(false);
    await load();
    if (data?.id) router.push(`/client/${data.id}`);
  }

  const aValiderAnamnese = (clients ?? []).filter((c) => c.anamnese === 'submitted' && c.approved === false);
  /**
   * Tant que la RPC `clients_overview` n'est pas en base, elle ne rend rien, et SANS cette
   * garde l'ecran affichait « 13 clients a relancer » sur 13 clients, tous marques « jamais
   * venu sur l'app » : une absence de donnees se lisait comme une catastrophe. Vu en vrai
   * a l'ecran le 11.12, pas dans le code. Tant qu'elle est vide, la liste retombe sur
   * l'email, comme avant.
   */
  const apercuPret = apercu.size > 0;
  const aRelancer = apercuPret ? (clients ?? []).filter((c) => estDecroche(apercu.get(c.id)?.last_activity ?? null)) : [];
  const q = recherche.trim().toLowerCase();
  /**
   * La liste est REPLIEE par defaut sur les seuls clients qui attendent quelque chose :
   * une anamnese a valider, ou un decrochage a relancer. Treize fiches identiques
   * poussaient tout le reste de l'ecran hors de vue, et douze d'entre elles ne
   * demandaient rien.
   *
   * Le repli ne s'applique QUE au repos. Des que le coach cherche un nom ou clique un
   * filtre, il veut explicitement voir des gens : replier sa recherche sur « ceux qui
   * attendent » lui rendrait une liste vide en reponse a un nom qu'il vient de taper.
   */
  const attendent = [...new Set([...aValiderAnamnese, ...aRelancer])];
  const auRepos = !filtre && !recherche.trim();
  /**
   * Le repli ne depend PAS de la presence de gens en attente, et c'est une correction.
   * Conditionne a `attendent.length > 0`, il ne se declenchait jamais chez Eric : aucune
   * anamnese en attente, et `clients_overview` pas encore creee en base, donc personne
   * dans « a relancer ». La liste restait entiere et le bouton n'apparaissait pas. Vu a
   * l'ecran le 15.12 avec sa vraie session. Il demandait une liste reduite, pas une
   * liste reduite seulement les jours charges.
   */
  const replie = auRepos && !toutLeMonde;
  const visibles = (clients ?? []).filter((c) => {
    if (replie && !attendent.includes(c)) return false;
    if (filtre === 'anamnese' && !aValiderAnamnese.includes(c)) return false;
    if (filtre === 'decroches' && !aRelancer.includes(c)) return false;
    // La recherche continue de regarder l'EMAIL, qui ne s'affiche plus dans la liste :
    // c'est la seule chose qu'on tape quand on ne se rappelle plus d'un nom de famille.
    if (!q) return true;
    return (c.full_name ?? '').toLowerCase().includes(q) || (c.email ?? '').toLowerCase().includes(q);
  });
  const rien = compteurs !== null && !compteurs.seances && !compteurs.aValider && !compteurs.messages && !aValiderAnamnese.length && !aRelancer.length;

  return (
    <Screen wide>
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
        <Row style={{ gap: space.md, alignItems: 'center' }}>
          <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, letterSpacing: 1.5, fontSize: 16 }}>ESPACE COACH</Text>
          <RoundButton icon="messages" label="Messages" badge={nonLus} onPress={() => router.push('/messages')} />
        </Row>
      </Row>
      <Title accent={clients ? `${clients.length} client${clients.length > 1 ? 's' : ''}.` : undefined}>
        {`Bonjour ${(profile?.full_name ?? 'coach').split(' ')[0]}.`}
      </Title>

      {/* L'ordre de cet écran a changé : la liste des clients passe avant l'installation
          sur le téléphone et les rappels. Le coach ouvre cette app tous les jours pour ses
          clients ; l'installation, il la fait une fois. Elle occupait tout le premier écran
          et repoussait le travail sous la ligne de flottaison. */}

      {showInvite ? (
        <Card>
          <Label>Inviter un client</Label>
          <Row style={{ alignItems: 'flex-end' }}>
            <Field label="Prénom et nom" value={name} onChangeText={setName} placeholder="Sophie Dupont" autoComplete="name" />
            <Field
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="sophie@exemple.ch"
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </Row>
          <Label>Langue de l'app</Label>
          <Row>
            <Chip label="Français" active={lang === 'fr'} onPress={() => setLang('fr')} />
            <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
          </Row>
          <Body muted>Le client reçoit un email « Ton accès à l'app HMT Coaching », puis se connecte avec un code.</Body>
          <Row>
            <View style={{ flexGrow: 1 }}>
              <Button title="Envoyer l'invitation" onPress={invite} loading={busy} disabled={!email.includes('@') || !name.trim()} />
            </View>
            <Button title="Annuler" variant="ghost" onPress={() => setShowInvite(false)} />
          </Row>
        </Card>
      ) : null}
      <Notice text={msg?.text ?? null} kind={msg?.kind} />

      {/* Le tableau de bord des maquettes du 15.12 : trois chiffres dans UNE carte,
          separes par des filets. Il repond a la question « ou j'en suis » avant la
          question « qu'est-ce qui m'attend » juste en dessous, et il reste visible
          meme quand il n'y a rien a faire — contrairement a l'encart suivant, qui
          disparait quand il est vide. */}
      {clients === null ? null : (
        <StatRow
          items={[
            { valeur: clients.length, libelle: 'clients', teinte: colors.muted, icone: <Icon name="groupe" size={19} color={colors.muted} /> },
            { valeur: clients.filter((c) => c.approved).length, libelle: 'validés', teinte: colors.success, icone: <Icon name="valide" size={19} color={colors.success} /> },
            { valeur: aValiderAnamnese.length, libelle: 'à valider', teinte: colors.warning, icone: <Icon name="attente" size={19} color={colors.warning} /> },
          ]}
        />
      )}

      {/* La prochaine seance en entier, et pas seulement son heure. « prochaine 16:00 »
          laissait ouvertes les deux questions qui suivent toujours : quoi, et avec qui.
          Elle prend la couleur de SON activite plutot que l'orange : l'orange de cet
          ecran porte deja les chiffres de l'encart juste au-dessus, et deux surfaces
          oranges l'une sur l'autre ne se hierarchisent plus. */}
      {prochaine ? (
        <Card style={{ borderColor: `${activityOf(prochaine.activity).color}66` }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Row style={{ gap: space.sm }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: activityOf(prochaine.activity).color }} />
                <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label }}>TA PROCHAINE SÉANCE</Text>
              </Row>
              {/* L'heure et l'activite etaient sur UNE ligne : a 375 px « Personal
                  training » cassait en deux et le mot « training » se retrouvait seul
                  sous l'heure. Elles sont maintenant sur deux lignes assumees. */}
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 26, lineHeight: 32 }}>
                {new Date(prochaine.starts_at).toLocaleTimeString('fr-CH', { hour: '2-digit', minute: '2-digit' })}
              </Text>
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: activityOf(prochaine.activity).textColor, fontSize: 20, lineHeight: 26 }}>
                {t(activityOf(prochaine.activity).label)}
              </Text>
              {/* La ligne grise ne repete plus l'heure, qui est en 26 px juste au-dessus :
                  elle garde ce que la hierarchie ne porte pas, la duree et le lieu. */}
              <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>
                {prochaine.duration_min} min · {t(prochaine.location)}
              </Text>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 2 }}>
              <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: prochaine.taken ? colors.text : colors.muted, fontSize: 22 }}>
                {prochaine.taken}/{prochaine.capacity}
              </Text>
              <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label }}>INSCRITS</Text>
            </View>
          </Row>
        </Card>
      ) : null}

      {/* Les cinq acces directs demandes par Eric le 11.12. Ils remplacent une tournee :
          avant, savoir ce qui l'attendait voulait dire ouvrir l'agenda, la messagerie,
          puis descendre la liste des clients fiche par fiche.
          Deux lignes NAVIGUENT, trois FILTRENT la liste qui est juste en dessous. Un
          filtre coute un rendu et garde le contexte ; une navigation vers un ecran qui
          aurait reaffiche la meme liste aurait coute un aller-retour pour rien. */}
      {compteurs === null ? (
        <Card>
          <Skeleton lines={3} />
        </Card>
      ) : rien ? null : (
        <Card>
          <Label>Ce qui t'attend</Label>
          <LigneDirecte
            n={compteurs.seances}
            label="séances encore à venir aujourd’hui"
            // Le detail « prochaine 19:30 » a saute : la carte juste au-dessus donne
            // la meme heure en gros, avec l'activite et le lieu en plus.
            detail={null}
            onPress={() => router.push('/(tabs)/reserver')}
          />
          <LigneDirecte
            n={aValiderAnamnese.length}
            label="anamnèses à valider"
            onPress={() => {
              setRecherche('');
              setFiltre('anamnese');
            }}
          />
          <LigneDirecte n={compteurs.aValider} label="cartes et demandes de réservation à valider" onPress={() => router.push('/(tabs)/reserver')} />
          <LigneDirecte n={compteurs.messages} label="messages sans réponse" onPress={() => router.push('/(tabs)/messages')} />
          <LigneDirecte
            n={aRelancer.length}
            label="clients à relancer"
            detail={t('3 jours ou plus')}
            onPress={() => {
              setRecherche('');
              setFiltre('decroches');
            }}
          />
        </Card>
      )}

      {/* Le suivi passe AVANT la liste des clients, demandé par Eric le 21.12. La liste
          est ce qu'on ouvre pour agir sur une personne précise ; le tableau de bord est
          ce qu'on regarde pour savoir s'il faut agir. Rangé après une liste de vingt
          fiches, il ne se regardait jamais. */}
      <Section title="Suivi">
        <Button title="Tableau de bord · fréquentation" icon="progres" variant="secondary" onPress={() => router.push('/statistiques')} />
      </Section>

      <Section>
      <SectionHead
        title="Mes clients"
        count={clients ? `${clients.length} ${clients.length > 1 ? t('clients') : t('client')}` : undefined}
      />
      {/* L'invitation etait un lien discret au bout du titre de section. Les maquettes
          du 15.12 en font un BOUTON PLEIN pleine largeur, et elles ont raison : faire
          entrer un client est l'action qui fait vivre l'app, elle ne se range pas au
          bout d'une ligne a cote d'un compteur. */}
      {showInvite ? null : <Button title="Inviter un client" icon="plus" onPress={() => setShowInvite(true)} />}
      {/* La recherche n'apparait qu'a partir de cinq clients : en dessous, l'oeil va plus
          vite que la main et le champ ne ferait qu'occuper une ligne. */}
      {clients && clients.length >= 5 ? <SearchBox value={recherche} onChangeText={setRecherche} placeholder="Rechercher un client" /> : null}
      {/* Le bouton dit COMBIEN il deplie, pas « voir plus » : « Voir mes 13 clients »
          repond a la question avant qu'on ait a appuyer pour la poser. */}
      {auRepos && clients && clients.length > 0 ? (
        <Button
          title={toutLeMonde ? 'Replier la liste' : `Voir mes ${clients.length} clients`}
          variant="ghost"
          small
          onPress={() => setToutLeMonde(!toutLeMonde)}
        />
      ) : null}
      {filtre ? (
        <Row style={{ gap: space.md }}>
          <Chip label={filtre === 'anamnese' ? 'Anamnèses à valider' : 'À relancer'} active onPress={() => setFiltre(null)} />
          <Body muted>Appuie dessus pour revoir tout le monde.</Body>
        </Row>
      ) : null}
      <Card style={{ gap: 0 }}>
        {clients === null ? (
          <Skeleton lines={5} />
        ) : clients.length === 0 ? (
          <EmptyState
            title="Aucun client pour l'instant"
            text="Invite ton premier client : il reçoit un email avec son accès, et son espace s'ouvre ici."
          />
        ) : visibles.length === 0 && replie ? (
          // La liste REPLIEE et vide n'est pas une recherche infructueuse : elle veut
          // dire que personne n'attend rien. Le message « enleve le filtre ou change ta
          // recherche » s'affichait la, alors qu'il n'y avait ni filtre ni recherche —
          // il donnait a un ecran parfaitement normal l'air d'etre casse. Vu a l'ecran
          // le 15.12.
          <Card>
            <Body muted>Rien ne demande ton attention. Le bouton au-dessus ouvre la liste complète.</Body>
          </Card>
        ) : visibles.length === 0 ? (
          <EmptyState title="Personne ici" text="Aucun client ne correspond. Enlève le filtre ou change ta recherche." />
        ) : (
          visibles.map((c, idx) => {
            const a = apercu.get(c.id);
            const vu = vuQuand(a?.last_activity ?? null);
            const semaine = a?.program_start && a?.program_weeks ? currentWeek({ start_date: a.program_start, weeks: a.program_weeks }) : null;
            return (
            <Pressable
              key={c.id}
              accessibilityRole="link"
              onPress={() => router.push(`/client/${c.id}`)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.lg,
                paddingVertical: space.lg,
                paddingHorizontal: space.sm,
                marginHorizontal: -space.sm,
                borderRadius: 10,
                // Pas de filet au-dessus de la PREMIÈRE ligne : il doublait le bord haut
                // de la carte, deux traits à un pixel d'écart.
                borderTopWidth: idx === 0 ? 0 : 1,
                borderTopColor: colors.lineSoft,
                backgroundColor: pressed ? colors.hover : 'transparent',
              })}
            >
              <Avatar name={c.full_name ?? c.email} url={c.avatar_path ? photos.get(c.avatar_path) : null} index={idx} />
              <View style={{ flex: 1, gap: space.xs }}>
                {/* Le nom porte la ligne, le programme la complète. L'EMAIL a quitté cette
                    liste le 11.12 : sur douze personnes qu'Eric connaît toutes, il ne lui
                    apprenait rien et occupait la seule ligne qui pouvait dire où en est le
                    client. Il reste sur la fiche du client, où il sert vraiment. */}
                <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.h3 }}>{c.full_name ?? c.email}</Text>
                {!apercuPret ? (
                  // Cette ligne de repli ne devrait pas exister : elle n'est la que tant
                  // que la vue clients_overview n'est pas creee en base. Une adresse
                  // longue se coupait en plein milieu d'un mot et mangeait deux lignes,
                  // d'ou la troncature a une seule ligne.
                  <Text numberOfLines={1} style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>{c.email}</Text>
                ) : (
                  <>
                    {/* « Pas de programme actif » etait en ORANGE, au motif qu'il attend un
                        geste du coach. Vu a l'ecran sur treize lignes, c'etait treize
                        lignes oranges : exactement ce contre quoi le theme previent, « un
                        ecran ou tout est orange n'a plus rien en avant ». L'accent est
                        remonte dans les chiffres de l'encart du haut, ou il est seul. */}
                    <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>
                      {a?.program_title
                        ? `${t(a.program_title)}${semaine && a.program_weeks ? ` · ${t('semaine')} ${semaine}/${a.program_weeks}` : ''}`
                        : t('Pas de programme actif')}
                    </Text>
                    <Row style={{ gap: space.sm }}>
                      <StatusDot on={vu.recent} />
                      <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>{vu.texte}</Text>
                    </Row>
                  </>
                )}
                {c.approved === false || c.coaching_modes?.length ? (
                  <Row style={{ gap: space.sm, marginTop: space.xs }}>
                    {/* Deux états, deux poids. « À valider » attend un geste DU COACH :
                        il prend l'accent. « En attente de son anamnèse » attend le client,
                        rien à faire ici, donc gris. Les deux étaient bleus, donc égaux. */}
                    {c.approved === false ? (
                      c.anamnese === 'submitted' ? (
                        <Badge label="Anamnèse à valider" kind="accent" />
                      ) : (
                        <Badge label="Anamnèse en attente" />
                      )
                    ) : null}
                    {/* Le lieu et le mode ne sont pas un etat : personne n'a rien a y
                        faire. Ils prennent donc le bleu d'INFORMATION des maquettes du
                        15.12, qui les separe des deux badges au-dessus sans leur donner
                        le poids d'une action en attente. */}
                    {MODES.filter((m) => (c.coaching_modes ?? []).includes(m.key)).map((m) => (
                      <Badge key={m.key} label={m.short} kind="info" />
                    ))}
                  </Row>
                ) : null}
              </View>
              <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>
            </Pressable>
            );
          })
        )}
      </Card>
      </Section>

      {clients && clients.length > 0 && session?.user.id ? <VideoClassCard clients={clients} me={session.user.id} /> : null}

      {/* Réglages du téléphone en fin d'écran : on les traverse une fois, pas chaque jour. */}
      <Section title="Ton compte">
        {session?.user.id ? (
          <AvatarPicker profilId={session.user.id} nom={profile?.full_name ?? session.user.email} onChange={load} />
        ) : null}
        <PhoneSetup />
        <Divider />
        <Button title="Se déconnecter" variant="ghost" onPress={signOut} />
      </Section>
    </Screen>
  );
}
