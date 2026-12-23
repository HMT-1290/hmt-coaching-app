# Code design de Smart Sports Coaching

Relevé le 2026-12-23 sur `smart-sports-coaching.com` et sur la fiche App Store.
Valeurs **mesurées** (variables CSS lues dans le navigateur, contrastes calculés
en WCAG 2.1), pas relevées à l'œil sur une capture.

Ce dossier décrit le design d'un concurrent, pour comparaison. Il n'est branché
sur rien et `theme-ssc.ts` ne doit être importé par aucun écran.

**Limite** : l'espace coach et l'app client demandent un compte. Tout ce qui
concerne les écrans de l'app vient de leurs maquettes marketing et des captures
de l'App Store, donc de leur propre communication.

---

## 1. La fondation : shadcn/ui par défaut

Les noms de jetons sont ceux de shadcn/ui au mot près — `--background`,
`--card`, `--muted`, `--popover`, `--ring`, `--sidebar`, `--sidebar-accent`,
`--chart-1` à `--chart-5`. Le rayon vaut `0.625rem`, défaut du preset
« new-york ». Les cinq couleurs de graphique sont celles livrées avec shadcn,
non retouchées. Les couleurs sont écrites en `lab()`, signature de Tailwind v4.

Une seule décision de marque a été prise sur cette base : **le rouge**.

Ce que ça leur donne : un système complet et cohérent, gratuit, maintenu par
d'autres, avec un mode sombre qui marche. Ce que ça leur coûte : leur interface
ressemble à toutes les interfaces construites sur shadcn depuis deux ans.

## 2. Couleur

| | Clair | Sombre |
|---|---|---|
| Fond | `#ffffff` | `#0a0a0a` |
| Carte | `#ffffff` | `#171717` |
| Relevé / survol | `#f5f5f5` | `#262626` |
| Bordure | `#e5e5e5` | `rgba(255,255,255,.10)` |
| Encre | `#0a0a0a` | `#fafafa` |
| Encre secondaire | `#737373` | `#a1a1a1` |
| Marque | `#d40924` | `#ff2335` |
| Sur la marque | `#fafafa` | `#fafafa` |
| Danger | `#e7000b` | `#ff6467` |

Deux remarques de fond :

**En thème clair, la carte a exactement la couleur du fond.** `--card` et
`--background` valent tous deux `#ffffff`. Une carte ne se distingue donc que
par sa bordure `#e5e5e5`. C'est le choix inverse du nôtre, où la carte se
détache par sa clarté et la bordure ne fait que finir le bord.

**Le danger est à ~7 deltaE de la couleur de marque.** `#e7000b` contre
`#d40924` : un bouton destructeur et un bouton principal sont deux rouges
voisins. Rien dans la couleur ne dit à l'utilisateur lequel supprime.

## 3. Contrastes mesurés

Conforme :

- encre sur fond : 19,80:1 en clair, 18,97:1 en sombre
- rouge `#d40924` sur blanc : 5,43:1
- blanc sur rouge `#d40924` (CTA plein, clair) : **5,21:1** — passe
- rouge `#ff2335` sur fond sombre : 5,23:1
- gris `#a1a1a1` sur fond sombre : 7,66:1

Deux échecs :

- **blanc `#fafafa` sur rouge `#ff2335`, thème sombre : 3,63:1.** Mesuré sur le
  bouton « Essayer gratuitement 7 jours », texte 16 px graisse 500. Le seuil AA
  est 4,5:1. C'est la même faute de classe que blanc-sur-orange chez nous : sur
  un rouge vif, le blanc a l'air juste et ne l'est pas. Leur thème clair passe,
  leur thème sombre échoue, parce que le rouge a été éclairci pour le fond noir
  sans que la couleur posée dessus soit revue.
- **gris `#737373` sur carte grise `#f5f5f5`, thème clair : 4,35:1.** Sur fond
  blanc le même gris donne 4,74:1 et passe. Dès qu'il tombe dans un encart
  gris, il passe sous le seuil. C'est exactement le piège qui nous a fait
  éclaircir notre gris de `#8E8E93` à `#A1A1A6` : **le pire cas n'est pas le
  fond, c'est la surface relevée.**

## 4. Typographie

**Aucune police de marque.** La pile est
`ui-sans-serif, system-ui, sans-serif` : SF Pro sur Apple, Segoe UI sur
Windows, Roboto sur Android. Zéro fichier chargé.

| Rôle | Taille / interlignage | Graisse |
|---|---|---|
| h1 | 60 / 60 | 600 |
| h2 | 36 / 40 | 600 |
| h3 | 20 / 28, −0,5 px | 600 |
| Chapô | 20 / 28 | 400 |
| Courant, liens | 16 / 24 | 400 |
| Bouton | 14 / 20 (16 pour les CTA du héros) | 500 |

Une seule graisse de titre, 600, du h1 au h3 : la hiérarchie est portée par la
taille seule. Interlignage de titre à 1,0 sur le h1, serré et moderne ;
interlignage de texte à 1,5 et 1,4, en dessous du 1,6 que nous tenons.

Pas de capitales forcées, pas d'interlettrage positif sur les libellés de
section — sauf les suréliminés « FONCTIONNALITÉS », « AVANTAGES »,
« TÉMOIGNAGES » qui sont en capitales espacées.

## 5. Forme et espace

- Rayon de base **10 px** sur les cartes et les champs.
- **Pilule complète** sur les boutons, la barre de navigation flottante, les
  onglets, les puces. C'est la signature visuelle la plus marquée du site : tout
  ce qui est cliquable est un ovale.
- CTA du héros : **48 px de haut**, cible tactile correcte.
- **Aucune ombre déclarée dans les jetons.** La profondeur vient des surfaces et
  des bordures. Même parti que le nôtre.
