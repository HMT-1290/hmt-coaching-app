#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Fabrique les visuels des carrousels Instagram du Score Mobilité.

    python3 outils/score-mobilite/generer_visuels.py

LA SOURCE DU TEXTE, CE SONT LES DEUX FICHIERS MARKDOWN D'À CÔTÉ.
Ce script les lit et n'invente rien. Pour changer une phrase sur une image,
on change la phrase dans `posts-instagram.md` ou `posts-instagram-en.md` et on
relance. Recopier les textes ici aurait créé une deuxième source, et le jour où
les deux divergent, c'est l'image publiée qui a tort — pas le fichier qu'on relit.

Sortie : outils/score-mobilite/visuels/fr/ et .../en/, un PNG 1080x1350 par slide,
nommés post1-01.png, post1-02.png, etc. L'ordre des fichiers est l'ordre du
carrousel.

Identité : les jetons sont ceux de lib/theme.ts. Fond bleu nuit, encre blanche,
orange en accent. La règle qui ne se discute pas : pas de texte blanc sur
l'orange — ce qui est posé sur un aplat orange est NOIR.
"""

import os
import re
import sys

try:
    from PIL import Image, ImageChops, ImageDraw, ImageFont
except ImportError:
    sys.exit(
        "Pillow est introuvable, ou cassé.\n\n"
        "Sur cette machine, le Pillow installé dans ~/Library/Python/3.9 est\n"
        "compilé pour x86_64 alors que le Python est arm64 : il ne peut pas\n"
        "fonctionner. Deux sorties.\n\n"
        "  Le réparer une fois pour toutes :\n"
        "    pip3 install --user --force-reinstall Pillow\n\n"
        "  Ou le garder à l'écart, dans un dossier jetable :\n"
        "    python3 -m venv /tmp/venv-pil\n"
        "    /tmp/venv-pil/bin/pip install Pillow\n"
        "    /tmp/venv-pil/bin/python outils/score-mobilite/generer_visuels.py\n"
    )

# ---------------------------------------------------------------------------
# Chemins
# ---------------------------------------------------------------------------
ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.abspath(os.path.join(ICI, '..', '..'))
SORTIE = os.path.join(ICI, 'visuels')
LOGO = os.path.join(RACINE, 'assets', 'logo-large.png')

INTER = os.path.join(RACINE, 'node_modules', '@expo-google-fonts', 'inter')
F_BOLD = os.path.join(INTER, '600SemiBold', 'Inter_600SemiBold.ttf')
F_REG = os.path.join(INTER, '400Regular', 'Inter_400Regular.ttf')

SOURCES = [
    ('fr', os.path.join(ICI, 'posts-instagram.md')),
    ('en', os.path.join(ICI, 'posts-instagram-en.md')),
]

# ---------------------------------------------------------------------------
# Jetons — repris de lib/theme.ts
# ---------------------------------------------------------------------------
W, H = 1080, 1350
BG = (4, 11, 23)             # #040B17
SURFACE = (10, 20, 32)       # #0A1420
RAISED = (18, 27, 42)        # #121B2A
TEXTE = (255, 255, 255)
GRIS = (138, 148, 166)       # #8A94A6
LIGNE = (30, 41, 56)         # #1E2938
ACCENT = (255, 102, 0)       # #FF6600
SUR_ACCENT = (0, 0, 0)       # le NOIR, jamais le blanc

MARGE = 96
LARGEUR_UTILE = W - 2 * MARGE

# Libellés propres à chaque langue. Les seuls textes que ce script ajoute de
# lui-même : ils n'existent dans aucun des deux markdown.
LIBELLES = {
    'fr': {'glisser': 'GLISSEZ', 'photo': 'VOTRE PHOTO ICI', 'test': 'FAITES LE TEST'},
    'en': {'glisser': 'SWIPE', 'photo': 'YOUR PHOTO HERE', 'test': 'TAKE THE TEST'},
}
URL = 'hmt-coaching.pages.dev/score'


# ---------------------------------------------------------------------------
# Lecture des markdown
# ---------------------------------------------------------------------------
def lire_posts(chemin):
    """Rend [(numero_post, [slide, ...]), ...], une slide étant une liste de lignes.

    On ne retient que les sections « ## Post N », et dans chacune les blocs
    ouverts par « **Slide N** ». Un bloc s'arrête à la ligne grasse suivante,
    ce qui exclut naturellement la légende, qui n'est pas une image.
    """
    with open(chemin, encoding='utf-8') as f:
        texte = f.read()

    posts = []
    for bloc in re.split(r'^## ', texte, flags=re.M)[1:]:
        entete = bloc.split('\n', 1)[0]
        m = re.match(r'Post (\d+)', entete)
        if not m:
            continue
        numero = int(m.group(1))

        slides = []
        courante = None
        for ligne in bloc.split('\n'):
            nue = ligne.strip()
            if re.match(r'^\*\*Slide \d+\*\*$', nue):
                courante = []
                slides.append(courante)
                continue
            if nue.startswith('**'):      # **Légende**, **Caption** : on sort
                courante = None
                continue
            if courante is not None:
                if nue:
                    courante.append(nue)
        posts.append((numero, [s for s in slides if s]))
    return posts


# ---------------------------------------------------------------------------
# Outils de dessin
# ---------------------------------------------------------------------------
def police(chemin, taille):
    return ImageFont.truetype(chemin, taille)


def largeur(d, texte, f):
    return d.textbbox((0, 0), texte, font=f)[2]


def hauteur(d, texte, f):
    bb = d.textbbox((0, 0), texte, font=f)
    return bb[3] - bb[1]


def couper(d, texte, f, maxi):
    """Coupe une ligne trop longue en respectant les mots."""
    mots = texte.split()
    lignes, courante = [], ''
    for mot in mots:
        essai = (courante + ' ' + mot).strip()
        if largeur(d, essai, f) <= maxi or not courante:
            courante = essai
        else:
            lignes.append(courante)
            courante = mot
    if courante:
        lignes.append(courante)
    return lignes


def ajuster(d, lignes, chemin_police, taille_max, taille_min, maxi, hauteur_max):
    """Descend la taille jusqu'à ce que le bloc tienne en largeur ET en hauteur.

    Sans cela, une slide de six lignes déborde en silence : PIL ne prévient pas,
    il dessine hors cadre et on ne le voit qu'à la relecture de l'image.
    """
    for taille in range(taille_max, taille_min - 1, -2):
        f = police(chemin_police, taille)
        rendues = []
        for ligne in lignes:
            rendues.extend(couper(d, ligne, f, maxi))
        interligne = int(taille * 1.3)
        if len(rendues) * interligne <= hauteur_max:
            return f, rendues, interligne
    f = police(chemin_police, taille_min)
    rendues = []
    for ligne in lignes:
        rendues.extend(couper(d, ligne, f, maxi))
    return f, rendues, int(taille_min * 1.3)


def ajuster_entier(d, lignes, chemin_police, taille_max, taille_min, maxi, hauteur_max):
    """Comme ajuster(), mais cherche d'abord une taille ou AUCUNE ligne source
    ne se coupe.

    Sur une slide-liste, chaque ligne est une idee. Laisser le retour
    automatique couper « La nuque en fin de journee. » en deux casse le rythme :
    on lit « journee. » toute seule au milieu, et la liste n'a plus l'air d'une
    liste. Mieux vaut deux points de corps en moins. Si meme la taille minimale
    ne suffit pas, on retombe sur le comportement normal.
    """
    for taille in range(taille_max, taille_min - 1, -2):
        f = police(chemin_police, taille)
        if all(largeur(d, l, f) <= maxi for l in lignes):
            interligne = int(taille * 1.34)
            if len(lignes) * interligne <= hauteur_max:
                return f, list(lignes), interligne
    return ajuster(d, lignes, chemin_police, taille_max, taille_min, maxi, hauteur_max)


def fond(langue):
    """Fond bleu nuit, filigrane fleur de vie, en-tête de marque."""
    img = Image.new('RGB', (W, H), BG)

    # Fleur de vie, le motif du logo. Une texture, pas un motif : si on la
    # remarque, c'est qu'elle est trop forte. Elle s'efface vers le bas, en
    # courbe — une decroissance lineaire laissait une arete horizontale
    # visible a l'endroit ou elle atteignait zero.
    calque = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    cd = ImageDraw.Draw(calque)
    r = 150
    pas_x, pas_y = r, int(r * 0.866)
    for iy in range(-1, 5):
        for ix in range(-1, 9):
            cx = ix * pas_x + (pas_x // 2 if iy % 2 else 0)
            cy = iy * pas_y
            cd.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 102, 0, 255), width=2)

    masque = Image.new('L', (W, H), 0)
    md = ImageDraw.Draw(masque)
    for y in range(H):
        k = y / (H * 0.78)
        a = int(13 * (1 - k) ** 2) if k < 1 else 0
        md.line([(0, y), (W, y)], fill=a)

    trait = calque.split()[3].point(lambda v: 255 if v else 0)
    calque.putalpha(ImageChops.multiply(trait, masque))
    img = Image.alpha_composite(img.convert('RGBA'), calque).convert('RGB')

    d = ImageDraw.Draw(img)

    # En-tête : logo + nom. Le logo reste BLEU, c'est la marque.
    try:
        lg = Image.open(LOGO).convert('RGBA').resize((74, 74), Image.LANCZOS)
        img.paste(lg, (MARGE, 74), lg)
    except OSError:
        pass
    f = police(F_BOLD, 25)
    d.text((MARGE + 96, 88), 'HEALTH & MOBILITY TRAINING', font=f, fill=GRIS)
    f2 = police(F_REG, 23)
    d.text((MARGE + 96, 120), 'Studio Nations · Studio Versoix', font=f2, fill=(90, 100, 118))

    return img, d


def pied(img, d, langue, index, total):
    """Numéro de slide à droite, et la pastille « glissez » sur la première."""
    y = H - 92
    f = police(F_BOLD, 24)
    num = '%02d / %02d' % (index, total)
    d.text((W - MARGE - largeur(d, num, f), y), num, font=f, fill=(74, 85, 102))

    if index == 1 and total > 1:
        lib = LIBELLES[langue]['glisser']
        fp = police(F_BOLD, 24)
        tw = largeur(d, lib, fp)
        bw, bh = tw + 76, 54
        x0 = MARGE
        d.rounded_rectangle([x0, y - 12, x0 + bw, y - 12 + bh], radius=27,
                            fill=None, outline=ACCENT, width=2)
        d.text((x0 + 26, y - 12 + (bh - hauteur(d, lib, fp)) // 2 - 4),
               lib, font=fp, fill=ACCENT)
        # la flèche
        fx = x0 + bw - 34
        fy = y - 12 + bh // 2
        d.line([(fx - 12, fy), (fx + 4, fy)], fill=ACCENT, width=3)
        d.line([(fx - 2, fy - 8), (fx + 5, fy)], fill=ACCENT, width=3)
        d.line([(fx - 2, fy + 8), (fx + 5, fy)], fill=ACCENT, width=3)


# ---------------------------------------------------------------------------
# Les trois mises en page
# ---------------------------------------------------------------------------
def est_etiquette(ligne):
    """Une ligne tout en capitales qui ouvre une slide : « LA COLONNE », « SPINE »."""
    lettres = [c for c in ligne if c.isalpha()]
    return bool(lettres) and all(c.isupper() for c in lettres) and len(ligne) < 34


def est_finale(lignes, langue):
    joint = ' '.join(lignes).lower()
    cles = ['lien en bio', 'link in bio', 'hmt-coaching']
    return any(c in joint for c in cles)


def est_numerotee(lignes):
    return bool(lignes) and re.match(r'^\d+\.\s', lignes[0])


def dessiner_simple(img, d, lignes, langue, etiquette=None):
    """Texte centré. La mise en page par défaut.

    L'étiquette et le texte forment UN bloc, centré ensemble. Poser l'étiquette
    en haut et centrer le texte dans ce qui reste creusait un trou de 300 px
    entre les deux, et la slide se lisait comme deux morceaux sans rapport.
    """
    haut, bas = 230, H - 150
    dispo = bas - haut

    hauteur_etiquette = 128 if etiquette else 0

    if etiquette:
        # sur une liste, chaque ligne est une idée : on ne la coupe pas
        f, rendues, interligne = ajuster_entier(d, lignes, F_BOLD, 64, 30,
                                                LARGEUR_UTILE, dispo - hauteur_etiquette)
    else:
        f, rendues, interligne = ajuster(d, lignes, F_BOLD, 76, 34,
                                         LARGEUR_UTILE, dispo)

    bloc = len(rendues) * interligne + hauteur_etiquette
    y = haut + (dispo - bloc) // 2

    if etiquette:
        fe = police(F_BOLD, 30)
        espace = ' '.join(etiquette)     # l'interlettrage à la main, PIL n'en a pas
        d.text(((W - largeur(d, espace, fe)) // 2, y), espace, font=fe, fill=ACCENT)
        d.line([(W // 2 - 44, y + 60), (W // 2 + 44, y + 60)], fill=ACCENT, width=3)
        y += hauteur_etiquette

    for ligne in rendues:
        d.text(((W - largeur(d, ligne, f)) // 2, y), ligne, font=f, fill=TEXTE)
        y += interligne


def dessiner_finale(img, d, lignes, langue):
    """Dernière slide : l'appel à l'action, avec l'URL sur un aplat orange."""
    propres = [l for l in lignes if 'hmt-coaching' not in l.lower()]

    haut, bas = 240, H - 150
    dispo = bas - haut

    f, rendues, interligne = ajuster(d, propres, F_BOLD, 72, 34, LARGEUR_UTILE, dispo - 280)

    fb = police(F_BOLD, 34)
    fl = police(F_BOLD, 26)
    lib = ' '.join(LIBELLES[langue]['test'])
    bh = 104
    ecart_libelle, ecart_bouton = 96, 54   # texte -> libellé -> bouton

    # Le groupe entier est centré. Le bouton accroché en bas de l'image laissait
    # 300 px de vide au milieu sur les slides finales courtes (« Lien en bio. »).
    bloc = len(rendues) * interligne + ecart_libelle + 34 + ecart_bouton + bh
    y = haut + (dispo - bloc) // 2

    for ligne in rendues:
        d.text(((W - largeur(d, ligne, f)) // 2, y), ligne, font=f, fill=TEXTE)
        y += interligne

    y += ecart_libelle
    d.text(((W - largeur(d, lib, fl)) // 2, y), lib, font=fl, fill=GRIS)
    y += 34 + ecart_bouton

    # Le bouton. Texte NOIR sur l'orange, 7,15:1. Jamais blanc, 2,94:1.
    tw = largeur(d, URL, fb)
    bw = tw + 120
    x0 = (W - bw) // 2
    d.rounded_rectangle([x0, y, x0 + bw, y + bh], radius=34, fill=ACCENT)
    d.text(((W - tw) // 2, y + (bh - hauteur(d, URL, fb)) // 2 - 6),
           URL, font=fb, fill=SUR_ACCENT)


def dessiner_photo(img, d, lignes, langue):
    """Post 3 : un cadre réservé à la photo d'Eric, le texte dessous.

    Le cadre n'est pas décoratif : il donne le recadrage exact à viser. Une
    photo posée à l'œil dans Instagram ne tombera jamais deux fois au même
    endroit, et les trois slides du carrousel ne s'aligneront pas.
    """
    cadre = [MARGE, 228, W - MARGE, 228 + 624]
    d.rounded_rectangle(cadre, radius=26, fill=RAISED, outline=LIGNE, width=2)

    # Tirets sur les QUATRE côtés, pour qu'on lise « zone à remplir » et non
    # « bloc vide ». Sur deux côtés seulement, ça ressemblait à un défaut.
    x0, y0, x1, y1 = cadre
    for x in range(x0 + 30, x1 - 30, 30):
        fin = min(x + 15, x1 - 30)
        d.line([(x, y0), (fin, y0)], fill=ACCENT, width=3)
        d.line([(x, y1), (fin, y1)], fill=ACCENT, width=3)
    for y in range(y0 + 30, y1 - 30, 30):
        fin = min(y + 15, y1 - 30)
        d.line([(x0, y), (x0, fin)], fill=ACCENT, width=3)
        d.line([(x1, y), (x1, fin)], fill=ACCENT, width=3)

    fp = police(F_BOLD, 28)
    lib = LIBELLES[langue]['photo']
    espace = ' '.join(lib)
    d.text(((W - largeur(d, espace, fp)) // 2, (y0 + y1) // 2 - 16),
           espace, font=fp, fill=(74, 85, 102))

    # Le grand chiffre, puis la consigne
    premiere = lignes[0]
    m = re.match(r'^(\d+)\.\s*(.*)$', premiere)
    reste = list(lignes)
    if m:
        fn = police(F_BOLD, 108)
        chiffre = m.group(1)
        d.text(((W - largeur(d, chiffre, fn)) // 2, y1 + 26), chiffre, font=fn, fill=ACCENT)
        reste[0] = m.group(2)

    haut = y1 + 168
    dispo = H - 142 - haut
    f, rendues, interligne = ajuster(d, [l for l in reste if l], F_BOLD, 46, 26,
                                     LARGEUR_UTILE, dispo)
    bloc = len(rendues) * interligne
    y = haut + max(0, (dispo - bloc) // 2)
    for ligne in rendues:
        d.text(((W - largeur(d, ligne, f)) // 2, y), ligne, font=f, fill=TEXTE)
        y += interligne


# ---------------------------------------------------------------------------
# Assemblage
# ---------------------------------------------------------------------------
def fabriquer(langue, numero_post, index, total, lignes):
    img, d = fond(langue)

    etiquette = None
    corps = list(lignes)
    if len(corps) > 1 and est_etiquette(corps[0]):
        etiquette = corps[0]
        corps = corps[1:]

    if numero_post == 3 and est_numerotee(corps):
        dessiner_photo(img, d, corps, langue)
    elif est_finale(corps, langue):
        dessiner_finale(img, d, corps, langue)
    else:
        dessiner_simple(img, d, corps, langue, etiquette)

    pied(img, d, langue, index, total)
    return img


def main():
    for chemin in (LOGO, F_BOLD, F_REG):
        if not os.path.exists(chemin):
            sys.exit('Fichier introuvable : %s' % chemin)

    total_ecrit = 0
    for langue, source in SOURCES:
        if not os.path.exists(source):
            sys.exit('Markdown introuvable : %s' % source)
        dossier = os.path.join(SORTIE, langue)
        os.makedirs(dossier, exist_ok=True)

        for numero, slides in lire_posts(source):
            for i, lignes in enumerate(slides, 1):
                img = fabriquer(langue, numero, i, len(slides), lignes)
                nom = 'post%d-%02d.png' % (numero, i)
                img.save(os.path.join(dossier, nom), 'PNG')
                total_ecrit += 1
            print('%s  post %d : %d slides' % (langue, numero, len(slides)))

    print('\n%d images dans %s' % (total_ecrit, SORTIE))


if __name__ == '__main__':
    main()
