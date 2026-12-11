// HMT Coaching — lecture d'un bilan Biody Manager (PDF) déposé par le coach
import { createClient } from "npm:@supabase/supabase-js@2";
import { extractText, getDocumentProxy } from "npm:unpdf@1";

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

// Lecture d'un bilan Biody Manager (texte extrait du PDF) et calcul des objectifs nutritionnels.
// Ce fichier est partagé : il est aussi copié dans la fonction Supabase « parse-biody ».

type BiodyValues = {
  age: number | null;
  height_cm: number | null;
  weight_kg: number | null;
  measured_on: string | null; // AAAA-MM-JJ
  bmi: number | null;
  activity: string | null;
  bmr_kcal: number | null; // métabolisme de base
  tdee_kcal: number | null; // dépense énergétique
  intake_min_kcal: number | null; // apport conseillé inf
  intake_max_kcal: number | null; // apport conseillé sup
  fat_pct: number | null;
  fat_ref_pct: number | null; // valeur de référence (saine) Biody
  fat_kg: number | null;
  muscle_kg: number | null; // masse musculaire squelettique
  muscle_ref_kg: number | null;
  water_l: number | null;
  fat_free_kg: number | null; // calculé : poids − masse grasse
};

const MONTHS: Record<string, string> = {
  janvier: '01', fevrier: '02', février: '02', mars: '03', avril: '04', mai: '05', juin: '06',
  juillet: '07', aout: '08', août: '08', septembre: '09', octobre: '10', novembre: '11', decembre: '12', décembre: '12',
};

/** « 1,656 » → 1656 ; « 9.41 » → 9.41 ; « 57,5 » → 57.5 */
function num(s: string | undefined | null): number | null {
  if (s == null) return null;
  let t = s.trim();
  t = t.replace(/,(?=\d{3}(?!\d))/g, ''); // séparateur de milliers
  t = t.replace(',', '.');
  const v = Number(t);
  return Number.isFinite(v) ? v : null;
}

function section(text: string, heading: RegExp, length = 420): string {
  const m = text.match(heading);
  if (!m || m.index == null) return '';
  return text.slice(m.index, m.index + length);
}

function value(sec: string, label: string): number | null {
  const m = sec.match(new RegExp(label + '\\s+(-?[\\d.,]+)', 'i'));
  return m ? num(m[1]) : null;
}

