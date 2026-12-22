// HMT Coaching — estimation des calories d'un plat à partir de sa photo.
//
// Le client photographie son assiette, l'app dépose l'image dans le bucket
// `meal-photos`, puis appelle cette fonction avec son chemin. La fonction
// télécharge l'image AVEC LES DROITS DU CLIENT (donc sous RLS : un client ne peut
// faire analyser que ses propres photos, même en forgeant la requête), la soumet à
// Claude, et renvoie une estimation que l'app affiche avant de la journaliser.
//
// Choix acté par Eric le 21.12 : les kcal et les macros viennent du MODÈLE, pas de
// la base OSAV. Les aliments reconnus et leurs grammages sont renvoyés quand même,
// pour que le client voie d'où sort le chiffre et puisse le corriger. Ils ne
// servent à aucun calcul ici.
//
// La clé de service ne sert QU'À inscrire l'analyse dans `photo_analyses`, parce
// qu'un client ne doit pas pouvoir effacer son propre compteur. Tout le reste —
// téléchargement de la photo, lecture du quota — passe par les droits du client.
//
// Le secret ANTHROPIC_API_KEY vit dans les secrets de la fonction, jamais côté
// navigateur :
//   npx supabase secrets set ANTHROPIC_API_KEY=... --project-ref mspohtleqhhgfscosobf
import { createClient } from "npm:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk@1";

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

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

function publicKey(): string {
  try {
    const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
    if (raw) {
      const keys = JSON.parse(raw);
      const k = keys.default ?? Object.values(keys)[0];
      if (k) return k as string;
    }
  } catch { /* ignore */ }
  return Deno.env.get("SUPABASE_ANON_KEY") ?? "";
}

const MIMES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic",
};

// btoa() sur une chaîne construite d'un coup fait sauter la pile au-delà de
// ~100 ko. Une photo réduite en pèse 200 à 400 : on encode par tranches.
function base64(bytes: Uint8Array): string {
  let s = "";
  const pas = 0x8000;
  for (let i = 0; i < bytes.length; i += pas) {
    s += String.fromCharCode(...bytes.subarray(i, i + pas));
  }
  return btoa(s);
}

const SCHEMA = {
  type: "object",
  properties: {
    est_un_plat: { type: "boolean" },
    plat: { type: "string" },
    aliments: {
      type: "array",
      items: {
        type: "object",
        properties: { nom: { type: "string" }, grammes: { type: "number" } },
        required: ["nom", "grammes"],
        additionalProperties: false,
      },
    },
    kcal: { type: "number" },
    proteines_g: { type: "number" },
    glucides_g: { type: "number" },
    lipides_g: { type: "number" },
    confiance: { type: "string", enum: ["haute", "moyenne", "basse"] },
    remarque: { type: "string" },
  },
  required: [
    "est_un_plat", "plat", "aliments", "kcal",
    "proteines_g", "glucides_g", "lipides_g", "confiance", "remarque",
  ],
  additionalProperties: false,
} as const;