- Sur 75 éléments interactifs de la page d'accueil, **45 mesurent moins de
  44 px de haut** : liens de navigation, liens de pied de page, onglets de
  section. Les boutons d'action, eux, tiennent la cible. C'est un site
  marketing, pas une app, mais le reproche vaut pour les onglets de section qui
  sont le principal moyen de parcourir la page.

## 6. Mise en page et récits

- **Barre de navigation flottante en pilule**, détachée du bord haut, fond
  opaque, posée au-dessus du contenu.
- **Héros centré** : titre en deux lignes, chapô, deux CTA (plein + fantôme),
  mention rassurante en petit, puis des **cartes de preuve flottantes** —
  « Léa M. · Séance validée », « Paiement reçu 89 € », « Clients actifs 24 +3 ».
  Des données fabriquées, montrées comme telles (« Données d'exemple »).
- **Section fonctionnalités à onglets** : Programmes / Nutrition / Bilans. Chaque
  onglet teinte le bloc entier — rosé pour l'entraînement (`#fff0f1` clair,
  `#291b20` sombre), vert d'eau pour la nutrition, rosé pour les bilans. La
  couleur sert de repère de rubrique, pas de décoration.
- **Maquettes d'app construites en HTML**, pas en images. Elles suivent donc le
  thème, restent nettes à tout zoom et se traduisent. Bon choix technique, et
  c'est pour ça qu'on peut en mesurer les couleurs.
- **Témoignages** : sept coachs, avec pseudo Instagram, spécialité et phrase.
  Aucune photo de personne réelle sur toute la page.
- **Pied de page** avec badges App Store et Google Play.

## 7. Incohérences relevées

1. Le bloc « LE SUIVI DES ENTRAÎNEMENTS » garde un fond vert pâle `#f0f5f2`
   **en thème sombre aussi**. Il est codé en dur et ne suit pas le thème.
2. La page `/fr/pricing` annonce « Un seul plan, toutes les fonctionnalités » et
   n'affiche que Premium, alors que la page d'accueil présente Premium ET Pro.
3. Rouge de danger et rouge de marque sont voisins (voir § 2).
4. Le titre du héros reste à 60 px jusqu'en bas de l'échelle desktop ; en 375 px
   il descend correctement, mais la pilule de navigation occupe alors presque
   toute la largeur.

## 8. L'app client, vue de l'extérieur

D'après les maquettes du site et les captures de l'App Store :

- **Thème clair uniquement.** Toutes les maquettes montrent un fond blanc et des
  cartes gris très clair. Le site a un mode sombre, l'app n'en montre aucun.
- **Barre d'onglets basse à 5 entrées** : Accueil, Séances, Nutrition, Mesures,
  Photos.
- Écran d'accueil en **empilement de cartes** : « 7 bilans à remplir »,
  « Habitudes du jour » avec cases rondes à cocher, bloc nutrition avec un
  grand chiffre de calories et trois macros, « Sommeil », « Activité récente /
  Pas aujourd'hui 5 538 / 10 000 ».
- Rouge en accent sur les chiffres, les coches et l'onglet actif.
- Visuels d'App Store : fond dégradé rouge sombre, titres en capitales
  blanc-et-rouge, trois appareils en perspective.

## 9. Ce que j'en retiens pour nous

À prendre :

- **Les maquettes d'interface en HTML plutôt qu'en images.** Nettes, thématisables,
  traduisibles, mesurables.
- **La teinte de rubrique sur un bloc entier.** Un fond très pâle par thème,
  posé sur la section et pas sur les composants, oriente sans crier.
- **La pilule flottante de navigation**, qui détache clairement la barre du
  contenu.

À ne pas prendre :

- **shadcn par défaut**, qui donne un produit sans signature.
- **La pile système au lieu d'une police.** Inter est notre seule signature
  typographique, et elle nous a coûté assez cher pour qu'on la garde.
- **Le blanc sur l'aplat de marque**, qui échoue chez eux à 3,63:1 en sombre
  exactement comme il échouerait chez nous à 2,94:1 sur l'orange.
- **Le gris secondaire non vérifié sur la surface relevée** (4,35:1).
- **Le corps à 16 px et l'interlignage à 1,4-1,5.** Notre cible est 55-70 ans :
  18 px, interlignage 1,6, plancher 16 px. Leur échelle est un cran en dessous
  de la nôtre partout.

---

## 10. Maquette

`maquette.html` montre six écrans de HMT dans cette peau : Accueil, Séance,
Nutrition, Progrès, Réserver, vue coach. Jetons SSC, pile système, rayon 10 px,
pilules, cinq onglets, bascule clair/sombre.

Trois valeurs y sont **corrigées** par rapport à SSC, parce que les leurs
échouent :

| | SSC | Corrigé | Pourquoi |
|---|---|---|---|
| Aplat de marque, sombre | `#ff2335` | `#d40924` | blanc dessus : 3,63 → **5,21:1** |
| Encre secondaire, clair | `#737373` | `#6b6b6b` | sur `#f5f5f5` : 4,35 → **4,89:1** |
| Pastille verte, clair | `#009689` | `#006b62` | sur sa teinte : 3,17 → **5,53:1** |

Le rouge est **dédoublé** : `#ff2335` ne fait plus que du texte et des courbes
sur fond sombre (5,23:1), les aplats portant du blanc prennent `#d40924` dans
les deux thèmes. Le jeton unique de SSC ne peut pas faire les deux.

## Fichiers

- `maquette.html` — les six écrans habillés, à ouvrir dans un navigateur.
- `tokens.css` — les jetons, en variables CSS, clair et sombre.
- `theme-ssc.ts` — les mêmes, dans la forme de `lib/theme.ts`, pour comparaison
  directe. **Ne pas importer.**
