#!/usr/bin/env python3
"""Génère program_templates_seed.sql depuis les notes du vault.

Source unique de vérité : les quatre notes de ~/HMT-Brain/02-offres/programmes/.
Le script lit les tableaux de séance, en déduit les huit modèles (quatre
programmes x deux déclinaisons) et écrit le SQL d'insertion.

Toute cellule qu'il ne sait pas lire fait échouer le script avec le fichier, la
ligne et le contenu fautif. Une note modifiée se régénère, elle ne se ressaisit
pas.

Usage :
    python3 supabase/program_templates_seed.py > supabase/program_templates_seed.sql
    python3 supabase/program_templates_seed.py --dump      # lecture humaine
    python3 supabase/program_templates_seed.py --split     # un fichier par programme

Le fichier unique fait environ 175 Ko, ce qui passe mal dans l'éditeur SQL de
Supabase. `--split` écrit quatre fichiers d'environ 45 Ko dans supabase/, un par
programme, chacun portant ses deux déclinaisons. Ils sont indépendants : ils se
passent dans n'importe quel ordre, une fois program_templates.sql exécuté.
"""

import os
import re
import sys
import uuid
import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
VAULT = os.environ.get(
    "HMT_PROGRAMMES_DIR",
    os.path.expanduser("~/HMT-Brain/02-offres/programmes"),
)
NS = uuid.UUID("6f0b1d4a-3c51-4f8e-9a2b-7d1c5e8f0a31")

BLOCKS = {
    1: (
        "Bloc 1 · récupérer l'amplitude",
        "Tempo 3-1-1 : trois secondes en excentrique, une de pause, une en concentrique. "
        "RPE 6, deux répétitions en réserve à la fin de chaque série. "
        "Gêne au maximum 3/10 pendant l'effort, retour au niveau habituel sous 24 heures.",
    ),
    2: (
        "Bloc 2 · contrôler l'amplitude",
        "Tempo 2-2-1 avec trois secondes tenues en position longue. RPE 7. "
        "Gêne au maximum 3/10 pendant l'effort, retour au niveau habituel sous 24 heures.",
    ),
    3: (
        "Bloc 3 · charger l'amplitude",
        "Tempo 2-0-1, concentrique volontairement rapide. RPE 8, une répétition en réserve. "
        "Gêne au maximum 3/10 pendant l'effort, retour au niveau habituel sous 24 heures.",
    ),
}

# Un modèle par programme : jours de la semaine et durée de chaque séance,
# dans l'ordre d'apparition des sections « ## Séance … » de la note.
PROGRAMS = [
    dict(
        file="perte-de-poids.md",
        goal="perte-de-poids",
        label="Perte de poids",
        sessions_per_week=3,
        days=[1, 3, 5],
        durations=[60, 60, 60],
    ),
    dict(
        file="prise-de-masse.md",
        goal="prise-de-masse",
        label="Prise de masse",
        sessions_per_week=4,
        days=[1, 2, 4, 5],
        durations=[70, 70, 70, 70],
    ),
    dict(
        file="maintien.md",
        goal="maintien",
        label="Maintien",
        sessions_per_week=3,
        days=[1, 3, 5],
        durations=[50, 50, 45],
    ),
    dict(
        file="preparation-physique.md",
        goal="preparation-physique",
        label="Préparation physique",
        sessions_per_week=4,
        days=[1, 2, 4, 5],
        durations=[70, 60, 70, 50],
    ),
]

# Lignes qui ne sont pas un exercice du catalogue et se traduisent à la main.
# Clé : libellé exact de la première colonne.
SPECIAL_ROWS = {
    "Circuit final, 3 tours": [
        ("Balancier kettlebell", 3, "15", "Circuit final, 3 tours"),
        ("Mountain climber", 3, "20", "Circuit final, 3 tours"),
        ("Marche rapide", 3, "1 min", "Circuit final, 3 tours"),
    ],
}
# Libellés enrichis : la cellule porte l'exercice et une précision de rôle.
RENAMED_ROWS = {
    "Vélo d'appartement, échauffement": ("Vélo d'appartement", "Échauffement"),
    "Marche rapide, retour au calme": ("Marche rapide", "Retour au calme"),
}

