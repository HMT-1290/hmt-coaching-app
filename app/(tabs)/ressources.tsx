import { withUnlock } from '../../components/Locked';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ResourceEditor } from '../../components/ResourceEditor';
import { Badge, Body, Button, Card, Chip, Label, Row, Screen, SearchBox, SectionHead, Skeleton, Title, couleurIndex } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { HexBadge } from '../../components/Relief';
import { Text, t, useLang } from '../../lib/i18n';
import { isPaid, RESOURCE_COLS, type Resource } from '../../lib/resources';
import { supabase } from '../../lib/supabase';
import { colors, fonts, space, typo } from '../../lib/theme';

function RessourcesInner() {
  const { profile, session } = useAuth();
  const { lang } = useLang();
  const router = useRouter();
  const coach = profile?.role === 'coach';
  const [list, setList] = useState<Resource[] | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [recherche, setRecherche] = useState('');
  const [editing, setEditing] = useState<Resource | 'new' | null>(null);

  const [access, setAccess] = useState<Map<string, string>>(new Map());
  const [requests, setRequests] = useState<{ id: string; resource_id: string; client_id: string; profiles: { full_name: string | null; email: string | null } | null }[]>([]);

  const load = useCallback(async () => {
    const { data } = await supabase.from('resources').select(RESOURCE_COLS).order('category').order('position').order('title');
    setList((data as Resource[]) ?? []);
    if (coach) {
      const { data: rq } = await supabase.from('resource_access').select('id, resource_id, client_id, profiles(full_name, email)').eq('status', 'requested').order('created_at');
      setRequests((rq as unknown as typeof requests) ?? []);
    } else if (session) {
      const { data: a } = await supabase.from('resource_access').select('resource_id, status').eq('client_id', session.user.id);
      setAccess(new Map((a ?? []).map((x) => [x.resource_id as string, x.status as string])));
    }
  }, [coach, session]);

  async function decide(rq: (typeof requests)[number], status: 'granted' | 'declined') {
    if (!session) return;
    await supabase.from('resource_access').update({ status, decided_at: new Date().toISOString() }).eq('id', rq.id);
    const title = list?.find((x) => x.id === rq.resource_id)?.title ?? '';
    await supabase.from('messages').insert({
      client_id: rq.client_id,
      sender_id: session.user.id,
      kind: 'text',
      body: status === 'granted'
        ? `✅ ${t('Ta fiche est débloquée')} : « ${title} ». ${t('Tu la trouves dans l’onglet Fiches.')}`
        : `${t('Je n’ai pas encore reçu ton paiement pour')} « ${title} ». ${t('Écris-moi si besoin.')}`,
    });
    load();
  }
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (list === null) return <Screen><Card><Skeleton lines={6} /></Card></Screen>;

  if (editing) {
    return (
      <Screen>
        <ResourceEditor
          resource={editing === 'new' ? null : editing}
          categories={[...new Set(list.map((r) => r.category))]}
          onDone={() => {
            setEditing(null);
            load();
          }}
        />
      </Screen>
    );
  }

  const visible = list.filter((r) => coach || r.lang === 'all' || r.lang === lang);
  const cats = [...new Set(visible.map((r) => r.category))];
  const q = recherche.trim().toLowerCase();
  // La recherche regarde le titre ET le resume : on cherche « magnesium » ou « sommeil »,
  // rarement le titre exact d'une fiche qu'on n'a pas ouverte depuis six mois.
  const shown = visible
    .filter((r) => !cat || r.category === cat)
    .filter((r) => !q || `${r.title} ${r.summary ?? ''} ${r.category ?? ''}`.toLowerCase().includes(q));

  return (
    <Screen>
      <Title accent="Pour aller plus loin.">Fiches</Title>
      <Body muted>Des dossiers préparés par ton coach : nutrition, plantes, récupération, hygiène de vie.</Body>
      {coach && requests.length > 0 ? (
        <Card style={{ borderColor: colors.accent }}>
          <Label>{`${t('Paiements à vérifier')} (${requests.length})`}</Label>
          <Body muted>Vérifie le paiement dans SumUp, puis débloque la fiche : le client reçoit un message.</Body>
          {requests.map((rq) => (
            <View key={rq.id} style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, fontSize: 17 }}>{rq.profiles?.full_name ?? rq.profiles?.email ?? ''}</Text>
              <Body muted>{list.find((x) => x.id === rq.resource_id)?.title ?? ''}</Body>
              <Row>
                <Button title="Débloquer" small onPress={() => decide(rq, 'granted')} />
                <Button title="Refuser" variant="ghost" small onPress={() => decide(rq, 'declined')} />
              </Row>
            </View>
          ))}
        </Card>
      ) : null}

      {/* « + Nouvelle fiche » occupait un bouton orange pleine largeur en haut de l'ecran,
          pour un geste que le coach fait quelques fois par mois, et que le client ne fait
          jamais. Il est passe en action d'en-tete, ou il tient sur la ligne du titre. */}
      <SectionHead
        title="Toutes les fiches"
        count={`${shown.length} ${shown.length > 1 ? t('fiches') : t('fiche')}`}
        actionLabel={coach ? 'Nouvelle' : undefined}
        actionIcon={coach ? 'plus' : undefined}
        onAction={coach ? () => setEditing('new') : undefined}
      />
      {list.length >= 8 ? <SearchBox value={recherche} onChangeText={setRecherche} placeholder="Rechercher une fiche" /> : null}

      {cats.length > 1 ? (
        <Row style={{ gap: 6 }}>
          <Chip label="Tout" active={!cat} onPress={() => setCat(null)} />
          {cats.map((c) => (
            <Chip key={c} label={c} active={cat === c} teinte={couleurIndex(cats.indexOf(c))} onPress={() => setCat(c)} />
          ))}
        </Row>
      ) : null}

      {shown.length === 0 ? (
        <Card>
          <Body muted>Aucune fiche pour le moment.</Body>
        </Card>
      ) : null}

      {shown.map((r, i) => (
        <View key={r.id} style={{ gap: space.md }}>
          {/* La catégorie regroupe des cartes : c'est un titre de section, pas le petit
              libellé en capitales qui nomme un bloc à l'intérieur d'une carte. */}
          {!cat && (i === 0 || shown[i - 1].category !== r.category) ? (
            // Le point reprend la teinte de la pastille de la meme categorie, en haut
            // de l'ecran. Sans lui, colorer les pastilles n'aurait servi qu'a les
            // distinguer entre elles ; avec lui, la pastille dit aussi OU on atterrit.
            // Le titre reste blanc : six titres de couleur auraient fait une page
            // d'arc-en-ciel la ou on veut juste savoir ou commence chaque section.
            <Row style={{ gap: space.sm, paddingTop: i === 0 ? 0 : space.lg }}>
              <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: couleurIndex(cats.indexOf(r.category)) }} />
              <Text accessibilityRole="header" style={{ flex: 1, fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.h3 }}>
                {r.category}
              </Text>
            </Row>
          ) : null}
          <Pressable accessibilityRole="link" onPress={() => router.push(`/ressource/${r.id}`)} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
            <Card>
              <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, fontSize: 20 }}>{r.title}</Text>
                  {r.summary ? <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16, lineHeight: 20 }}>{r.summary}</Text> : null}
                  <Row style={{ gap: space.sm }}>
                    {/* Le PRIX a quitte cette rangee : il est devenu l'hexagone a droite
                        de la carte. Les deux autres etats d'une fiche payante restent des
                        badges, parce qu'ils disent ou en est le CLIENT, pas ce que coute
                        la fiche — et parce qu'un hexagone « Debloque » perdrait son sens :
                        l'hexagone, ici, veut dire « ca se paie ». */}
                    {isPaid(r) && !coach && access.get(r.id) === 'granted' ? <Badge label="Débloqué" kind="ok" /> : null}
                    {isPaid(r) && !coach && access.get(r.id) === 'requested' ? <Badge label="Paiement en vérification" kind="warn" /> : null}
                    {/* Meme regle que sur la liste des clients : ambre quand quelque
                        chose attend un geste DE TA part — une fiche en brouillon n'est
                        vue par personne tant que tu ne l'as pas publiee — et bleu quand
                        c'est une information dont il n'y a rien a faire. */}
                    {coach && !r.published ? <Badge label="Brouillon" kind="warn" /> : null}
                    {coach && r.lang !== 'all' ? <Badge label={r.lang.toUpperCase()} kind="info" /> : null}
                  </Row>
                </View>
                {isPaid(r) && (coach || !access.get(r.id)) ? (
                  <HexBadge label={r.price_chf != null ? `CHF ${r.price_chf}` : t('Payant')} />
                ) : (
                  <Text style={{ color: colors.muted, fontSize: 22 }}>›</Text>
                )}
              </Row>
              {coach ? <Button title="Modifier" variant="ghost" small onPress={() => setEditing(r)} /> : null}
            </Card>
          </Pressable>
        </View>
      ))}
    </Screen>
  );
}

export default withUnlock(RessourcesInner, 'Fiches');
