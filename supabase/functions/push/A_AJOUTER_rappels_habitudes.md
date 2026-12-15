# Les deux rappels d'habitudes, à coller dans la fonction `push`

Même route que pour `slot_cancelled` : **le tableau de bord**, parce qu'il ouvre la
version réellement déployée, celle qui fait autorité.

1. https://supabase.com/dashboard/project/mspohtleqhhgfscosobf/functions
2. Ouvrir `push`, puis l'éditeur de code
3. Coller les deux morceaux ci-dessous
4. Déployer depuis la même page
5. **Ensuite seulement**, exécuter `supabase/habit_reminders.sql`

Ce fichier est un `.md` et pas un `.ts` : il ne doit pas être déployé tel quel, et un
`.ts` orphelin dans ce dossier finirait par l'être.

---

## 1. Les deux handlers

À coller juste après la fonction `daily()`.

```ts
/**
 * Rappel du soir : « note ce que tu as bu ».
 * Part avant 20:00 heure de Genève (cron à 17:30 UTC, voir habit_reminders.sql).
 *
 * N'écrit QU'À CEUX QUI N'ONT RIEN NOTÉ. Un rappel envoyé à quelqu'un qui a déjà
 * saisi ses 2,5 L n'est pas neutre : c'est ce qui apprend aux gens à ignorer les
 * notifications de l'app, et après ça les vraies passent aussi à la trappe.
 */
async function water() {
  const { iso } = zurichToday();
  const { data: clients } = await admin.from("profiles").select("id").eq("role", "client");
  const { data: logs } = await admin.from("daily_logs").select("client_id, water_ml").eq("day", iso);
  const faits = new Set((logs ?? []).filter((l) => (l.water_ml ?? 0) > 0).map((l) => l.client_id));

  let sent = 0;
  for (const c of clients ?? []) {
    if (faits.has(c.id)) continue;
    const en = (await langOf(c.id)) === "en";
    sent += await sendTo([c.id], {
      title: en ? "Your water today 💧" : "Ton eau aujourd'hui 💧",
      // Le message ENCOURAGE et rappelle la cible, il ne se contente pas de
      // reclamer une saisie. Eric veut que ses clients boivent, pas qu'ils
      // remplissent un formulaire : la cible chiffree donne au rappel quelque
      // chose a viser, et au client une raison de se servir un verre maintenant.
      body: en
        ? "Aiming for 2.5 L — where are you at? Log today's water."
        : "Objectif 2,5 L : tu en es où ? Note ce que tu as bu aujourd'hui.",
      url: "/",
      // Le tag porte la date : deux rappels du même jour s'empilent en un seul
      // sur le téléphone au lieu de faire deux lignes.
      tag: "eau-" + iso,
    });
  }
  return { sent, cibles: (clients?.length ?? 0) - faits.size };
}

/**
 * Rappel du matin : « note ta nuit ».
 * Part avant midi heure de Genève (cron à 9:00 UTC).
 *
 * Le jour visé est AUJOURD'HUI, pas hier : `DailyTracker` écrit la nuit dans la
 * ligne du jour où l'on se réveille. Viser la veille enverrait le rappel pour une
 * nuit déjà notée, et laisserait celle de cette nuit sans rappel.
 */
async function sleep() {
  const { iso } = zurichToday();
  const { data: clients } = await admin.from("profiles").select("id").eq("role", "client");
  const { data: logs } = await admin.from("daily_logs").select("client_id, sleep_hours").eq("day", iso);
  const faits = new Set((logs ?? []).filter((l) => l.sleep_hours != null).map((l) => l.client_id));

  let sent = 0;
  for (const c of clients ?? []) {
    if (faits.has(c.id)) continue;
    const en = (await langOf(c.id)) === "en";
    sent += await sendTo([c.id], {
      title: en ? "How did you sleep? 😴" : "Ta nuit, c'était comment ? 😴",
      // 7 h minimum : la consigne d'Eric du 15.12. Elle est dans le message parce
      // qu'un rappel qui dit seulement « note ta nuit » ne change aucune nuit.
      // Le meme seuil est mesure dans sa vue coach (components/Habitudes.tsx),
      // pour qu'il voie l'effet de ce qu'il demande.
      body: en
        ? "Aim for 7 hours minimum. Log your hours and how you slept."
        : "Vise 7 h minimum. Note tes heures et la qualité de ta nuit.",
      url: "/",
      tag: "sommeil-" + iso,
    });
  }
  return { sent, cibles: (clients?.length ?? 0) - faits.size };
}
```

---

## 2. Le routage

Dans le bloc « Appels internes », **deux lignes à modifier**.

La condition, qui gagne `water` et `sleep` :

```ts
  if (type === "message" || type === "daily" || type === "booking" || type === "eve" || type === "waitlist" || type === "water" || type === "sleep") {
```

Puis, juste avant le `return json(await daily())` final :

```ts
    if (type === "water") return json(await water());
    if (type === "sleep") return json(await sleep());
```

---

## 3. Pour vérifier sans attendre le soir

Dans l'éditeur SQL, une fois la fonction déployée :

```sql
select public.call_push('{"type":"water"}'::jsonb);
```

Le rappel part **immédiatement** à tous les clients qui n'ont rien noté aujourd'hui.
À faire une seule fois, et de préférence à une heure décente.