AUDIENCES = [("homme", "h", {"H+F", "H"}), ("femme", "f", {"H+F", "F"})]


class ParseError(Exception):
    pass


def catalogue():
    spec = importlib.util.spec_from_file_location(
        "seed_ex", os.path.join(HERE, "exercises_seed_programmes.py")
    )
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return {c[0] for c in mod.CATALOGUE}


# ---------- lecture des cellules

RE_SETS_REPS = re.compile(r"^(\d+)\s*×\s*(.+)$")
RE_SETS_ONLY = re.compile(r"^(\d+)\s*×$")
RE_REPETITIONS = re.compile(r"^(\d+)\s+répétitions?$")
RE_LEADING_NOTE = re.compile(r"^([^\d×]+?),\s*(\d+\s*×\s*.+)$")
RE_DURATION = re.compile(r"^(\d+\s*(?:min|s))\b\s*(.*)$")
RE_REST = re.compile(r"^(\d+)\s*s\b")
RE_REST_BLOCK = re.compile(r"^(\d+)\s*s,\s*(\d+)\s*s au bloc (\d)$")

ABSENT = {"non", "—", "-", ""}


def read_cell(cell, previous, where):
    """Renvoie (sets, reps, note) ou None si l'exercice est absent de ce bloc."""
    c = cell.strip()
    if c.lower() in ABSENT:
        return None
    if c.lower() == "idem":
        if previous is None:
            raise ParseError("%s : « idem » sans bloc précédent" % where)
        return previous

    note = None
    m = RE_LEADING_NOTE.match(c)
    if m:
        note, c = m.group(1).strip(), m.group(2).strip()

    m = RE_SETS_ONLY.match(c)
    if m:
        if previous is None:
            raise ParseError("%s : « %s » sans bloc précédent" % (where, cell))
        return (int(m.group(1)), previous[1], note or previous[2])

    m = RE_REPETITIONS.match(c)
    if m:
        return (int(m.group(1)), "1", note)

    m = RE_SETS_REPS.match(c)
    if m:
        sets = int(m.group(1))
        rest = m.group(2).strip()
        if ", " in rest:
            reps, extra = rest.split(", ", 1)
            note = " · ".join(x for x in (note, extra.strip()) if x)
        else:
            reps = rest
        reps = reps.strip().strip("()").strip()
        if not reps:
            raise ParseError("%s : répétitions vides dans « %s »" % (where, cell))
        return (sets, reps, note)

    m = RE_DURATION.match(c)
    if m:
        extra = m.group(2).strip()
        note = " · ".join(x for x in (note, extra) if x)
        return (1, m.group(1).strip(), note or None)

    raise ParseError("%s : cellule illisible « %s »" % (where, cell))


def read_rest(cell, where):
    """Renvoie un dict bloc -> secondes (None = pas de repos noté)."""
    c = cell.strip().lower()
    if c in {"aucun", "fin de séance", "compris ci-dessus", "", "—", "-"}:
        return {1: None, 2: None, 3: None}
    m = RE_REST_BLOCK.match(cell.strip())
    if m:
        a, b, blk = int(m.group(1)), int(m.group(2)), int(m.group(3))
        return {i: (b if i >= blk else a) for i in (1, 2, 3)}
    m = RE_REST.match(cell.strip())
    if m:
        v = int(m.group(1))
        return {1: v, 2: v, 3: v}
    raise ParseError("%s : repos illisible « %s »" % (where, cell))


# ---------- lecture d'une note