function parseBiody(text: string): BiodyValues {
  const t = text.replace(/ /g, ' ');
  const head = t.match(/(\d+)\s*ans\s*-\s*(\d+)\s*cm\s*-\s*([\d.,]+)\s*kg\s*-\s*Mesure du\s*(\d{1,2})\s+([a-zéèûô]+)\s+(\d{4})/i);
  let measured_on: string | null = null;
  if (head) {
    const mm = MONTHS[head[5].toLowerCase()];
    if (mm) measured_on = head[6] + '-' + mm + '-' + head[4].padStart(2, '0');
  }

  const bmr = section(t, /M[ÉE]TABOLISME DE BASE/i);
  const de = section(t, /D[ÉE]PENSE [ÉE]NERG[ÉE]TIQUE/i);
  const fat = section(t, /MASSE GRASSE [ÀA] HYDRATATION/i);
  const muscle = section(t, /MASSE MUSCULAIRE\s+SQUELETTIQUE\s+Valeur/i);
  const water = section(t, /EAU TOTALE\s+Valeur/i);

  const weight = head ? num(head[3]) : null;
  const fatKgMatch = fat.match(/Masse grasse\s+(-?[\d.,]+)\s*kg/i);
  const fat_kg = fatKgMatch ? num(fatKgMatch[1]) : null;
  const fat_pct = value(fat, 'Valeur Calcul[ée]e');

  const v: BiodyValues = {
    age: head ? num(head[1]) : null,
    height_cm: head ? num(head[2]) : null,
    weight_kg: weight,
    measured_on,
    bmi: num(t.match(/kg\/m²\s*:\s*([\d.,]+)/i)?.[1]),
    activity: t.match(/NIVEAU D'ACTIVIT[ÉE]\s*:\s*([A-ZÉÈ]+(?: [A-ZÉÈ]+)?)/)?.[1]?.trim() ?? null,
    bmr_kcal: value(bmr, 'Valeur Calcul[ée]e'),
    tdee_kcal: value(de, 'Valeur Calcul[ée]e'),
    intake_min_kcal: value(de, 'Apport Conseill[ée] Inf'),
    intake_max_kcal: value(de, 'Apport Conseill[ée] Sup'),
    fat_pct,
    fat_ref_pct: value(fat, 'R[ée]f[ée]rence Estim[ée]e'),
    fat_kg: fat_kg ?? (weight != null && fat_pct != null ? +(weight * fat_pct / 100).toFixed(2) : null),
    muscle_kg: value(muscle, 'Valeur Calcul[ée]e'),
    muscle_ref_kg: value(muscle, 'R[ée]f[ée]rence Estim[ée]e'),
    water_l: value(water, 'Valeur Calcul[ée]e'),
    fat_free_kg: null,
  };
  if (v.weight_kg != null && v.fat_kg != null) v.fat_free_kg = +(v.weight_kg - v.fat_kg).toFixed(2);
  return v;
}

type Goal = 'loss' | 'maintain' | 'gain';

type MacroTargets = {
  kcal: number;
  protein_g: number;
  fat_g: number;
  carbs_g: number;
  healthy_weight_kg: number | null; // poids correspondant au % de masse grasse de référence
  notes: string[];
  energy: Energy;
};

// --- Copie conforme de lib/biody.ts : les deux doivent rester identiques. ---

/** Katch-McArdle : 370 + 21,6 × masse maigre mesurée. Voir lib/biody.ts pour le pourquoi. */
function bmrFromLeanMass(fatFreeKg: number): number {
  return Math.round(370 + 21.6 * fatFreeKg);
}

const ACTIVITY_FACTORS: { match: RegExp; factor: number; label: string }[] = [
  // L'ordre compte : « TRES FORT » doit être reconnu avant « FORT ».
  // Le Biody écrit son niveau en capitales (« NIVEAU D'ACTIVITÉ : FORT »), ce que la
  // première version de cette table ne prévoyait pas : elle ne connaissait que le
  // vocabulaire des formules (« intense », « modérée »), jamais celui de l'appareil.
  { match: /tr[èe]s\s*(intense|[ée]lev|fort)/i, factor: 1.725, label: "très intense" },
  { match: /intense|[ée]lev|\bfort\b/i, factor: 1.55, label: "intense" },
  { match: /mod[ée]r|\bmoyen/i, factor: 1.375, label: "modérée" },
  { match: /l[ée]g[èe]r|faible|basse/i, factor: 1.2, label: "légère" },
  { match: /s[ée]dentaire|aucune|\bnul/i, factor: 1.1, label: "sédentaire" },
];

function activityFactor(activity: string | null): { factor: number; label: string; connu: boolean } {
  const hit = activity ? ACTIVITY_FACTORS.find((a) => a.match.test(activity)) : undefined;
  if (hit) return { factor: hit.factor, label: hit.label, connu: true };
  return { factor: 1.375, label: "modérée (par défaut)", connu: false };
}

type EnergySource = "biody" | "masse maigre" | "aucune";

type Energy = {
  bmr_kcal: number | null;
  bmr_source: EnergySource;
  bmr_lean_kcal: number | null;
  bmr_gap_pct: number | null;
  tdee_kcal: number | null;
  tdee_source: EnergySource;
  activity_label: string;
  notes: string[];
};

function computeEnergy(v: BiodyValues): Energy {
  const notes: string[] = [];
  const { factor, label, connu } = activityFactor(v.activity);
  if (v.activity && !connu) {
    notes.push(
      `Niveau d'activité « ${v.activity} » non reconnu : facteur ${factor} appliqué par défaut. ` +
        `Sans incidence tant que le bilan fournit lui-même la dépense énergétique.`,
    );
  }
  const lean = v.fat_free_kg != null && v.fat_free_kg > 0 ? bmrFromLeanMass(v.fat_free_kg) : null;

  let bmr = v.bmr_kcal ?? null;
  let bmr_source: EnergySource = bmr != null ? "biody" : "aucune";
  if (bmr == null && lean != null) {
    bmr = lean;
    bmr_source = "masse maigre";
    notes.push("Métabolisme de base absent du bilan : calculé depuis la masse maigre mesurée.");
  }

  const gap = v.bmr_kcal != null && lean != null ? Math.round(((v.bmr_kcal - lean) / lean) * 100) : null;
  if (gap != null && Math.abs(gap) >= 10) {
    notes.push(
      `Écart de ${gap > 0 ? "+" : ""}${gap} % entre le métabolisme affiché par le Biody (${v.bmr_kcal} kcal) ` +
        `et celui calculé depuis la masse maigre (${lean} kcal). À regarder avant de fixer les calories.`,
    );
  }

  let tdee = v.tdee_kcal ?? null;
  let tdee_source: EnergySource = tdee != null ? "biody" : "aucune";
  if (tdee == null && bmr != null) {
    tdee = Math.round(bmr * factor);
    tdee_source = "masse maigre";
    notes.push(`Dépense énergétique absente du bilan : métabolisme × ${factor} (activité ${label}).`);
  }

  return { bmr_kcal: bmr, bmr_source, bmr_lean_kcal: lean, bmr_gap_pct: gap, tdee_kcal: tdee, tdee_source, activity_label: label, notes };
}

/**
 * Règles HMT (modifiables par le coach avant validation) :
 * - Calories : dépense énergétique Biody (inclut le niveau d'activité), −20 % en perte de poids, +10 % en prise de masse,
 *   jamais sous le métabolisme de base. Pas de déficit pour un client mineur.
 * - Protéines : 2 g / kg de masse maigre.
 * - Lipides : 0,8 g / kg de poids, au moins 25 % des calories.
 * - Glucides : le reste.
 */
function computeTargets(v: BiodyValues, goal: Goal): MacroTargets | null {
  const energy = computeEnergy(v);
  if (!v.weight_kg || !energy.tdee_kcal) return null;
  const notes: string[] = [...energy.notes];
  let effectiveGoal = goal;
  if (v.age != null && v.age < 18 && goal === 'loss') {
    effectiveGoal = 'maintain';
    notes.push('Client mineur : pas de déficit calorique, objectif « maintien » appliqué.');
  }
  const factor = effectiveGoal === 'loss' ? 0.8 : effectiveGoal === 'gain' ? 1.1 : 1;
  let kcal = energy.tdee_kcal * factor;
  if (energy.bmr_kcal && kcal < energy.bmr_kcal) {
    kcal = energy.bmr_kcal;
    notes.push('Calories relevées au niveau du métabolisme de base.');
  }
  kcal = Math.round(kcal / 10) * 10;

  const ffm = v.fat_free_kg ?? v.weight_kg * 0.8;
  const protein_g = Math.round(ffm * 2);
  const fat_g = Math.round(Math.max(v.weight_kg * 0.8, (kcal * 0.25) / 9));
  const carbs_g = Math.max(0, Math.round((kcal - protein_g * 4 - fat_g * 9) / 4));

  const healthy_weight_kg =
    v.fat_free_kg && v.fat_ref_pct ? +(v.fat_free_kg / (1 - v.fat_ref_pct / 100)).toFixed(1) : null;

  return { kcal, protein_g, fat_g, carbs_g, healthy_weight_kg, notes, energy };
}


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "not_authenticated" }, 401);

  // Toutes les lectures se font avec les droits du coach connecté (règles RLS).
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, publicKey(), {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: who } = await sb.auth.getUser(token);
  if (!who?.user) return json({ error: "not_authenticated" }, 401);
  const { data: me } = await sb.from("profiles").select("role").eq("id", who.user.id).single();
  if (me?.role !== "coach") return json({ error: "forbidden" }, 403);

  const { path } = await req.json().catch(() => ({ path: "" }));
  if (!path) return json({ error: "missing_path" }, 400);
  const { data: file, error } = await sb.storage.from("documents").download(path);
  if (error || !file) return json({ error: "download_failed" }, 404);

  try {
    const pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()));
    const { text } = await extractText(pdf, { mergePages: true });
    const values = parseBiody(text as string);
    const ok = values.weight_kg != null && values.tdee_kcal != null;
    return json({ ok, values });
  } catch (e) {
    console.error("parse error", e);
    return json({ error: "parse_failed" }, 422);
  }
});
