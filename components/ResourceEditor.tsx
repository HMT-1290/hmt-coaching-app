import * as DocumentPicker from 'expo-document-picker';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { t } from '../lib/i18n';
import { getContent, type Resource } from '../lib/resources';
import { supabase } from '../lib/supabase';
import { Body, Button, Card, Chip, Field, Label, Notice, Row, Title } from './ui';

/** Création et modification d'une ressource (coach). */
export function ResourceEditor({ resource, categories, onDone }: { resource: Resource | null; categories: string[]; onDone: () => void }) {
  const [title, setTitle] = useState(resource?.title ?? '');
  const [category, setCategory] = useState(resource?.category ?? categories[0] ?? '');
  const [summary, setSummary] = useState(resource?.summary ?? '');
  const [body, setBody] = useState(resource?.body ?? '');
  const [url, setUrl] = useState(resource?.url ?? '');
  const [lang, setLang] = useState<Resource['lang']>(resource?.lang ?? 'all');
  const [published, setPublished] = useState(resource?.published ?? true);
  const [path, setPath] = useState<string | null>(resource?.storage_path ?? null);
  const [priceStr, setPriceStr] = useState(resource?.price_chf != null ? String(resource.price_chf) : '');
  const [payUrl, setPayUrl] = useState(resource?.pay_url ?? '');
  useEffect(() => {
    if (!resource) return;
    getContent(resource.id).then((c) => {
      if (!c) return;
      setBody(c.body ?? '');
      setPath(c.storage_path ?? null);
    });
  }, [resource?.id]);
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error' | 'info'; text: string } | null>(null);

  async function pickPdf() {
    const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    setBusy(true);
    setMsg({ kind: 'info', text: t('Envoi du PDF…') });
    const file = Platform.OS === 'web' && a.file ? a.file : await (await fetch(a.uri)).arrayBuffer();
    const safe = (a.name ?? 'dossier.pdf').normalize('NFD').replace(/[^\w.-]+/g, '_');
    const p = `${Date.now()}-${safe}`;
    const { error } = await supabase.storage.from('resources').upload(p, file, { contentType: 'application/pdf' });
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: t("Le PDF n'a pas pu être envoyé.") });
    setPath(p);
    setPdfName(a.name ?? safe);
    setMsg({ kind: 'ok', text: t('PDF ajouté. Pense à enregistrer.') });
  }

  async function save() {
    if (!title.trim() || !category.trim()) return setMsg({ kind: 'error', text: t('Le titre et la catégorie sont obligatoires.') });
    setBusy(true);
    const row = {
      title: title.trim(),
      category: category.trim(),
      summary: summary.trim() || null,
      body: body.trim() || null,
      url: url.trim() || null,
      storage_path: path,
      price_chf: priceStr.trim() && Number.isFinite(Number(priceStr.replace(',', '.'))) ? Number(priceStr.replace(',', '.')) : null,
      pay_url: payUrl.trim() || null,
      lang,
      published,
      updated_at: new Date().toISOString(),
    };
    const { error } = resource ? await supabase.from('resources').update(row).eq('id', resource.id) : await supabase.from('resources').insert(row);
    setBusy(false);
    if (error) return setMsg({ kind: 'error', text: t("L'enregistrement n'a pas fonctionné. Réessaie.") });
    onDone();
  }

  async function remove() {
    if (!resource) return;
    setBusy(true);
    await supabase.from('resources').delete().eq('id', resource.id);
    if (resource.storage_path) await supabase.storage.from('resources').remove([resource.storage_path]);
    setBusy(false);
    onDone();
  }

  return (
    <View style={{ gap: 16 }}>
      <Button title="‹ Ressources" variant="ghost" small onPress={onDone} />
      <Title>{resource ? 'Modifier la ressource' : 'Nouvelle ressource'}</Title>
      <Card>
        <Row>
          <Field label="Titre" value={title} onChangeText={setTitle} placeholder="Plantes & tisanes · GABA" />
        </Row>
        <Row>
          <Field label="Catégorie" value={category} onChangeText={setCategory} placeholder="Plantes & tisanes" />
        </Row>
        {categories.length ? (
          <Row style={{ gap: 6 }}>
            {categories.map((c) => (
              <Chip key={c} label={c} active={category === c} onPress={() => setCategory(c)} />
            ))}
          </Row>
        ) : null}
        <Row>
          <Field label="Résumé (une phrase)" value={summary} onChangeText={setSummary} />
        </Row>
        <Field label="Contenu" value={body} onChangeText={setBody} multiline style={{ height: 260 }} />
        <Body muted>Mise en forme : « # » pour un titre, « - » pour une liste, « &gt; » pour un encadré important, **texte** pour le gras.</Body>
        <Row>
          <Field label="Lien (facultatif)" value={url} onChangeText={setUrl} placeholder="https://…" autoCapitalize="none" />
        </Row>
      </Card>

      <Card>
        <Label>Dossier PDF</Label>
        <Body muted>{pdfName ?? (path ? t('Un PDF est joint.') : t('Aucun PDF joint.'))}</Body>
        <Row>
          <Button title={path ? 'Remplacer le PDF' : 'Joindre un PDF'} variant="blue" small loading={busy} onPress={pickPdf} />
          {path ? <Button title="Retirer le PDF" variant="ghost" small onPress={() => { setPath(null); setPdfName(null); }} /> : null}
        </Row>
      </Card>

      <Card>
        <Label>Paiement</Label>
        <Body muted>Laisse vide pour une ressource gratuite. Avec un lien, le client paie puis tu débloques la ressource.</Body>
        <Row style={{ alignItems: 'flex-end' }}>
          <Field label="Prix (CHF)" value={priceStr} onChangeText={setPriceStr} keyboardType="decimal-pad" />
          <Field label="Lien de paiement" value={payUrl} onChangeText={setPayUrl} placeholder="https://pay.sumup.com/…" autoCapitalize="none" autoCorrect={false} />
        </Row>
      </Card>

      <Card>
        <Label>Visibilité</Label>
        <Row style={{ gap: 6 }}>
          <Chip label="FR + EN" active={lang === 'all'} onPress={() => setLang('all')} />
          <Chip label="Français" active={lang === 'fr'} onPress={() => setLang('fr')} />
          <Chip label="English" active={lang === 'en'} onPress={() => setLang('en')} />
        </Row>
        <Row style={{ gap: 6 }}>
          <Chip label="Publiée" active={published} onPress={() => setPublished(true)} />
          <Chip label="Brouillon" active={!published} onPress={() => setPublished(false)} />
        </Row>
      </Card>

      <Notice text={msg?.text ?? null} kind={msg?.kind} />
      <Button title="Enregistrer" onPress={save} loading={busy} />
      {resource ? (
        confirmDel ? (
          <Row>
            <Body style={{ flex: 1 }}>Supprimer définitivement cette ressource ?</Body>
            <Button title="Supprimer" variant="ghost" small onPress={remove} />
          </Row>
        ) : (
          <Button title="Supprimer la ressource" variant="ghost" small onPress={() => setConfirmDel(true)} />
        )
      ) : null}
    </View>
  );
}