def parse_note(path):
    """Renvoie [(titre de séance, [lignes])]. Une ligne = dict."""
    lines = open(path, encoding="utf-8").read().splitlines()
    sessions = []
    current = None
    header = None
    for no, line in enumerate(lines, 1):
        if line.startswith("## Séance"):
            current = {"title": line[3:].strip(), "rows": []}
            sessions.append(current)
            header = None
            continue
        if line.startswith("## "):
            current = None
            continue
        if current is None or not line.startswith("|"):
            header = None
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if set("".join(cells)) <= set("-: "):
            continue
        if header is None:
            header = cells
            if header[0] != "Exercice":
                raise ParseError("%s:%d : tableau sans colonne Exercice" % (path, no))
            continue
        where = "%s:%d" % (os.path.basename(path), no)
        if len(cells) != len(header):
            raise ParseError("%s : %d colonnes au lieu de %d" % (where, len(cells), len(header)))
        row = dict(zip(header, cells))
        row["_where"] = where
        current["rows"].append(row)
    if not sessions:
        raise ParseError("%s : aucune section « ## Séance »" % path)
    return sessions


def build_items(row, audience_tags, cat):
    """Renvoie {bloc: [(nom, sets, reps, rest_sec, note)]} pour une ligne."""
    name = row["Exercice"]
    qui = row.get("Qui", "H+F").strip() or "H+F"
    if qui not in {"H+F", "H", "F"}:
        raise ParseError("%s : colonne Qui illisible « %s »" % (row["_where"], qui))
    if qui not in audience_tags:
        return {}

    rest = read_rest(row["Repos"], row["_where"])

    if name in SPECIAL_ROWS:
        out = {}
        for blk in (1, 2, 3):
            cell = row["Bloc %d" % blk].strip().lower()
            if cell in ABSENT:
                continue
            out[blk] = [
                (ex, sets, reps, rest[blk], note)
                for ex, sets, reps, note in SPECIAL_ROWS[name]
            ]
        return out

    extra_note = None
    if name in RENAMED_ROWS:
        name, extra_note = RENAMED_ROWS[name]

    if name not in cat:
        raise ParseError(
            "%s : « %s » absent du catalogue exercises_seed_programmes.py" % (row["_where"], name)
        )

    out = {}
    previous = None
    for blk in (1, 2, 3):
        parsed = read_cell(row["Bloc %d" % blk], previous, row["_where"])
        if parsed is None:
            continue
        previous = parsed
        sets, reps, note = parsed
        note = " · ".join(x for x in (extra_note, note) if x) or None
        out[blk] = [(name, sets, reps, rest[blk], note)]
    return out


def build_templates():
    cat = catalogue()
    templates = []
    position = 0
    for prog in PROGRAMS:
        path = os.path.join(VAULT, prog["file"])
        if not os.path.exists(path):
            raise ParseError("note introuvable : %s" % path)
        sessions = parse_note(path)
        if len(sessions) != len(prog["days"]):
            raise ParseError(
                "%s : %d séances lues, %d jours configurés"
                % (prog["file"], len(sessions), len(prog["days"]))
            )
        for audience, suffix, tags in AUDIENCES:
            position += 1
            code = "%s-%s" % (prog["goal"], suffix)
            tpl = dict(
                id=uuid.uuid5(NS, "hmt:template:" + code),
                code=code,
                title="%s · %s" % (prog["label"], audience),
                goal=prog["goal"],
                audience=audience,
                weeks=12,
                block_weeks=4,
                sessions_per_week=prog["sessions_per_week"],
                summary="12 semaines, 3 blocs de 4. %d séances par semaine. Déclinaison %s."
                % (prog["sessions_per_week"], audience),
                vault_note="02-offres/programmes/" + prog["file"],
                position=position,
                sessions=[],
            )
            for blk in (1, 2, 3):
                phase, blk_notes = BLOCKS[blk]
                for idx, sess in enumerate(sessions):
                    items = []
                    for row in sess["rows"]:
                        for name, sets, reps, rest_sec, note in build_items(row, tags, cat).get(blk, []):
                            items.append(
                                dict(
                                    position=len(items),
                                    name=name,
                                    sets=sets,
                                    reps=reps,
                                    rest_sec=rest_sec,
                                    notes=note,
                                )
                            )
                    if not items:
                        raise ParseError(
                            "%s / %s / bloc %d : séance vide" % (code, sess["title"], blk)
                        )
                    tpl["sessions"].append(
                        dict(
                            id=uuid.uuid5(NS, "hmt:session:%s:%d:%d" % (code, blk, idx)),
                            block=blk,
                            day=prog["days"][idx],
                            title=sess["title"],
                            phase=phase,
                            duration_min=prog["durations"][idx],
                            notes=blk_notes,
                            position=idx,
                            items=items,
                        )
                    )
            templates.append(tpl)
    return templates