const CONSIGNE = `Tu estimes la valeur nutritionnelle d'un repas à partir de sa photo, pour l'application de coaching de Health & Mobility Training, à Genève. Le client photographie son assiette avant de manger et veut savoir ce qu'elle représente.

Travaille en unités suisses (grammes, kilocalories).

Marche à suivre :
1. Nomme le plat en quelques mots, comme le ferait quelqu'un qui le décrit à table. Pas de nom de recette inventé.
2. Liste les aliments que tu reconnais, chacun avec son poids estimé en grammes. Sers-toi des repères visibles — diamètre de l'assiette, couverts, verre — pour juger les portions. Une assiette plate domestique fait 26 à 28 cm.
3. Donne les kilocalories et les trois macronutriments du plat ENTIER tel qu'il est photographié, pas pour 100 g.
4. Tiens compte de la cuisson et de ce qui ne se voit pas : une huile de cuisson, un beurre, une sauce crémeuse, une panure. Les oublier est l'erreur la plus fréquente et elle va toujours dans le même sens, celui de sous-estimer.
5. `confiance` : "haute" si les aliments et les portions sont nets, "moyenne" si un doute porte sur une quantité ou un mode de cuisson, "basse" si le plat est mélangé, mal éclairé, partiellement hors cadre, ou si tu devines plus que tu ne vois.
6. `remarque` : une phrase, pour le client, sur ce dont tu n'es pas sûr et qui changerait le chiffre. Vide si tout est net. Ne t'excuse pas, ne répète pas le nom du plat.

Si la photo ne montre pas de nourriture : `est_un_plat` à false, tous les nombres à 0, listes vides, et `remarque` qui dit ce que tu vois à la place.

Cette estimation ne sera jamais parfaite et personne ne l'attend. Vise le bon ordre de grandeur plutôt que le faux précis : mieux vaut une fourchette honnête signalée en confiance "moyenne" qu'un chiffre net sorti d'une supposition.`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const cle = Deno.env.get("ANTHROPIC_API_KEY");
  if (!cle) return json({ error: "cle_absente" }, 503);

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "not_authenticated" }, 401);

  // Le téléchargement de la photo et la lecture du quota passent par les droits du
  // client connecté. Surtout pas la clé de service pour le bucket : une fonction qui
  // le lirait en admin analyserait la photo de n'importe qui sur simple chemin.
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, publicKey(), {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who } = await sb.auth.getUser(token);
  if (!who?.user) return json({ error: "not_authenticated" }, 401);

  const { path, langue } = await req.json().catch(() => ({ path: "", langue: "fr" }));
  if (typeof path !== "string" || !path) return json({ error: "missing_path" }, 400);
  if (path.split("/")[0] !== who.user.id) return json({ error: "forbidden" }, 403);

  const ext = (path.split(".").pop() ?? "").toLowerCase();
  const mime = MIMES[ext];
  if (!mime) return json({ error: "format_non_supporte" }, 400);

  // Le quota avant l'appel au modèle : c'est l'appel qui coûte.
  const { data: restantes, error: qErr } = await sb.rpc("photos_restantes");
  if (qErr) return json({ error: "quota_illisible", detail: qErr.message }, 500);
  if ((restantes ?? 0) <= 0) return json({ error: "quota_atteint" }, 429);

  const { data: fichier, error: dlErr } = await sb.storage.from("meal-photos").download(path);
  if (dlErr || !fichier) return json({ error: "download_failed" }, 404);

  const octets = new Uint8Array(await fichier.arrayBuffer());
  if (octets.length === 0) return json({ error: "photo_vide" }, 400);

  // L'analyse s'inscrit AVANT d'être passée, pas après, et pas au moment où le client
  // enregistre son repas : il peut très bien ne jamais l'enregistrer. Si le modèle
  // échoue ensuite, le client aura perdu une photo de son quota sur quinze — préférable
  // à une porte ouverte où annuler ne coûte rien et où tout se paie quand même.
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, adminKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: cErr } = await admin.from("photo_analyses").insert({ client_id: who.user.id });
  if (cErr) {
    console.error("compteur", cErr);
    return json({ error: "compteur_indisponible" }, 500);
  }

  const client = new Anthropic({ apiKey: cle });
  const requete = {
    model: "claude-opus-5-5",
    max_tokens: 2000,
    // Le nom du plat, les noms d'aliments et la remarque sont écrits par le modèle :
    // le dictionnaire `lib/en.ts` ne les verra jamais passer. Ils doivent donc sortir
    // déjà dans la langue de l'app, sinon un client anglophone lit « Saumon grillé,
    // riz et brocoli » au milieu d'une interface anglaise.
    system: CONSIGNE + (langue === "en"
      ? "\n\nÉcris `plat`, les noms d'aliments et `remarque` EN ANGLAIS."
      : "\n\nÉcris `plat`, les noms d'aliments et `remarque` en français."),
    output_config: {
      effort: "medium" as const,
      format: { type: "json_schema" as const, schema: SCHEMA },
    },
    messages: [
      {
        role: "user" as const,
        content: [
          { type: "image" as const, source: { type: "base64" as const, media_type: mime, data: base64(octets) } },
          { type: "text" as const, text: "Estime la valeur nutritionnelle de ce plat." },
        ],
      },
    ],
  };

  let reponse;
  try {
    // Repli serveur : si un classificateur de sécurité décline la requête, l'API
    // rejoue la même demande sur un autre modèle dans le même appel. Le `catch`
    // qui suit couvre le cas où cette combinaison bêta serait refusée : on
    // refait l'appel sans elle plutôt que de rendre la fonction inutilisable.
    reponse = await client.beta.messages.create({
      ...requete,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    } as never);
  } catch (e) {
    if (e instanceof Anthropic.BadRequestError) {
      console.warn("repli serveur refuse, nouvel essai sans lui", e.message);
      try {
        reponse = await client.messages.create(requete as never);
      } catch (e2) {
        console.error("appel modele", e2);
        return json({ error: "analyse_impossible" }, 502);
      }
    } else if (e instanceof Anthropic.RateLimitError) {
      return json({ error: "trop_de_demandes" }, 429);
    } else {
      console.error("appel modele", e);
      return json({ error: "analyse_impossible" }, 502);
    }
  }

  const r = reponse as { stop_reason?: string; content?: { type: string; text?: string }[] };
  if (r.stop_reason === "refusal") return json({ error: "refus" }, 422);
  if (r.stop_reason === "max_tokens") return json({ error: "reponse_tronquee" }, 502);

  const texte = (r.content ?? []).find((b) => b.type === "text")?.text;
  if (!texte) return json({ error: "reponse_vide" }, 502);

  let lu: Record<string, unknown>;
  try {
    lu = JSON.parse(texte);
  } catch {
    console.error("json illisible", texte.slice(0, 500));
    return json({ error: "reponse_illisible" }, 502);
  }

  return json({ ok: true, estimation: lu, restantes: Math.max(0, (restantes ?? 1) - 1) });
});
