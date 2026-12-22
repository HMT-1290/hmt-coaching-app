// HMT Coaching — suppression définitive d'un compte client (réservée au coach).
// Supprime les fichiers du client (bilans, pièces jointes, photos de progression, photo de
// profil), ses données (cascade) et son accès.
import { createClient } from "npm:@supabase/supabase-js@2";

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

// Tout bucket où un fichier est rangé sous `<id du client>/` doit figurer ici, sinon ses
// fichiers survivent à la suppression de son compte. `avatars` a été oublié le 09.12 le
// jour où il a été créé : une photo de visage est une donnée personnelle, et c'est
// précisément ce qu'un bucket privé est censé empêcher de traîner.
const BUCKETS = ["documents", "chat", "progress-photos", "avatars", "meal-photos"];

async function removeFolder(bucket: string, folder: string) {
  let removed = 0;
  for (let round = 0; round < 50; round++) {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 100 });
    if (error || !data?.length) break;
    const paths = data.filter((f) => f.name).map((f) => `${folder}/${f.name}`);
    if (!paths.length) break;
    const { error: rmErr } = await admin.storage.from(bucket).remove(paths);
    if (rmErr) break;
    removed += paths.length;
  }
  return removed;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: who } = await admin.auth.getUser(token);
  if (!who?.user) return json({ error: "not_authenticated" }, 401);

  const { data: me } = await admin.from("profiles").select("role").eq("id", who.user.id).single();
  if (me?.role !== "coach") return json({ error: "forbidden" }, 403);

  const body = await req.json().catch(() => ({}));
  const clientId = String(body.client_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(clientId)) return json({ error: "invalid_client" }, 400);
  if (clientId === who.user.id) return json({ error: "cannot_delete_self" }, 400);

  const { data: target } = await admin.from("profiles").select("role").eq("id", clientId).maybeSingle();
  if (target?.role === "coach") return json({ error: "cannot_delete_coach" }, 400);

  let files = 0;
  for (const b of BUCKETS) files += await removeFolder(b, clientId);

  // Les données liées au profil sont supprimées en cascade.
  const { error: pErr } = await admin.from("profiles").delete().eq("id", clientId);
  if (pErr) return json({ error: "profile_delete_failed", detail: pErr.message }, 500);
  const { error: uErr } = await admin.auth.admin.deleteUser(clientId);
  if (uErr && !/not.?found/i.test(uErr.message)) return json({ error: "auth_delete_failed", detail: uErr.message }, 500);

  return json({ ok: true, files });
});
