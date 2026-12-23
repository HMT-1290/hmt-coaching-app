// HMT Coaching — demandes de bilan laissées à la fin du Score Mobilité (page /score).
//
// Appelée SANS authentification : la page /score est statique et personne n'y est
// connecté. Déployer avec --no-verify-jwt. C'est la raison d'être de cette fonction :
// la page ne touche jamais la base, donc le rôle `anon` n'a besoin d'aucun privilège
// sur `score_leads` (voir supabase/score_leads.sql).
//
// POURQUOI ELLE ENVOIE SON PROPRE PUSH, au lieu d'appeler la fonction `push` :
// `push` n'accepte que des types connus et rejette le reste en 400. Lui en ajouter un
// imposait de modifier la fonction la plus fragile du projet — celle dont la version
// déployée diverge du dépôt, et dont une panne coupe TOUS les rappels des clients.
// Les ~45 lignes recopiées ici (server + sendTo) sont de l'infrastructure stable :
// elles lisent les mêmes clés VAPID dans `app_secrets` et les mêmes abonnements dans
// `push_tokens`. Rien d'autre n'est dupliqué, et `push` n'est pas touché.
//
// Si un jour ce fichier et `push` divergent sur l'envoi lui-même, c'est `push` qui
// fait foi : récupérer sa version déployée d'abord
// (npx supabase functions download push --project-ref mspohtleqhhgfscosobf).

import { createClient } from "npm:@supabase/supabase-js@2";
import * as webpush from "jsr:@negrel/webpush@0.5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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

// ---------------------------------------------------------------- Web Push --
let appServer: webpush.ApplicationServer | null = null;

async function server() {
  if (appServer) return appServer;
  const { data } = await admin.from("app_secrets").select("value").eq("key", "vapid_jwks").maybeSingle();
  if (!data?.value) return null; // les clés sont créées par `push` ; sans elles, pas de notification
  const vapidKeys = await webpush.importVapidKeys(JSON.parse(data.value), { extractable: false });
  appServer = await webpush.ApplicationServer.new({
    contactInformation: "mailto:contact@healthandmobilitytraining.ch",
    vapidKeys,
  });
  return appServer;
}

async function sendTo(userIds: string[], payload: { title: string; body: string; url?: string; tag?: string }) {
  if (!userIds.length) return 0;
  const srv = await server();
  if (!srv) return 0;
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

// ------------------------------------------------------------- Validation --
// Volontairement stricte sur la forme, muette sur le détail : un formulaire public
// qui explique précisément ce qu'il refuse explique aussi comment le contourner.
const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

function propre(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const body = await req.json().catch(() => ({})) as Record<string, unknown>;

  // Piège à robots : un champ que le formulaire garde vide et qu'un œil humain ne
  // voit jamais. Rempli, on répond 200 sans rien enregistrer — un robot qui reçoit
  // une erreur réessaie, un robot qui reçoit un succès passe au suivant.
  if (propre(body.site, 80)) return json({ ok: true });

  const prenom = propre(body.prenom, 80);
  const email = propre(body.email, 160).toLowerCase();
  const lang = body.lang === "en" ? "en" : "fr";
  const score = Number(body.score);

  if (prenom.length < 2) return json({ error: "prenom" }, 400);
  if (!EMAIL.test(email)) return json({ error: "email" }, 400);
  if (body.consent !== true) return json({ error: "consent" }, 400);
  if (!Number.isFinite(score) || score < 0 || score > 100) return json({ error: "score" }, 400);

  // Un même email ne peut pas déposer deux demandes dans la même heure. Ça ne tient
  // pas un robot décidé — il changera d'adresse — mais ça suffit contre le double
  // clic et contre l'envoi en boucle, et ça garde la boîte d'Eric lisible.
  const uneHeure = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin
    .from("score_leads")
    .select("id", { count: "exact", head: true })
    .eq("email", email)
    .gte("created_at", uneHeure);
  if ((count ?? 0) > 0) return json({ ok: true, deja: true });

  const { error } = await admin.from("score_leads").insert({
    prenom,
    email,
    lang,
    score: Math.round(score),
    pillars: body.pillars ?? {},
    answers: Array.isArray(body.answers) ? body.answers : [],
    consent_at: new Date().toISOString(),
  });
  if (error) {
    console.error("insert score_lead", error.message);
    return json({ error: "save_failed" }, 500);
  }

  // Eric est prévenu tout de suite. Si la notification échoue, la demande est
  // enregistrée quand même : on ne perd jamais un prospect pour un push raté.
  try {
    const { data: coaches } = await admin.from("profiles").select("id").eq("role", "coach");
    await sendTo((coaches ?? []).map((c) => c.id), {
      title: "Demande de bilan",
      body: prenom + " · " + Math.round(score) + "/100 · " + email,
      url: "/statistiques",
      tag: "score-lead",
    });
  } catch (e) {
    console.error("push score_lead", String(e));
  }

  return json({ ok: true });
});
