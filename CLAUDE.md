# HMT Coaching — contexte du projet

App de coaching de **Health & Mobility Training** (Eric Domi, Studio Nations à Genève et Studio Versoix). Clients en ligne et en studio. Langue de travail avec Eric : **français**. L'app est bilingue FR/EN.

- App en ligne (PWA) : https://hmt-coaching.pages.dev (Cloudflare Pages, projet `hmt-coaching`)
- Backend : Supabase, projet `mspohtleqhhgfscosobf` (région Zurich, eu-central-2)
- Lire aussi `AGENTS.md` (règles Expo). Attention : ici les routes sont dans `app/` (pas `src/app/`).

## Stack
Expo SDK 58, Expo Router, TypeScript, react-native-web. Export web statique puis déploiement sur Cloudflare Pages.

```bash
npx tsc --noEmit                    # toujours avant de livrer
npx expo export -p web --clear && node scripts-postbuild.mjs
# --clear est indispensable (sinon config Metro en cache), et le postbuild AUSSI :
# `expo export` seul ne pose ni le lien vers manifest.json, ni l'icone d'ecran d'accueil,
# ni le CSS des surfaces que React Native n'expose pas (anneau de focus, selection,
# ascenseur, fond de page). Un build sans lui est une app qui ne s'installe plus sur
# l'ecran d'accueil, et personne ne le voit : la page s'affiche normalement.
# Verifier apres coup : `grep -c 'rel="manifest"' dist/index.html` doit rendre 1.
npx wrangler pages deploy dist --project-name hmt-coaching   # ou upload de dist/ dans le dashboard Cloudflare
```

