# À ajouter à la fonction `push` — ne pas déployer ce dossier tel quel

Ce fichier n'est **pas** du code déployable. C'est un morceau à coller dans la fonction
`push`, et il existe séparément pour une raison précise : la version **déployée** de `push`
contient des ajustements absents de `supabase/functions/push/index.ts`. Déployer le fichier
local par-dessus la version en ligne les effacerait sans que rien ne le signale.

## La route la plus sûre : le tableau de bord, sans CLI

Le CLI demande un `supabase login` qui a résisté à trois tentatives le 15.12. Il n'est de
toute façon pas le meilleur chemin ici : le tableau de bord ouvre **la version réellement
déployée**, celle qui fait autorité. Il n'y a donc aucun risque d'écraser quoi que ce soit.

1. https://supabase.com/dashboard/project/mspohtleqhhgfscosobf/functions
2. Ouvrir `push`, puis l'éditeur de code.
3. Coller les deux morceaux ci-dessous aux endroits indiqués.
4. Déployer depuis la même page.

## Ou par le CLI, si le login finit par passer

```bash
export PATH="$HOME/.local/bin:$PATH"
npx supabase login                  # Eric, dans son propre terminal
npx supabase functions download push --project-ref mspohtleqhhgfscosobf
```

Puis coller les deux morceaux **dans le fichier téléchargé**, et seulement ensuite
redéployer. Jamais déployer `supabase/functions/push/index.ts` du dépôt tel quel.

## Pourquoi ces deux types

`supabase/auto_cancel.sql` annule un cours collectif sous-rempli 12 heures avant. Le trigger
`bookings_push` existant prévient le **coach** quand une réservation passe à `cancelled`,
mais **personne ne prévient le client** : sans ces deux handlers, un client découvrirait
l'annulation en se présentant au studio.

## Morceau 1 — les deux handlers

À placer à côté de `onBooking`, qui fournit déjà `sendTo`, `langOf` et `slotText`.

```ts
/**
 * Un cours collectif annulé faute d'inscrits. Le client est prévenu dans SA langue, et
 * le message dit explicitement que la séance lui est rendue : sans cette phrase, le
 * premier réflexe est de croire qu'on a perdu une séance, et le second d'écrire à Eric.
 */
async function onSlotCancelled(bookingId: string) {
  const { data: b } = await admin
    .from("bookings")
    .select("client_id, slots(starts_at, location)")
    .eq("id", bookingId)
    .single();
  if (!b) return 0;
  const slot = (b as unknown as { slots: { starts_at: string; location: string } }).slots;
  const en = (await langOf(b.client_id)) === "en";
  return await sendTo([b.client_id], {
    title: en ? "Class cancelled" : "Cours annulé",
    body:
      slotText(slot.starts_at, slot.location, en) +
      (en
        ? " — not enough people. Your session has been credited back."
        : " — pas assez d'inscrits. Ta séance t'est rendue."),
    url: "/reserver",
    tag: "slot-cancelled-" + bookingId,
  });
}

/** Le récapitulatif pour Eric : combien de cours la règle vient d'annuler. */
async function onAutoCancelReport(count: number) {
  if (!count) return 0;
  const { data: coaches } = await admin.from("profiles").select("id").eq("role", "coach");
  return await sendTo((coaches ?? []).map((c) => c.id), {
    title: count > 1 ? `${count} cours annulés` : "1 cours annulé",
    body: "Moins de 4 inscrits à 12 h du début. Les clients sont prévenus et remboursés.",
    url: "/reserver",
    tag: "auto-cancel",
  });
}
```

## Morceau 2 — le routage

Dans le bloc qui commence par `if (type === "message" || type === "daily" || ...)`, ajouter
les deux types à la condition, puis les deux lignes de routage à côté de celle de
`"booking"` :

```ts
if (type === "slot_cancelled") return json({ sent: await onSlotCancelled(String(body.booking_id)) });
if (type === "auto_cancel_report") return json({ sent: await onAutoCancelReport(Number(body.count)) });
```

## Tant que ce n'est pas fait

`auto_cancel.sql` reste utilisable : il annule et **rembourse** correctement, et le coach
reçoit déjà une notification par réservation annulée via le trigger existant. Ce qui manque
est le message au client. Donc : ne pas activer le cron avant d'avoir posé ces handlers,
sinon des clients verront leur réservation disparaître sans explication.
