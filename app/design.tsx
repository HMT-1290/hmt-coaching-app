/**
 * PAGE DE DEMONSTRATION, TEMPORAIRE. A supprimer une fois la decision prise.
 *
 * Elle n'existe que pour voir les onze briques de `components/Maquette.tsx` rendues
 * par le code, cote a cote, avec du contenu NEUTRE : aucun texte des maquettes, aucun
 * nom de client reel. On regarde la forme, pas le contenu.
 */
import { ScrollView, View } from 'react-native';
import { Text } from '../lib/i18n';
import { BandeauDegrade, BoutonPlein, Carte, CelluleJour, EtiquetteSection, Fond, IconeRonde, LigneActivite, LigneListe, PastilleEtat, RangeeStats } from '../components/Maquette';
import { activitesMaquette as A, colors, fonts, space, typo } from '../lib/theme-maquette';
import { Avatar, Badge, Button, Card as CarteVraie, Chip, ProgressBar, StatRow } from '../components/ui';
import { ACTIVITIES } from '../lib/agenda';
import { colors as vrai } from '../lib/theme';

const Init = ({ s, c }: { s: string; c: string }) => (
  <IconeRonde teinte={c} taille={52}>
    <Text style={{ fontFamily: fonts.bodyBold, color: c, fontSize: 17 }}>{s}</Text>
  </IconeRonde>
);

export default function Design() {
  const jours = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];
  const points: Record<number, string> = { 2: A.yoga.color, 4: A.pilates.color, 5: A.functional.color, 8: A.pt.color, 10: A.yoga.color, 12: A.pilates.color };

  return (
    <Fond>
      <ScrollView contentContainerStyle={{ padding: space.page, gap: space.lg, paddingBottom: 60 }}>
        <View style={{ gap: 4 }}>
          <Text style={{ fontFamily: fonts.label, color: colors.muted, ...typo.label }}>DEMONSTRATION</Text>
          <Text style={{ fontFamily: fonts.head, color: colors.text, ...typo.title }}>Les briques.</Text>
          <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.body }}>Contenu neutre : on regarde la forme.</Text>
        </View>

        <BandeauDegrade
          titre="Titre du bandeau"
          texte="Deux lignes de contexte, pas plus."
          icone={<Text style={{ color: colors.accent, fontSize: 20 }}>◉</Text>}
          action={<BoutonPlein titre="Agir" chevron={false} style={{ minHeight: 44, paddingHorizontal: space.md }} />}
        />

        <RangeeStats
          items={[
            { valeur: 8, libelle: 'Premier', teinte: colors.muted, icone: <Text style={{ color: colors.muted, fontSize: 18 }}>◍</Text> },
            { valeur: 6, libelle: 'Deuxieme', teinte: colors.success, icone: <Text style={{ color: colors.success, fontSize: 18 }}>✓</Text> },
            { valeur: 2, libelle: 'Troisieme', teinte: colors.warning, icone: <Text style={{ color: colors.warning, fontSize: 18 }}>◷</Text> },
          ]}
        />

        <BoutonPlein titre="Action principale" avant={<Text style={{ color: colors.onAccent, fontSize: 20 }}>+</Text>} />

        <Carte>
          <LigneListe
            avatar={<Init s="AB" c={A.yoga.color} />}
            titre="Nom Prenom"
            sous="ligne secondaire"
            pastilles={
              <>
                <PastilleEtat texte="Etat positif" couleur={colors.success} fond={colors.successTint} bord={colors.successLine} icone={<Text style={{ color: colors.success, fontSize: 11 }}>✓</Text>} />
                <PastilleEtat texte="Lieu" couleur={colors.info} fond={colors.infoTint} bord={colors.infoLine} icone={<Text style={{ color: colors.info, fontSize: 11 }}>◉</Text>} />
              </>
            }
          />
          <View style={{ height: 1, backgroundColor: colors.line }} />
          <LigneListe
            avatar={<Init s="CD" c={A.functional.color} />}
            titre="Autre nom"
            sous="ligne secondaire"
            pastilles={<PastilleEtat texte="Etat en attente" couleur={colors.warning} fond={colors.warningTint} bord={colors.warningLine} icone={<Text style={{ color: colors.warning, fontSize: 11 }}>◷</Text>} />}
          />
        </Carte>

        <EtiquetteSection titre="ETIQUETTE DE SECTION" sous="Une ligne qui explique la section." icone={<Text style={{ color: colors.accent, fontSize: 15 }}>▤</Text>} />

        <Carte relevee>
          <Text style={{ fontFamily: fonts.head, color: colors.text, ...typo.h2 }}>Mois</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between' }}>
            {jours.map((j) => (
              <CelluleJour key={j} jour={j} point={points[j]} choisi={j === 8} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingTop: space.sm }}>
            {Object.entries(A).map(([k, v]) => (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: v.color }} />
                <Text style={{ fontFamily: fonts.body, color: colors.muted, ...typo.small }}>{k}</Text>
              </View>
            ))}
          </View>
        </Carte>

        {Object.entries(A).map(([k, v]) => (
          <LigneActivite
            key={k}
            couleur={v.color}
            nom={k}
            meta="45 min · lieu"
            heure="09:00"
            icone={<Text style={{ color: v.color, fontSize: 17 }}>◆</Text>}
          />
        ))}

        {/* Les VRAIS composants de l'app, avec le vrai theme : c'est ce bloc qui verifie
            que le passage au bleu nuit a bien pris partout, badges et activites compris. */}
        <View style={{ height: 1, backgroundColor: colors.line, marginVertical: space.lg }} />
        <Text style={{ fontFamily: fonts.label, color: colors.muted, ...typo.label }}>LES VRAIS COMPOSANTS</Text>
        <CarteVraie>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Badge label="Neutre" />
            <Badge label="Valide" kind="ok" />
            <Badge label="En attente" kind="warn" />
            <Badge label="Probleme" kind="error" />
            <Badge label="A valider" kind="accent" />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Chip label="Actif" active onPress={() => {}} />
            <Chip label="Inactif" onPress={() => {}} />
          </View>
          <ProgressBar pct={62} />
          <View style={{ flexDirection: 'row', gap: space.md, flexWrap: 'wrap' }}>
            {['Marie Dupont', 'Jean Perrin', 'Sophie Blanc', 'Luc Favre', 'Anne Roux', 'Paul Vidal'].map((nm, i) => (
              <Avatar key={nm} name={nm} size={48} index={i} />
            ))}
          </View>
          <Button title="Bouton plein" onPress={() => {}} />
          <Button title="Bouton secondaire" variant="secondary" onPress={() => {}} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
            {ACTIVITIES.map((a) => (
              <View key={a.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: a.color }} />
                <Text style={{ fontFamily: fonts.body, color: a.textColor, ...typo.small }}>{a.label}</Text>
              </View>
            ))}
          </View>
          <Text style={{ fontFamily: fonts.body, color: vrai.muted, ...typo.small }}>
            fond {vrai.bg} · carte {vrai.surface} · relevee {vrai.surfaceRaised}
          </Text>
        </CarteVraie>
        <StatRow
          items={[
            { valeur: 13, libelle: 'clients', teinte: vrai.muted },
            { valeur: 6, libelle: 'validés', teinte: vrai.success },
            { valeur: 0, libelle: 'à valider', teinte: vrai.warning },
          ]}
        />
      </ScrollView>
    </Fond>
  );
}
