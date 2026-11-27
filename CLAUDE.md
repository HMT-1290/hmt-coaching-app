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
- **Thème** (`lib/theme.ts`) — refait le 2026-11-27, fond **clair** : fond `#FAFAF9`, encre `#1C1917`, gris `#57534E`, marque `#2D557C` (bleu du logo assombri), marque secondaire `#3A6EA0`, bronze `#A16207`. Titres **Figtree**, texte **Inter**.
  - `colors.orange` et `colors.blue` gardent leurs noms pour les 78 appels existants, mais ne sont plus orange ni bleu clair. Dans tout nouveau code, utiliser `colors.brand`, `brandSoft`, `bronze`.
  - **Échelle typographique obligatoire** : `typo` dans `lib/theme.ts`. Corps 18 px, interlignage 1,6, **plancher 16 px, jamais moins**. Cible 55-70 ans. Cibles tactiles 48 px, boutons 56 px.
  - Le **bronze** ne sert qu'au chiffre qui compte (composant `Figure`), jamais plus de 2 % d'un écran.
  - Toute couleur ajoutée doit atteindre 4,5:1 sur `#FAFAF9`. Les couleurs vives héritées du thème sombre ont toutes été retirées, y compris dans `lib/agenda.ts`.
- **Sécurité** : RLS partout avec `public.is_coach()`, RPC `security definer` pour les actions sensibles (réservation, cartes, liste d'attente, CGV). Ne jamais exposer de secret côté client. Eric saisit lui-même ses mots de passe.
  - Vérifié le 27.11 dans la base réelle : 26 tables, RLS partout, aucune fuite entre clients. `anon` n'a plus aucun privilège, `authenticated` n'a plus TRUNCATE. L'inscription publique est coupée côté Supabase.
  - **Compte coach : `contact@healthandmobilitytraining.ch`.** `ed.functionaltrainer@gmail.com` est un compte client.
- SQL dans `supabase/*.sql` (exécutés dans l'éditeur SQL Supabase, dans l'ordre de création). Dernier fichier : `supabase/foods_ch_seed.sql`.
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