## Conventions
- **Traduction** : `lib/i18n.tsx`. Les wrappers `Text` / `TextInput` traduisent automatiquement le français via le dictionnaire `lib/en.ts` (+ `EN_PATTERNS` pour les textes dynamiques). Tout nouveau texte FR visible → ajouter sa clé dans `lib/en.ts`. Une clé en double casse `tsc` : supprimer la ligne signalée.
- **Thème** (`lib/theme.ts`) — l'app est **l'exception de la charte graphique** du vault,
  `~/HMT-Brain/01-marque/charte-graphique.md` **§ 10**. Les sections 1 à 9 de la charte valent
  pour tout le reste, pas pour l'app.
  - **Fond CLAIR et corail**, acté par Eric le 23.12 sur un brief qu'il a fourni. Remplace
    le fond noir du 09.12, qui remplaçait le bleu nuit du 04.12. Fond `#F0F3F8`, carte
    `#FFFFFF`, surface secondaire et champs `#E9EEF5`, bordure `#E7EAF0`, filet `#ECEEF2`,
    texte `#202124`, gris `#686A70`.
  - **Le logo reste bleu** : c'est sa marque, elle ne se redessine pas depuis un thème. C'est
    la seule tache bleue de l'app, avec les couleurs d'activité de `lib/agenda.ts`.
  - **La règle de contraste à ne jamais enfreindre**, et elle s'est INVERSÉE le 23.12 :
    sur l'aplat d'accent le texte est **blanc**, plus jamais noir. Tant que l'accent était
    l'orange `#FF6600`, le blanc tombait à 2,94:1 et le noir tenait à 7,15:1. Sur le corail
    `#C23741` c'est l'inverse — noir 3,69:1, blanc 5,36:1. La règle n'a pas changé, la
    couleur en dessous si. Ne jamais recopier l'ancienne consigne sans mesurer.
  - **DEUX corails, et c'est délibéré.** Le `#F04450` du brief ne peut ni être du texte
    (3,72:1 sur blanc) ni en porter (blanc dessus : 3,72:1). Il échoue aux deux bouts.
    D'où `accent` = `#C23741`, le corail lisible qui porte tout ce qui est écrit, et
    `accentBright` = `#F04450`, réservé à ce qui ne porte AUCUN texte : anneau de calories,
    barres de macros, pastilles. Sur un fond déjà teinté de corail, le texte prend
    `accentInk` = `#A62F39` (5,06:1 au pire cas).
  - **`danger` a dû quitter le rouge.** Avec une marque rouge, « rouge = attention » cesse
    de fonctionner : `#C01025` n'était qu'à 16,7 de deltaE de l'accent, sous le seuil de 20
    du projet. Il est passé au bordeaux `#7A1230`, à 27,4. Ce qui protège une suppression
    reste sa confirmation, pas sa couleur.
  - Jetons : `accent` = `#C23741` + `onAccent` = `#FFFFFF` · `focus` est corail, pas blanc ·
    `tintNeutral` pour les fonds d'avatar et d'encart neutre. **Les jetons bleus n'existent
    plus** : `brand`, `brandSoft`, `brandLight`, `brandDeep`, `onBrand`, `tintBrand`,
    `tintBrandSoft`, `bronze`. Les variantes de bouton `blue` et `onBrand` s'appellent
    maintenant `secondary` et `onAccent`.
  - **Le corail est un accent, pas une couleur de texte.** Il porte le chiffre qui compte, le
    lien, l'état actif, le bouton plein, les courbes. Le texte courant est `text`, le
    secondaire gris, et le libellé d'un bouton NON plein est `text` — du corail sur
    « Se déconnecter » ou « Annuler » fait crier des gestes qui ne demandent rien.
  - **Les bulles de messages envoyés sont corail** à texte blanc. Essayées en `surfaceRaised`,
    elles n'étaient qu'à 1,22:1 des bulles reçues : la conversation perdait ses deux voix.
  - **Échelle typographique** : `typo`. **Changée le 23.12** pour celle du brief, sur décision
    explicite d'Eric : corps **14 px**, secondaire 12 px. Elle remplace un corps de 18 px et
    un **plancher de 16 px qui avait été posé pour une clientèle de 55 à 70 ans**. C'est une
    perte de lisibilité assumée, pas un oubli : si un client s'en plaint, la remonter est un
    seul fichier. Deux exceptions actées : libellés d'onglets et en-têtes de colonnes à 11 px.
    Cibles tactiles 48 px. Rien de tout ça ne dépend de la couleur du fond.
  - **Les ombres sont de retour**, `shadow` n'est plus vide — Eric en a demandé davantage deux
    fois de suite le 23.12, contre le « ombres très légères » du brief. `card`, `raised`,
    `glow` et `glowSmall`. Les cartes gardent en plus leur filet de crête clair sur le bord
    HAUT seulement (`lineHi`). Rayons : carte 24, bouton 20 (ce n'est PLUS une pilule),
    champ 16, barre d'onglets flottante 35.
  - Toute couleur ajoutée doit atteindre 4,5:1 si elle porte du texte, 3:1 si c'est un
    élément graphique. **Le pire cas n'est pas le fond mais la surface secondaire `#E9EEF5`**,
    et c'est lui qu'il faut mesurer. Le gris du brief, `#85888F`, y tombait à 3,05:1 : il a
    fallu l'assombrir à `#686A70`. Le passage du pavé `#F5F5F5` au `#E9EEF5` a fait tomber
    d'un coup les **quinze** couleurs de catégorie entre 4,30 et 4,42:1 — six avatars, trois
    activités, trois familles d'offres, l'eau — toutes réassombries. Changer un fond, c'est
    remesurer tout ce qui se pose dessus. Une couleur relevée sur une image n'est pas vérifiée.
  - **Le fond vit à quatre endroits**, et ils doivent rester d'accord : `lib/theme.ts`,
    `app.json`, `public/manifest.json`, `scripts-postbuild.mjs`. Les trois derniers avaient
    été oubliés pendant trois changements de palette.
  - **AUCUNE police chargée depuis le 23.12.** `fonts` sert une pile système
    (`ui-sans-serif, system-ui, -apple-system, ...`), les graisses sont explicites via
    `weights`. `document.fonts.size` vaut donc 0 et il n'y a plus de TTF dans
    `assets/vendor/` : leur absence ne prouve plus rien. La garde de polices de
    `app/_layout.tsx` a été retirée faute d'objet. **Si une police revient un jour**, la
    garde doit revenir AVEC son délai de 1,5 s et ne jamais redevenir bloquante, pour la
    raison ci-dessous, et le paragraphe suivant redevient valable tel quel.
  - ~~**Inter seul**~~, deux graisses. Figtree retiré le 29.11 : son fichier renvoyait du HTML,
    `FontFace` échouait, `useFonts` ne se résolvait jamais et la garde bloquait tout le routeur,
    d'où un écran blanc en production. La garde a depuis un délai de 1,5 s dans `app/_layout.tsx` :
    **ne jamais la rendre bloquante à nouveau**. **Corrigé le 12.12** : la note du 03.12 qui disait que les
    chemins `assets/node_modules/...` passaient normalement était FAUSSE. Elle avait été
    vérifiée sur un déploiement *dashboard*. `wrangler pages deploy` EXCLUT tout chemin
    contenant `node_modules` : 20 fichiers sur 59 n'étaient jamais téléversés, dont les deux
    graisses d'Inter. Côté serveur elles n'existaient pas, la règle SPA renvoyait
    `index.html` à leur place, `FontFace` recevait du HTML et toute l'app tombait en Times.
    `scripts-postbuild.mjs` sort maintenant ces fichiers vers `assets/vendor/`, réécrit les
    références et **casse le build** si une police reste introuvable. Ne jamais retirer cette
    garde : le symptôme est invisible en local, où les polices se chargent très bien.
- **Sécurité** : RLS partout avec `public.is_coach()`, RPC `security definer` pour les actions sensibles (réservation, cartes, liste d'attente, CGV). Ne jamais exposer de secret côté client. Eric saisit lui-même ses mots de passe.
  - Vérifié le 27.11 dans la base réelle : 26 tables, RLS partout, aucune fuite entre clients. `anon` n'a plus aucun privilège, `authenticated` n'a plus TRUNCATE. L'inscription publique est coupée côté Supabase.
  - **Compte coach : `contact@healthandmobilitytraining.ch`.** `ed.functionaltrainer@gmail.com` est un compte client.
- SQL dans `supabase/*.sql` (exécutés dans l'éditeur SQL Supabase, dans l'ordre de création). Dernier fichier : `supabase/score_leads.sql`, **pas encore joué en base**.
  - Déjà joué en production : `exercises_doublons.sql` (23.12, ménage des 8 fiches de mouvement en double, la bibliothèque passe de 141 à 133 — vérifié, plus aucune fiche ne partage son nom anglais avec une autre).
- Les fichiers SQL générés par un `.py` du même nom ne s'éditent jamais à la main : on modifie la source et on régénère.
  - `foods_ch` : base suisse des valeurs nutritives (OSAV), 1246 aliments, 37 nutriments. **L'attribution OSAV affichée sous la recherche d'aliments est obligatoire, ne pas la retirer.**
  - Un gros fichier SQL ne se colle pas dans l'éditeur Supabase : passer par le Table Editor, onglet « Importer un fichier CSV ».

## Environnement de développement
Node **22.23.5** est installé dans `~/.local/opt/node22`. Avant toute commande : `export PATH="$HOME/.local/bin:$PATH"`.
Node 20 ne suffit pas, React Native 0.88 exige `^22.13.0`.
Toujours `npx tsc --noEmit`, puis `npx expo export -p web --clear && node scripts-postbuild.mjs`,
avant d'annoncer qu'un travail est fait. L'export seul ne suffit pas, voir plus haut.
Pour regarder le rendu : `python3 -m http.server 4173 --directory dist`. Le service worker met en cache, ajouter `?nocache=1` pour forcer la nouvelle version.

## Fonctions principales (où les trouver)
- Accueil animé au lancement : `app/bienvenue.tsx` (+ `lib/welcome.ts`), garde de navigation dans `app/_layout.tsx`
- Agenda / réservation avec cartes de séances : `components/ClientAgenda.tsx`, `components/CoachAgenda.tsx`, `components/MonthCalendar.tsx`, `lib/agenda.ts`
  - RPC : `book_slot`, `cancel_booking` (24 h), `join_waitlist`, `promote_waitlist`, `request_pass`, `activate_pass`, `slots_with_counts`
  - Cours collectifs 45 min, 6 places, Versoix ; PT 45 min ; créneaux PT « Visio, Nations ou Versoix » (`FLEX_LOCATION`)
- Offres et paiements SumUp (liens manuels + validation coach) : `components/OffersSection.tsx`, table `offers`, `passes`
- Ajout à l'agenda du téléphone (.ics / Google Agenda) : `lib/calendar.ts`
- Hydratation, sommeil **et pas** : `components/DailyTracker.tsx`, table `daily_logs`
  (`water_ml`, `sleep_hours`, `sleep_quality`, `steps`). Les pas se saisissent à la main,
  objectif fixe à 10 000 ; `steps` est NULLABLE, à la différence de `water_ml` — zéro pas et
  « pas encore saisi » ne sont pas la même chose, un zéro par défaut fausserait la moyenne.
  **Sur react-native-web, `onEndEditing` n'est JAMAIS appelé** : toute saisie qui part quand
  on quitte un champ s'écrit sur `onBlur`. Le bug est invisible si on regarde le champ, il
  ne se voit que sur la valeur recalculée à côté
- Accueil client redessiné le 23.12 sur le brief « suivi santé premium » : `components/HomeCards.tsx`
  (carte de bilans, carte nutrition avec anneau et macros), `lib/pending.ts` (ce qui attend
  vraiment le client, 0 à 3 items, la carte disparaît à 0), `lib/unread.ts` (pastille de non-lus).
  Barre d'onglets flottante : Nutrition y est entrée, **Progrès en est sorti** et n'est plus
  atteignable que par la carte « Mes progrès » de l'accueil — ne pas la retirer sans lui
  donner une autre porte
- Tableau de bord coach : `app/statistiques.tsx`
- Programmes types assignables : `components/AssignTemplateCard.tsx`, tables `program_templates`, `template_sessions`, `template_items`, RPC `assign_template`
  - 8 modèles (4 objectifs x homme/femme), 12 semaines en 3 blocs de 4, volume réduit de 40 % la 4e semaine de chaque bloc
  - Source de vérité : les 4 notes de `~/HMT-Brain/02-offres/programmes/`. Le SQL se régénère, il ne se saisit pas :
    `python3 supabase/exercises_seed_programmes.py > supabase/exercises_seed_programmes.sql`
    `python3 supabase/program_templates_seed.py > supabase/program_templates_seed.sql` (`--dump` = lecture humaine, `--split` = un fichier par programme)
  - Ordre d'exécution en base : `exercises_seed_programmes.sql`, `program_templates.sql`, puis les modèles
  - Les modèles au choix : `program_templates_seed.sql` (175 Ko, un seul passage) ou les quatre `program_templates_seed_N_*.sql` (41 à 50 Ko, indépendants, n'importe quel ordre entre eux). Même contenu, 842 lignes au total
- CGV / confidentialité : `lib/legal.ts` (changer `TERMS_VERSION` = nouvelle acceptation obligatoire), `app/legal/[doc].tsx`, `app/legal/accepter.tsx`, RPC `accept_terms`
- Validation de l'anamnèse avant déblocage : `components/Locked.tsx`, `app/anamnese.tsx`
- Biody, mesures, silhouette : `components/BiodyCard.tsx`, `BiodyProgress.tsx`, `SelfMeasures.tsx`, `BodyAvatar.tsx`
- Ressources (gratuites / payantes 10 CHF) : `app/(tabs)/ressources.tsx`, `app/ressource/[id].tsx`, `lib/resources.ts`
- WhatsApp appel / vidéo : `components/WhatsAppButton.tsx` ; réseaux sociaux : `components/SocialLinks.tsx`

## Notifications (Edge Function `push`)
Web Push. Types internes : `message`, `daily` (cron `hmt-daily-reminders`, 6:30 UTC), `booking`, `eve` (rappel de la veille, cron `hmt-eve-reminders`, 17:00 UTC), `waitlist`.
⚠️ La version **déployée** de `push` est la référence : elle contient des ajustements absents de `supabase/functions/push/index.ts`. Avant de la modifier : `npx supabase functions download push --project-ref mspohtleqhhgfscosobf`.

## Tarifs actuels (table `offers`)
Online coaching 1 mois 300 CHF / 3 mois 780 CHF · Carte 5 cours 200 CHF (45 j) · Carte 10 cours 350 CHF (60 j) · Cours à l'unité 40 CHF (30 j) · PT à l'unité 150 CHF (30 j).

## Points en suspens / idées
- CGV et confidentialité à faire relire par un juriste (forme juridique, TVA, responsabilité).
- Paiement intégré (SumUp Online / TWINT ou Stripe) pour activer les cartes automatiquement.
- Publication App Store / Play Store (EAS) : Apple 99 USD/an, Google 25 USD une fois ; vente de ressources numériques sur iPhone = règles Apple (achats intégrés) à étudier.
- **Montres connectées — vérifié le 23.12, et c'est plus fermé qu'il n'y paraît.** Apple Santé
  est hors de portée d'une PWA : HealthKit vit sur l'appareil et n'a aucune API web, tous les
  contournements publics passent par du natif. Google Fit, la seule porte REST, ferme :
  inscriptions coupées depuis mai 2024, support garanti jusqu'à fin 2026 seulement, et Google
  écrit qu'il n'y a **pas** de successeur REST (Health Connect est on-device uniquement).
  Restent les montres à cloud propre — Garmin, Withings, Polar, Fitbit — qui s'ouvrent en OAuth
  depuis le web, sans app native : compte développeur par marque, Edge Function pour les jetons,
  compter 1 à 1,5 jour par marque, et ça ne sert que les porteurs de cette marque. Pour la
  majorité des clients, qui sont sur iPhone, la vraie réponse est la publication native via EAS.
- Comptes pour d'autres coachs (ex. yoga), un seul agenda (Resadmin tourne encore en parallèle).
- Parcours client à tester avec un vrai compte client (réservation, liste d'attente, CGV, hydratation).
