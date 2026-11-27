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
- **Thème** (`lib/theme.ts`) : fond #0A0E1A, bleu #498AC9, orange #FF6600, gris #B3B3B3, police Inter.
- **Sécurité** : RLS partout avec `public.is_coach()`, RPC `security definer` pour les actions sensibles (réservation, cartes, liste d'attente, CGV). Ne jamais exposer de secret côté client. Eric saisit lui-même ses mots de passe.
- SQL dans `supabase/*.sql` (exécutés dans l'éditeur SQL Supabase, dans l'ordre de création). Dernier fichier : `supabase/v2_features.sql`.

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