# ---------- sorties

def q(value):
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def ex_id(name):
    return (
        "(select id from public.exercises where lower(trim(name_fr)) = %s limit 1)"
        % q(name.lower())
    )


def emit_sql(templates, part=None, out=None):
    """Écrit le SQL d'un lot de modèles. `part` = (n, total, libellé) si découpé."""

    def p(line=""):
        if out is None:
            print(line)
        else:
            out.write(line + "\n")

    names = sorted({i["name"] for t in templates for s in t["sessions"] for i in s["items"]})
    n_sessions = sum(len(t["sessions"]) for t in templates)
    n_items = sum(len(s["items"]) for t in templates for s in t["sessions"])

    if part:
        n, total, label = part
        p("-- HMT Coaching — modèles de programme, fichier %d sur %d : %s" % (n, total, label))
    else:
        p("-- HMT Coaching — les huit modèles de programme")
    p("-- Généré par supabase/program_templates_seed.py. Ne pas éditer à la main.")
    p("-- Source : ~/HMT-Brain/02-offres/programmes/ (quatre notes)")
    p("--")
    p("-- %d modèles, %d séances, %d lignes d'exercice, %d exercices distincts."
      % (len(templates), n_sessions, n_items, len(names)))
    p("--")
    p("-- Prérequis : exercises_seed_programmes.sql puis program_templates.sql.")
    if part:
        p("-- Les quatre fichiers sont indépendants : n'importe quel ordre entre eux.")
    p("-- Rejouable : chaque modèle est supprimé puis réinséré avec le même identifiant.")
    p("-- Les programmes déjà assignés à des clients ne sont pas touchés : ce sont des copies.")
    p()
    p("begin;")
    p()
    p("-- Garde-fou : refuse de tourner si un exercice utilisé ici manque en base.")
    p("do $$")
    p("declare manquants text;")
    p("begin")
    p("  select string_agg(n, ', ') into manquants from (")
    p("    select n from (values")
    p(",\n".join("      (%s)" % q(n) for n in names))
    p("    ) as v(n)")
    p("    where not exists (")
    p("      select 1 from public.exercises e where lower(trim(e.name_fr)) = lower(v.n)")
    p("    )")
    p("  ) as t;")
    p("  if manquants is not null then")
    p("    raise exception 'Exercices absents du catalogue, lancer exercises_seed_programmes.sql d''abord : %', manquants;")
    p("  end if;")
    p("end $$;")
    p()
    p("delete from public.program_templates where code in (%s);"
      % ", ".join(q(tpl["code"]) for tpl in templates))
    p()
    p("insert into public.program_templates")
    p("  (id, code, title, goal, audience, weeks, block_weeks, sessions_per_week, summary, vault_note, position)")
    p("values")
    rows = [
        "  (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)"
        % (
            q(str(tpl["id"])), q(tpl["code"]), q(tpl["title"]), q(tpl["goal"]), q(tpl["audience"]),
            q(tpl["weeks"]), q(tpl["block_weeks"]), q(tpl["sessions_per_week"]),
            q(tpl["summary"]), q(tpl["vault_note"]), q(tpl["position"]),
        )
        for tpl in templates
    ]
    p(",\n".join(rows) + ";")
    p()

    p("insert into public.template_sessions")
    p("  (id, template_id, block, day, title, phase, duration_min, notes, position)")
    p("values")
    rows = []
    for tpl in templates:
        for s in tpl["sessions"]:
            rows.append(
                "  (%s, %s, %s, %s, %s, %s, %s, %s, %s)"
                % (
                    q(str(s["id"])), q(str(tpl["id"])), q(s["block"]), q(s["day"]),
                    q(s["title"]), q(s["phase"]), q(s["duration_min"]),
                    q(s["notes"]), q(s["position"]),
                )
            )
    p(",\n".join(rows) + ";")
    p()

    p("insert into public.template_items")
    p("  (session_id, exercise_id, position, sets, reps, rest_sec, notes)")
    p("values")
    rows = []
    for tpl in templates:
        for s in tpl["sessions"]:
            for i in s["items"]:
                rows.append(
                    "  (%s, %s, %s, %s, %s, %s, %s)"
                    % (
                        q(str(s["id"])), ex_id(i["name"]), q(i["position"]),
                        q(i["sets"]), q(i["reps"]), q(i["rest_sec"]), q(i["notes"]),
                    )
                )
    p(",\n".join(rows) + ";")
    p()
    p("commit;")
    p()
    p("-- Contrôle :")
    p("-- select code, sessions_per_week,")
    p("--        (select count(*) from template_sessions s where s.template_id = t.id) as seances,")
    p("--        (select count(*) from template_items i join template_sessions s on s.id = i.session_id")
    p("--           where s.template_id = t.id) as lignes")
    p("-- from program_templates t order by position;")


