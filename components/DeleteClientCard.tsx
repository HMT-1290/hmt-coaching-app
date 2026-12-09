import { useRouter } from 'expo-router';
import { useState } from 'react';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../lib/theme';
import { Body, Button, Card, Field, Label, Notice } from './ui';

/** Suppression définitive d'un compte client, avec confirmation en tapant SUPPRIMER. */
export function DeleteClientCard({ clientId, name }: { clientId: string; name: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const expected = t('SUPPRIMER');
  const ok = word.trim().toUpperCase() === expected;

  async function remove() {
    if (!ok) return;
    setBusy(true);
    setErr(null);
    const { data, error } = await supabase.functions.invoke('delete-client', { body: { client_id: clientId } });
    setBusy(false);
    if (error || !data?.ok) return setErr(t("La suppression n'a pas fonctionné. Réessaie dans un instant."));
    router.replace('/');
  }

  return (
    <Card style={{ borderColor: 'rgba(255,138,122,0.45)' }}>
      <Label>Supprimer le compte</Label>
      {!open ? (
        <>
          <Body muted>Supprime définitivement ce client : son accès à l'app, son programme, ses séances, sa nutrition, ses bilans, ses messages et ses fichiers.</Body>
          <Button title="Supprimer ce compte client" variant="ghost" small onPress={() => setOpen(true)} />
        </>
      ) : (
        <>
          <Body style={{ color: colors.danger }}>
            {`${t('Attention : la suppression de')} ${name} ${t('est définitive et ne peut pas être annulée.')}`}
          </Body>
          <Field label={`${t('Pour confirmer, tape')} ${expected}`} value={word} onChangeText={setWord} autoCapitalize="characters" autoCorrect={false} />
          <Notice text={err} kind="error" />
          <Button title="Supprimer définitivement" variant="danger" disabled={!ok} loading={busy} onPress={remove} />
          <Button title="Annuler" variant="ghost" small onPress={() => { setOpen(false); setWord(''); }} />
        </>
      )}
    </Card>
  );
}
