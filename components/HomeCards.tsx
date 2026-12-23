import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors, fonts, radius, relief, shadow, space, touch, typo } from '../lib/theme';
import { Icon } from './Icon';

/**
 * Les cartes de l'accueil client, dessinees sur le brief « suivi sante premium » du
 * 23.12 : carre d'icone teinte, titre, sous-titre, chevron ; anneau de calories et
 * barres de macros ; bouton d'ajout en aplat teinte.
 *
 * Elles ne sont PAS une maquette. Chacune lit les donnees reelles de l'app, et quand
 * il n'y en a pas elle le dit au lieu d'afficher un chiffre invente. Le brief citait
 * « 7 bilans a remplir » et « Pas aujourd'hui 0/10 000 » : le premier est devenu ce
 * qui attend vraiment le client, le second a ete retire faute de source — HMT n'a
 * aucun podometre, et un compteur de pas fige a zero est un mensonge d'interface.
 */

/** Le carre de couleur pose devant un titre. Seule l'icone porte le sens, jamais la teinte. */
export function IconSquare({ icon, tint, size = 44 }: { icon: string; tint: string; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.input,
        backgroundColor: tint,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name={icon} color={colors.text} size={Math.round(size * 0.5)} />
    </View>
  );
}

/**
 * La ligne-carte du brief : carre d'icone, titre, sous-titre, chevron, tout cliquable.
 * Elle sert aux bilans, au sommeil, a l'activite — partout ou une carte n'est qu'un
 * raccourci vers un ecran.
 */
export function TapCard({
  icon,
  tint,
  title,
  sub,
  onPress,
  right,
}: {
  icon: string;
  tint: string;
  title: string;
  sub?: string;
  onPress: () => void;
  right?: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${t(title)}${sub ? `, ${t(sub)}` : ''}`}
      onPress={onPress}
      style={({ pressed }) => [
        relief.card,
        shadow.card,
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.lg,
          padding: space.lg,
          minHeight: touch.min + 24,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <IconSquare icon={icon} tint={tint} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.cardTitle }}>{title}</Text>
        {sub ? <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>{sub}</Text> : null}
      </View>
      {right ?? <Text style={{ color: colors.muted, fontSize: 20 }}>›</Text>}
    </Pressable>
  );
}

/**
 * L'anneau de calories restantes.
 *
 * Il prend `accentBright`, le corail du brief : un anneau ne porte pas de texte, donc
 * les 3,72:1 de #F04450 ne sont pas un probleme ici — c'est un element graphique, et
 * le seuil est de 3:1 contre la carte blanche. Le chiffre au centre, lui, est en
 * `text` et non en corail : 16,1:1 au lieu de 5,36.
 */
export function CaloriesRing({ reste, part, taille = 118 }: { reste: number; part: number; taille?: number }) {
  const r = (taille - 14) / 2;
  const c = 2 * Math.PI * r;
  // `part` est la fraction du plan deja mangee, bornee a 1. L'arc en a ete dessine a
  // 82 % EN DUR pendant une version : il avait l'air juste sur une carte de demo et
  // n'aurait jamais bouge d'un repas a l'autre. Un anneau qui ne suit pas ses chiffres
  // est pire qu'une absence d'anneau, parce qu'on le croit.
  const rempli = Math.max(0, Math.min(1, part));
  return (
    <View style={{ width: taille, height: taille, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute' }}>
        <Svg width={taille} height={taille}>
          <Circle cx={taille / 2} cy={taille / 2} r={r} stroke={colors.surface2} strokeWidth={10} fill="none" />
          <Circle
            cx={taille / 2}
            cy={taille / 2}
            r={r}
            stroke={colors.accentBright}
            strokeWidth={10}
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${c} ${c}`}
            strokeDashoffset={c * (1 - rempli)}
            transform={`rotate(-90 ${taille / 2} ${taille / 2})`}
          />
        </Svg>
      </View>
      <Text style={{ fontFamily: fonts.head, fontWeight: '600', color: colors.text, ...typo.figure, fontVariant: ['tabular-nums'] }}>
        {reste.toLocaleString('fr-CH').replace(/\u202f|,/g, ' ')}
      </Text>
      <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.caption }}>kcal restantes</Text>
    </View>
  );
}

/** Une ligne de macro : nom, consomme / objectif, et sa barre. */
function Macro({ nom, valeur, cible }: { nom: string; valeur: number; cible: number }) {
  const pct = cible > 0 ? Math.min(100, (valeur / cible) * 100) : 0;
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.body }}>{t(nom)}</Text>
        <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.text, ...typo.body, fontVariant: ['tabular-nums'] }}>
          {Math.round(valeur)} / {Math.round(cible)} g
        </Text>
      </View>
      <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.surface2, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: '100%', borderRadius: radius.pill, backgroundColor: colors.accentBright }} />
      </View>
    </View>
  );
}