def write_split(templates):
    """Un fichier par programme, dans supabase/. Renvoie la liste des chemins."""
    goals = []
    for tpl in templates:
        if tpl["goal"] not in [g for g, _ in goals]:
            goals.append((tpl["goal"], tpl["title"].split(" · ")[0]))
    paths = []
    for n, (goal, label) in enumerate(goals, 1):
        subset = [tpl for tpl in templates if tpl["goal"] == goal]
        path = os.path.join(HERE, "program_templates_seed_%d_%s.sql" % (n, goal))
        with open(path, "w", encoding="utf-8") as fh:
            emit_sql(subset, part=(n, len(goals), label), out=fh)
        paths.append(path)
    return paths


def emit_dump(templates):
    for t in templates:
        print("=" * 72)
        print("%s  (%s)  %d séances/sem" % (t["title"], t["code"], t["sessions_per_week"]))
        for s in t["sessions"]:
            print("  -- bloc %d · jour %d · %s · %s min · %d lignes"
                  % (s["block"], s["day"], s["title"], s["duration_min"], len(s["items"])))
            for i in s["items"]:
                print("       %-46s %2d × %-22s %s%s"
                      % (i["name"], i["sets"], i["reps"],
                         ("%ss" % i["rest_sec"]) if i["rest_sec"] else "—",
                         ("  [%s]" % i["notes"]) if i["notes"] else ""))
    n_items = sum(len(s["items"]) for t in templates for s in t["sessions"])
    print("=" * 72)
    print("%d modèles, %d séances, %d lignes d'exercice."
          % (len(templates), sum(len(t["sessions"]) for t in templates), n_items))


def main():
    try:
        templates = build_templates()
    except ParseError as exc:
        sys.stderr.write("ERREUR : %s\n" % exc)
        sys.exit(1)
    if "--dump" in sys.argv:
        emit_dump(templates)
    elif "--split" in sys.argv:
        for path in write_split(templates):
            sys.stderr.write(
                "%s  (%d Ko)\n" % (os.path.basename(path), os.path.getsize(path) // 1024)
            )
    else:
        emit_sql(templates)


if __name__ == "__main__":
    main()
