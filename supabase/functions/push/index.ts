// HMT Coaching — rappels et notifications (Web Push)
import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-hmt-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function adminKey(): string {
  try {
    const raw = Deno.env.get("SUPABASE_SECRET_KEYS");
    if (raw) {
      const keys = JSON.parse(raw);
      const k = keys.default ?? Object.values(keys)[0];
      if (k) return k as string;
    }
  } catch { /* ignore */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const admin = createClient(Deno.env.get("SUPABASE_URL")!, adminKey(), {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function secret(key: string): Promise<string | null> {
  const { data } = await admin.from("app_secrets").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}

// Clés VAPID : créées une seule fois côté serveur et conservées dans app_secrets (jamais exposées sauf la clé publique)
let appServer: webpush.ApplicationServer | null = null;
let publicKey = "";
async function server() {
  if (appServer) return appServer;
  let raw = await secret("vapid_jwks");
  if (!raw) {
    const keys = await webpush.generateVapidKeys({ extractable: true });
    raw = JSON.stringify(await webpush.exportVapidKeys(keys));
    await admin.from("app_secrets").insert({ key: "vapid_jwks", value: raw });
    raw = (await secret("vapid_jwks"))!; // en cas de création simultanée, on garde la version enregistrée
  }
  const vapidKeys = await webpush.importVapidKeys(JSON.parse(raw), { extractable: false });
  publicKey = await webpush.exportApplicationServerKey(vapidKeys);
  appServer = await webpush.ApplicationServer.new({
    contactInformation: "mailto:contact@healthandmobilitytraining.ch",
    vapidKeys,
  });
  return appServer;
}

type Payload = { title: string; body: string; url?: string; tag?: string };

async function sendTo(userIds: string[], payload: Payload) {
  if (!userIds.length) return 0;
  const srv = await server();
  const { data: tokens } = await admin.from("push_tokens").select("id, token").in("user_id", userIds);
  let sent = 0;
  for (const t of tokens ?? []) {
    try {
      const sub = srv.subscribe(JSON.parse(t.token));
      await sub.pushTextMessage(JSON.stringify(payload), { ttl: 86400, urgency: webpush.Urgency.Normal });
      sent++;
    } catch (e) {
      const gone = (e as { isGone?: () => boolean })?.isGone?.() ?? /410|404/.test(String(e));
      if (gone) await admin.from("push_tokens").delete().eq("id", t.id);
      else console.error("push error", String(e));
    }
  }
  return sent;
}

// Date et jour de la semaine à Genève
function zurichToday() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit", weekday: "short" }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const iso = get("year") + "-" + get("month") + "-" + get("day");
  const dow = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday")) + 1;
  return { iso, dow };
}

async function langOf(id: string): Promise<"fr" | "en"> {
  const { data } = await admin.from("profiles").select("lang").eq("id", id).maybeSingle();
  return data?.lang === "en" ? "en" : "fr";
}

async function daily() {
  const { iso, dow } = zurichToday();
  const today = new Date(iso + "T00:00:00Z");
  const { data: programs } = await admin.from("programs").select("id, client_id, start_date, weeks").eq("active", true);
  let sessions = 0, nudges = 0;
  for (const p of programs ?? []) {
    const start = new Date(p.start_date + "T00:00:00Z");
    const days = Math.floor((today.getTime() - start.getTime()) / 86400000);
    if (days < 0) continue;
    const week = Math.min(p.weeks, Math.floor(days / 7) + 1);
    const { data: ws } = await admin.from("workouts").select("id, title, day").eq("program_id", p.id).eq("week", week).eq("day", dow);
    const { data: logs } = await admin.from("workout_logs").select("workout_id, performed_on").eq("client_id", p.client_id).eq("completed", true).order("performed_on", { ascending: false }).limit(50);
    const done = new Set((logs ?? []).map((l) => l.workout_id));
    const todo = (ws ?? []).find((w) => !done.has(w.id));
    const en = (await langOf(p.client_id)) === "en";
    if (todo) {
      sessions += await sendTo([p.client_id], {
        title: en ? "Today's workout 💪" : "Séance du jour 💪",
        body: en ? todo.title + " is waiting for you today. You've got this!" : todo.title + " t'attend aujourd'hui. Tu vas assurer !",
        url: "/seance?w=" + todo.id,
        tag: "seance-" + iso,
      });
      continue;
    }
    // Relance si aucune séance depuis 4 jours (au plus une fois tous les 4 jours)
    const last = logs?.[0]?.performed_on ? new Date(logs[0].performed_on + "T00:00:00Z") : start;
    const idle = Math.floor((today.getTime() - last.getTime()) / 86400000);
    if (idle >= 4) {
      const { data: prof } = await admin.from("profiles").select("full_name, last_nudge_at").eq("id", p.client_id).single();
      const lastNudge = prof?.last_nudge_at ? new Date(prof.last_nudge_at) : null;
      if (!lastNudge || today.getTime() - lastNudge.getTime() >= 4 * 86400000) {
        const first = (prof?.full_name ?? "").split(" ")[0];
        nudges += await sendTo([p.client_id], {
          title: en ? "Keeping the rhythm?" : "On garde le rythme ?",
          body: en
            ? (first ? first + ", y" : "Y") + "our next workout is waiting for you. Even 20 minutes counts!"
            : (first ? first + ", " : "") + "ta prochaine séance n'attend que toi. Même 20 minutes, ça compte !",
          url: "/",
          tag: "relance",
        });
        await admin.from("profiles").update({ last_nudge_at: new Date().toISOString() }).eq("id", p.client_id);
      }
    }
  }
  // Rappels de mesures (poids et mensurations) selon la fréquence fixée par le coach
  let measures = 0;
  const DAYS: Record<string, number> = { weekly: 7, biweekly: 14, monthly: 30 };
  const { data: mclients } = await admin.from("profiles").select("id, full_name, measure_frequency, measure_tape").eq("role", "client").neq("measure_frequency", "none");
  for (const c of mclients ?? []) {
    const every = DAYS[c.measure_frequency as string];
    if (!every) continue;
    const { data: lastM } = await admin.from("self_measurements").select("measured_on").eq("client_id", c.id).order("measured_on", { ascending: false }).limit(1);
    const lastDate = lastM?.[0]?.measured_on ? new Date(lastM[0].measured_on + "T00:00:00Z") : null;
    const elapsed = lastDate ? Math.floor((today.getTime() - lastDate.getTime()) / 86400000) : every;
    const late = elapsed - every;
    // Le jour J, puis tous les 3 jours tant que les mesures ne sont pas saisies
    if (late < 0 || late % 3 !== 0) continue;
    const en = (await langOf(c.id)) === "en";
    const first = (c.full_name ?? "").split(" ")[0];
    measures += await sendTo([c.id], {
      title: en ? "Time for your measurements 📏" : "C'est le jour de tes mesures 📏",
      body: en
        ? (first ? first + ", w" : "W") + (c.measure_tape ? "eigh yourself and take your measurements, it only takes 2 minutes." : "eigh yourself this morning, it only takes a minute.")
        : (first ? first + ", " : "") + (c.measure_tape ? "pèse-toi et prends tes mensurations, ça prend 2 minutes." : "pèse-toi ce matin, ça prend une minute."),
      url: "/progres",
      tag: "mesures-" + iso,
    });
  }
  return { sessions, nudges, measures };
}

async function onMessage(messageId: string) {
  const { data: m } = await admin.from("messages").select("client_id, sender_id, kind, body").eq("id", messageId).single();
  if (!m) return 0;
  const { data: sender } = await admin.from("profiles").select("full_name, role").eq("id", m.sender_id).single();
  const previewIn = (en: boolean) =>
    m.kind === "text" ? (m.body ?? "").slice(0, 120)
      : (en
        ? ({ image: "📷 Photo", video: "🎬 Video", audio: "🎙 Voice message", pdf: "📄 Document" } as Record<string, string>)
        : ({ image: "📷 Photo", video: "🎬 Vidéo", audio: "🎙 Message vocal", pdf: "📄 Document" } as Record<string, string>))[m.kind] ?? (en ? "New message" : "Nouveau message");
  if (sender?.role === "coach") {
    const en = (await langOf(m.client_id)) === "en";
    return await sendTo([m.client_id], { title: en ? "Message from your coach" : "Message de ton coach", body: previewIn(en), url: "/messages", tag: "msg" });
  }
  const preview = previewIn(false);
  const { data: coaches } = await admin.from("profiles").select("id").eq("role", "coach");
  return await sendTo((coaches ?? []).map((c) => c.id), {
    title: "Message de " + (sender?.full_name ?? "un client"),
    body: preview,
    url: "/chat/" + m.client_id,
    tag: "msg-" + m.client_id,
  });
}

function slotText(st: string, location: string, en: boolean) {
  const d = new Date(st);
  const date = d.toLocaleDateString(en ? "en-GB" : "fr-CH", { weekday: "short", day: "numeric", month: "short", timeZone: "Europe/Zurich" });
  const time = d.toLocaleTimeString(en ? "en-GB" : "fr-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
  const loc = en && location === "En ligne" ? "Online" : location;
  return `${date} · ${time} · ${loc}`;
}

async function onBooking(bookingId: string, event: string) {
  const { data: b } = await admin.from("bookings").select("client_id, status, slots(starts_at, location)").eq("id", bookingId).single();
  if (!b) return 0;
  const slot = (b as unknown as { slots: { starts_at: string; location: string } }).slots;
  if (event === "new" || event === "cancelled") {
    const { data: prof } = await admin.from("profiles").select("full_name, email").eq("id", b.client_id).single();
    const name = prof?.full_name ?? prof?.email ?? "Un client";
    const { data: coaches } = await admin.from("profiles").select("id").eq("role", "coach");
    return await sendTo((coaches ?? []).map((c) => c.id), {
      title: event === "new" ? (b.status === "confirmed" ? "Nouvelle réservation ✅" : "Nouvelle demande de réservation") : "Réservation annulée",
      body: name + " · " + slotText(slot.starts_at, slot.location, false),
      url: "/reserver",
      tag: "booking-" + bookingId,
    });
  }
  if (event === "confirmed" || event === "declined") {
    const en = (await langOf(b.client_id)) === "en";
    const ok = event === "confirmed";
    return await sendTo([b.client_id], {
      title: ok ? (en ? "Session confirmed ✅" : "Séance confirmée ✅") : (en ? "Time slot unavailable" : "Créneau indisponible"),
      body: ok
        ? slotText(slot.starts_at, slot.location, en) + (en ? " — see you there!" : " — à bientôt au studio !")
        : slotText(slot.starts_at, slot.location, en) + (en ? " — choose another slot in the app." : " — choisis un autre créneau dans l'app."),
      url: "/reserver",
      tag: "booking-" + bookingId,
    });
  }
  return 0;
}

const ACT: Record<string, [string, string]> = {
  yoga: ["Yoga", "Yoga"],
  pilates: ["Pilates", "Pilates"],
  functional: ["Functional training", "Functional training"],
  pt: ["Personal training", "Personal training"],
};

// Rappel la veille : chaque client reçoit ses séances du lendemain, le coach reçoit le résumé.
async function eve() {
  const { iso } = zurichToday();
  const d = new Date(iso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  const tomorrow = d.toISOString().slice(0, 10);
  // fenêtre large (UTC) puis filtre sur la date suisse
  const from = new Date(tomorrow + "T00:00:00Z"); from.setUTCHours(from.getUTCHours() - 3);
  const to = new Date(tomorrow + "T23:59:59Z"); to.setUTCHours(to.getUTCHours() + 3);
  const { data } = await admin
    .from("bookings")
    .select("client_id, status, slots!inner(starts_at, location, activity)")
    .in("status", ["confirmed", "pending"])
    .gte("slots.starts_at", from.toISOString())
    .lte("slots.starts_at", to.toISOString());
  const zDay = (st: string) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date(st));
  const rows = (data ?? []).map((r) => ({ client_id: r.client_id as string, slot: (r as unknown as { slots: { starts_at: string; location: string; activity: string | null } }).slots }))
    .filter((r) => zDay(r.slot.starts_at) === tomorrow)
    .sort((a, b) => (a.slot.starts_at < b.slot.starts_at ? -1 : 1));
  const byClient = new Map<string, typeof rows>();
  for (const r of rows) byClient.set(r.client_id, [...(byClient.get(r.client_id) ?? []), r]);
  let sent = 0;
  for (const [cid, list] of byClient) {
    const en = (await langOf(cid)) === "en";
    const lines = list.map((r) => {
      const time = new Date(r.slot.starts_at).toLocaleTimeString(en ? "en-GB" : "fr-CH", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Zurich" });
      const act = ACT[r.slot.activity ?? "pt"]?.[en ? 1 : 0] ?? "Session";
      const loc = r.slot.location === "En ligne" && en ? "Online" : r.slot.location === "Visio, Nations ou Versoix" && en ? "Video call, Nations or Versoix" : r.slot.location;
      return `${act} · ${time} · ${loc}`;
    });
    sent += await sendTo([cid], {
      title: en ? "See you tomorrow 💪" : "À demain 💪",
      body: lines.join("\n") + (en ? "\nCan't make it? Cancel in the app." : "\nUn empêchement ? Annule dans l'app."),
      url: "/reserver",
      tag: "eve-" + tomorrow,
    });
  }
  if (rows.length) {
    const { data: coaches } = await admin.from("profiles").select("id").eq("role", "coach");
    await sendTo((coaches ?? []).map((c) => c.id), {
      title: "Demain : " + rows.length + " réservation" + (rows.length > 1 ? "s" : ""),
      body: byClient.size + " client" + (byClient.size > 1 ? "s" : "") + " inscrit" + (byClient.size > 1 ? "s" : "") + ". Détail dans l'agenda.",
      url: "/reserver",
      tag: "eve-coach-" + tomorrow,
    });
  }
  return { tomorrow, bookings: rows.length, sent };
}

// Liste d'attente : une place s'est libérée et le client a été inscrit automatiquement.
async function onWaitlist(bookingId: string) {
  const { data: b } = await admin.from("bookings").select("client_id, slots(starts_at, location)").eq("id", bookingId).single();
  if (!b) return 0;
  const slot = (b as unknown as { slots: { starts_at: string; location: string } }).slots;
  const en = (await langOf(b.client_id)) === "en";
  return await sendTo([b.client_id], {
    title: en ? "A spot opened up — you're in! 🎉" : "Une place s'est libérée, tu es inscrit(e) ! 🎉",
    body: slotText(slot.starts_at, slot.location, en) + (en ? " — 1 session was used from your card." : " — 1 séance a été débitée de ta carte."),
    url: "/reserver",
    tag: "booking-" + bookingId,
  });
}

/**
 * Rappel du soir : « note ce que tu as bu ». Part avant 20:00 heure de Geneve.
 *
 * N'ECRIT QU'A CEUX QUI N'ONT RIEN NOTE. Un rappel envoye a quelqu'un qui a deja saisi
 * ses 2,5 L n'est pas neutre : c'est ce qui apprend aux gens a ignorer les notifications
 * de l'app, et apres ca les vraies passent aussi a la trappe.
 */
async function water() {
  const { iso } = zurichToday();
  const CIBLE_ML = 2500;
  const { data: clients } = await admin.from("profiles").select("id").eq("role", "client");
  const { data: logs } = await admin.from("daily_logs").select("client_id, water_ml").eq("day", iso);
  const bu = new Map((logs ?? []).map((l) => [l.client_id, l.water_ml ?? 0]));
  let sent = 0;
  let cibles = 0;
  for (const c of clients ?? []) {
    const ml = bu.get(c.id) ?? 0;
    // LE FILTRE EST LA CIBLE, PAS LA SAISIE, et c'est une correction du 16.12. Tant que
    // le rappel partait une fois par jour, « n'a rien note » suffisait. A quatre passages
    // il devient absurde : un client qui boit 0,5 L a 8 h et le note ne recevrait plus
    // rien de la journee, alors que c'est exactement lui qu'il faut relancer a midi.
    // Celui qui a atteint ses 2,5 L n'est plus relance du tout — c'est ce qui empeche les
    // quatre rappels de devenir du bruit, et le bruit est ce qui apprend aux gens a
    // ignorer les notifications de l'app.
    if (ml >= CIBLE_ML) continue;
    cibles++;
    const en = (await langOf(c.id)) === "en";
    const litres = (v: number) => (v / 1000).toLocaleString(en ? "en-GB" : "fr-CH", { maximumFractionDigits: 1 });
    sent += await sendTo([c.id], {
      // Le message ENCOURAGE et rappelle la cible, il ne reclame pas une saisie : Eric
      // veut que ses clients boivent, pas qu'ils remplissent un formulaire.
      title: en ? "Your water today 💧" : "Ton eau aujourd'hui 💧",
      // L'ETAT D'AVANCEMENT EST DANS LE MESSAGE. Avec quatre rappels identiques, le
      // deuxieme n'apprend rien de plus que le premier et on arrete de les lire. « Tu en
      // es a 0,8 L sur 2,5 » donne une raison de rouvrir l'app a 16 h qu'on n'avait pas a
      // 8 h. Le reste a boire est calcule plutot que laisse au client.
      body:
        ml === 0
          ? en
            ? "2.5 L today. Log what you drink as you go."
            : "Objectif 2,5 L aujourd'hui. Note ce que tu bois, au fur et à mesure."
          : en
            ? `You're at ${litres(ml)} L of 2.5. ${litres(CIBLE_ML - ml)} L to go.`
            : `Tu en es à ${litres(ml)} L sur 2,5. Il te reste ${litres(CIBLE_ML - ml)} L.`,
      url: "/",
      // Le meme tag toute la journee : chaque rappel REMPLACE le precedent sur l'ecran du
      // client au lieu de s'empiler. Quatre notifications d'eau en pile, c'est la pile
      // qu'on balaie sans lire.
      tag: "eau-" + iso,
    });
  }
  return { sent, cibles };
}

/**
 * Rappel du matin : « note ta nuit ». Part avant midi heure de Geneve.
 *
 * Le jour vise est AUJOURD'HUI, pas hier : DailyTracker ecrit la nuit dans la ligne du
 * jour ou l'on se reveille. Viser la veille enverrait le rappel pour une nuit deja
 * notee, et laisserait celle de cette nuit sans rappel.
 */
async function sleep() {
  const { iso } = zurichToday();
  const CIBLE_H = 7;
  const { data: clients } = await admin.from("profiles").select("id").eq("role", "client");
  const { data: logs } = await admin.from("daily_logs").select("client_id, sleep_hours").eq("day", iso);
  const notee = new Map(
    (logs ?? []).filter((l) => l.sleep_hours != null).map((l) => [l.client_id, Number(l.sleep_hours)]),
  );
  let sent = 0;
  for (const c of clients ?? []) {
    const h = notee.get(c.id);
    const en = (await langOf(c.id)) === "en";
    const nb = (v: number) => v.toLocaleString(en ? "en-GB" : "fr-CH", { maximumFractionDigits: 1 });
    // DEUX TEXTES SELON L'ETAT, choisi par Eric le 16.12 en deplacant ce rappel du matin
    // au soir. Le deplacement casse le message d'origine : a 10 h « note ta nuit » parlait
    // de la nuit qu'on venait de passer, a 19 h cette nuit-la n'a pas encore eu lieu.
    // Celui qui n'a pas saisi se voit demander la nuit d'HIER (la ligne du jour : le
    // DailyTracker ecrit la nuit dans le jour ou l'on se reveille) ; celui qui a saisi
    // recoit la consigne des 7 h pour la nuit qui vient. Un seul envoi dans les deux cas.
    const payload = h == null
      ? {
          title: en ? "Last night 😴" : "Ta nuit d'hier 😴",
          body: en
            ? "It isn't logged yet. And aim for 7 hours tonight."
            : "Elle n'est pas encore notée. Et vise 7 h minimum cette nuit.",
        }
      : h >= CIBLE_H
        ? {
            title: en ? "Good night 😴" : "Bonne nuit 😴",
            // « cible atteinte » plutot que « au-dessus de la cible » : le trait d'union
            // casse le mot en « au- / dessus » sur un ecran etroit, deja rencontre le 15.12.
            body: en
              ? `Last night: ${nb(h)} h, target met. Keep the rhythm.`
              : `Nuit dernière : ${nb(h)} h, cible atteinte. Garde le rythme.`,
          }
        : {
            title: en ? "Good night 😴" : "Bonne nuit 😴",
            body: en
              ? `Last night: ${nb(h)} h. Aim for 7 hours minimum tonight.`
              : `Nuit dernière : ${nb(h)} h. Vise 7 h minimum cette nuit.`,
          };
    sent += await sendTo([c.id], {
      ...payload,
      url: "/",
      // Un seul tag par jour : le rappel de 21 h REMPLACE celui de 19 h sur l'ecran. Il le
      // remplace d'ailleurs par un texte a jour, puisque l'etat est relu a chaque passage —
      // quelqu'un qui saisit sa nuit entre les deux ne recoit pas deux fois la meme demande.
      tag: "sommeil-" + iso,
    });
  }
  return { sent, clients: clients?.length ?? 0, notees: notee.size };
}

/**
 * Un cours collectif annule faute d'inscrits. Le client est prevenu dans SA langue, et le
 * message dit explicitement que la seance lui est rendue : sans cette phrase, le premier
 * reflexe est de croire qu'on a perdu une seance, et le second d'ecrire a Eric.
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

/** Le recapitulatif pour Eric : combien de cours la regle vient d'annuler. */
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const body = await req.json().catch(() => ({}));
  const type = body.type as string;

  if (type === "vapid") {
    await server();
    return json({ publicKey });
  }

  // Appels internes (déclencheur base de données / planification)
  if (
    type === "message" || type === "daily" || type === "booking" || type === "eve" || type === "waitlist" ||
    type === "water" || type === "sleep" || type === "slot_cancelled" || type === "auto_cancel_report"
  ) {
    const k = await secret("internal_key");
    if (!k || req.headers.get("x-hmt-secret") !== k) return json({ error: "forbidden" }, 403);
    if (type === "message") return json({ sent: await onMessage(String(body.message_id)) });
    if (type === "booking") return json({ sent: await onBooking(String(body.booking_id), String(body.event)) });
    if (type === "eve") return json(await eve());
    if (type === "waitlist") return json({ sent: await onWaitlist(String(body.booking_id)) });
    if (type === "water") return json(await water());
    if (type === "sleep") return json(await sleep());
    if (type === "slot_cancelled") return json({ sent: await onSlotCancelled(String(body.booking_id)) });
    if (type === "auto_cancel_report") return json({ sent: await onAutoCancelReport(Number(body.count)) });
    return json(await daily());
  }

  // Appels de l'app : utilisateur connecté
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: "not_authenticated" }, 401);

  if (type === "subscribe") {
    const sub = body.subscription;
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return json({ error: "invalid_subscription" }, 400);
    const { error } = await admin
      .from("push_tokens")
      .upsert({ user_id: who.user.id, token: JSON.stringify(sub), platform: String(body.platform ?? "web") }, { onConflict: "token" });
    if (error) return json({ error: "save_failed" }, 500);
    return json({ ok: true });
  }
  if (type === "test") {
    const en = (await langOf(who.user.id)) === "en";
    const n = await sendTo([who.user.id], en
      ? { title: "Reminders on ✅", body: "You'll get your daily workouts and messages from your coach here.", url: "/" }
      : { title: "Rappels activés ✅", body: "Tu recevras ici tes séances du jour et les messages de ton coach.", url: "/" });
    return json({ sent: n });
  }
  return json({ error: "unknown_type" }, 400);
});
