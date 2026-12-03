# HMT Coaching — contexte du projet

App de coaching de **Health & Mobility Training** (Eric Domi, Studio Nations à Genève et Studio Versoix). Clients en ligne et en studio. Langue de travail avec Eric : **français**. L'app est bilingue FR/EN.

- App en ligne (PWA) : https://hmt-coaching.pages.dev (Cloudflare Pages, projet `hmt-coaching`)
- Backend : Supabase, projet `mspohtleqhhgfscosobf` (région Zurich, eu-central-2)
- Lire aussi `AGENTS.md` (règles Expo). Attention : ici les routes sont dans `app/` (pas `src/app/`).

## Stack
Expo SDK 58, Expo Router, TypeScript, react-native-web. Export web statique puis déploiement sur Cloudflare Pages.

```bash
npx tsc --noEmit                    # toujours avant de livrer
npx expo export -p web --clear      # --clear indispensable (sinon config Metro en cache)
npx wrangler pages deploy dist --project-name hmt-coaching   # ou upload de dist/ dans le dashboard Cloudflare
```

## Conventions
- **Traduction** : `lib/i18n.tsx`. Les wrappers `Text` / `TextInput` traduisent automatiquement le français via le dictionnaire `lib/en.ts` (+ `EN_PATTERNS` pour les textes dynamiques). Tout nouveau texte FR visible → ajouter sa clé dans `lib/en.ts`. Une clé en double casse `tsc` : supprimer la ligne signalée.
- **Thème** (`lib/theme.ts`) — **applique la charte graphique du vault**, `~/HMT-Brain/01-marque/charte-graphique.md`. En cas de doute, c'est elle qui tranche, pas ce fichier.
  - Fond écran `#D6E0EC` (bleu gris), carte `#FFFFFF`, encre `#1C1917`, gris `#57534E`, bordure `#D6D3D1`, bronze `#A16207`.
  - **Deux bleus, une seule teinte.** `#4889C9` (`brandLight`) pour les aplats, filets et courbes : jamais de texte blanc dessus, 3,7:1. `#2D557C` (`brand`) pour tout ce qui porte du texte blanc : boutons, barre d'onglets, bulles, 7,8:1.
  - `colors.orange` et `colors.blue` n'existent plus : utiliser `brand`, `brandSoft`, `brandLight`, `bronze`, `onBrand`.
  - **Échelle typographique obligatoire** : `typo` dans `lib/theme.ts`. Corps 18 px, interlignage 1,6, **plancher 16 px**. Deux exceptions actées : libellés d'onglets et en-têtes de colonnes à 13 px. Cibles tactiles 48 px, boutons 56 px.
  - **Pas d'ombre portée** : la charte l'interdit, `shadow` est vide. Les cartes se tiennent par leur bordure.
  - Le **bronze** ne sert qu'au chiffre qui compte et jamais sur le fond de page, seulement sur une carte blanche.
  - Toute couleur ajoutée doit atteindre 4,5:1 sur `#D6E0EC` si elle porte du texte, 3:1 si c'est un élément graphique.
  - **Inter seul**, deux graisses. Figtree retiré le 29.11 : son fichier renvoyait du HTML, `FontFace` échouait, `useFonts` ne se résolvait jamais et la garde bloquait tout le routeur, d'où un écran blanc en production. La garde a depuis un délai de 1,5 s dans `app/_layout.tsx` : **ne jamais la rendre bloquante à nouveau**. Vérifié le 03.12 : les fichiers servis depuis un chemin `assets/node_modules/...` le sont normalement par Cloudflare, ce n'était pas la cause.
- **Sécurité** : RLS partout avec `public.is_coach()`, RPC `security definer` pour les actions sensibles (réservation, cartes, liste d'attente, CGV). Ne jamais exposer de secret côté client. Eric saisit lui-même ses mots de passe.
  - Vérifié le 27.11 dans la base réelle : 26 tables, RLS partout, aucune fuite entre clients. `anon` n'a plus aucun privilège, `authenticated` n'a plus TRUNCATE. L'inscription publique est coupée côté Supabase.
  - **Compte coach : `contact@healthandmobilitytraining.ch`.** `ed.functionaltrainer@gmail.com` est un compte client.
- SQL dans `supabase/*.sql` (exécutés dans l'éditeur SQL Supabase, dans l'ordre de création). Dernier fichier : `supabase/program_templates_seed.sql`.
- Les fichiers SQL générés par un `.py` du même nom ne s'éditent jamais à la main : on modifie la source et on régénère.
  - `foods_ch` : base suisse des valeurs nutritives (OSAV), 1246 aliments, 37 nutriments. **L'attribution OSAV affichée sous la recherche d'aliments est obligatoire, ne pas la retirer.**
  - Un gros fichier SQL ne se colle pas dans l'éditeur Supabase : passer par le Table Editor, onglet « Importer un fichier CSV ».

## Environnement de développement
Node **22.23.5** est installé dans `~/.local/opt/node22`. Avant toute commande : `export PATH="$HOME/.local/bin:$PATH"`.
Node 20 ne suffit pas, React Native 0.88 exige `^22.13.0`.
Toujours `npx tsc --noEmit` puis `npx expo export -p web --clear` avant d'annoncer qu'un travail est fait.
Pour regarder le rendu : `python3 -m http.server 4173 --directory dist`. Le service worker met en cache, ajouter `?nocache=1` pour forcer la nouvelle version.

## Fonctions principales (où les trouver)
- Accueil animé au lancement : `app/bienvenue.tsx` (+ `lib/welcome.ts`), garde de navigation dans `app/_layout.tsx`
- Agenda / réservation avec cartes de séances : `components/ClientAgenda.tsx`, `components/CoachAgenda.tsx`, `components/MonthCalendar.tsx`, `lib/agenda.ts`
  - RPC : `book_slot`, `cancel_booking` (24 h), `join_waitlist`, `promote_waitlist`, `request_pass`, `activate_pass`, `slots_with_counts`
  - Cours collectifs 45 min, 6 places, Versoix ; PT 45 min ; créneaux PT « Visio, Nations ou Versoix » (`FLEX_LOCATION`)
- Offres et paiements SumUp (liens manuels + validation coach) : `components/OffersSection.tsx`, table `offers`, `passes`
- Ajout à l'agenda du téléphone (.ics / Google Agenda) : `lib/calendar.ts`
- Hydratation & sommeil : `components/DailyTracker.tsx`, table `daily_logs`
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
- Montres connectées (Apple Santé / Google Fit), comptes pour d'autres coachs (ex. yoga), un seul agenda (Resadmin tourne encore en parallèle).
- Parcours client à tester avec un vrai compte client (réservation, liste d'attente, CGV, hydratation).
