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
      title: event === "new" ? "Nouvelle demande de réservation" : "Réservation annulée",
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const body = await req.json().catch(() => ({}));
  const type = body.type as string;

  if (type === "vapid") {
    await server();
    return json({ publicKey });
  }

  // Appels internes (déclencheur base de données / planification)
  if (type === "message" || type === "daily" || type === "booking" || type === "eve" || type === "waitlist") {
    const k = await secret("internal_key");
    if (!k || req.headers.get("x-hmt-secret") !== k) return json({ error: "forbidden" }, 403);
    if (type === "message") return json({ sent: await onMessage(String(body.message_id)) });
    if (type === "booking") return json({ sent: await onBooking(String(body.booking_id), String(body.event)) });
    if (type === "eve") return json(await eve());
    if (type === "waitlist") return json({ sent: await onWaitlist(String(body.booking_id)) });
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