type Cibles = { kcal: number; p: number; c: number; f: number };
type Totaux = { kcal: number; p: number; c: number; f: number };

/**
 * La carte nutrition du jour : anneau a gauche, trois macros a droite, bouton d'ajout
 * en dessous. Les objectifs viennent du plan du coach (`profiles.daily_kcal_target` et
 * ses trois macros), le consomme de `food_entries` du jour.
 *
 * Sans plan du coach, la carte ne s'affiche pas du tout : un anneau sur un objectif
 * invente ne vaut rien, et la page nutrition sait deja le dire.
 */
export function NutritionCard({ clientId }: { clientId: string }) {
  const router = useRouter();
  const [cibles, setCibles] = useState<Cibles | null>(null);
  const [totaux, setTotaux] = useState<Totaux>({ kcal: 0, p: 0, c: 0, f: 0 });

  useFocusEffect(
    useCallback(() => {
      let vivant = true;
      const d = new Date();
      const jour = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      (async () => {
        const [{ data: p }, { data: e }] = await Promise.all([
          supabase
            .from('profiles')
            .select('daily_kcal_target, protein_target_g, carbs_target_g, fat_target_g')
            .eq('id', clientId)
            .maybeSingle(),
          supabase.from('food_entries').select('kcal, protein_g, carbs_g, fat_g').eq('client_id', clientId).eq('eaten_on', jour),
        ]);
        if (!vivant) return;
        setCibles(
          p?.daily_kcal_target
            ? { kcal: Number(p.daily_kcal_target), p: Number(p.protein_target_g ?? 0), c: Number(p.carbs_target_g ?? 0), f: Number(p.fat_target_g ?? 0) }
            : null,
        );
        setTotaux(
          (e ?? []).reduce(
            (a, l) => ({
              kcal: a.kcal + Number(l.kcal ?? 0),
              p: a.p + Number(l.protein_g ?? 0),
              c: a.c + Number(l.carbs_g ?? 0),
              f: a.f + Number(l.fat_g ?? 0),
            }),
            { kcal: 0, p: 0, c: 0, f: 0 },
          ),
        );
      })();
      return () => {
        vivant = false;
      };
    }, [clientId]),
  );

  if (!cibles) return null;
  const reste = Math.max(0, Math.round(cibles.kcal - totaux.kcal));
  const part = cibles.kcal > 0 ? totaux.kcal / cibles.kcal : 0;

  return (
    <View style={[relief.card, shadow.card, { padding: space.lg, gap: space.lg }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm }}>
        <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.muted, ...typo.label }}>NUTRITION · AUJOURD’HUI</Text>
        <Pressable accessibilityRole="link" onPress={() => router.push('/nutrition')} style={{ minHeight: 24, justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.bodyBold, fontWeight: '600', color: colors.accent, ...typo.caption }}>
            {`${t('Plan du coach')} · ${Math.round(cibles.kcal)} kcal ›`}
          </Text>
        </Pressable>
      </View>

      {/* Deux colonnes, comme le brief : l'anneau porte le chiffre qu'on vient chercher,
          les trois macros disent ou on en est. En dessous de 360 px de large les deux
          colonnes se serrent, d'ou le `flexShrink` sur celle des macros. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
        <CaloriesRing reste={reste} part={part} />
        <View style={{ flex: 1, flexShrink: 1, gap: space.md }}>
          <Macro nom="Glucides" valeur={totaux.c} cible={cibles.c} />
          <Macro nom="Protéines" valeur={totaux.p} cible={cibles.p} />
          <Macro nom="Lipides" valeur={totaux.f} cible={cibles.f} />
        </View>
      </View>

      {/* Le bouton d'ajout du brief : aplat TEINTE et texte corail, pas un bouton plein.
          Plein, il aurait crie plus fort que « Commencer la seance », qui est l'action
          principale de cet ecran. */}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/nutrition')}
        style={({ pressed }) => ({
          minHeight: touch.min,
          borderRadius: radius.button,
          backgroundColor: colors.accentTint,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: space.sm,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Icon name="plus" color={colors.accentInk} size={18} />
        <Text style={{ fontFamily: fonts.label, fontWeight: '600', color: colors.accentInk, ...typo.button }}>{t('Ajouter un repas')}</Text>
      </Pressable>
    </View>
  );
}
