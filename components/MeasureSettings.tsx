import { useState } from 'react';
import { FREQUENCIES, type Frequency } from '../lib/measures';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { Body, Card, Chip, Label, Notice, Row } from './ui';
import { SelfMeasures } from './SelfMeasures';

/** Réglage coach : fréquence des mesures demandées au client, mensurations ou non, et suivi. */
export function MeasureSettings({ clientId, frequency, tape }: { clientId: string; frequency: Frequency; tape: boolean }) {
  const [freq, setFreq] = useState<Frequency>(frequency);
  const [withTape, setWithTape] = useState(tape);
  const [msg, setMsg] = useState<string | null>(null);

  async function save(f: Frequency, tp: boolean) {
    setFreq(f);
    setWithTape(tp);
    const { error } = await supabase.from('profiles').update({ measure_frequency: f, measure_tape: tp }).eq('id', clientId);
    setMsg(error ? t("L'enregistrement n'a pas fonctionné. Réessaie.") : t('Enregistré. Le client reçoit un rappel quand c’est le moment.'));
  }

  return (
    <>
      <Card>
        <Label>Mesures du client (poids et mensurations)</Label>
        <Body muted>Choisis à quelle fréquence le client doit se peser et se mesurer. Il reçoit un rappel sur son téléphone et saisit ses mesures dans Progrès › Mes mesures.</Body>
        <Row style={{ gap: 6 }}>
          {FREQUENCIES.map((f) => (
            <Chip key={f.key} label={f.label} active={freq === f.key} onPress={() => save(f.key, withTape)} />
          ))}
        </Row>
        <Row style={{ gap: 6 }}>
          <Chip label="Poids + mensurations" active={withTape} onPress={() => save(freq, true)} />
          <Chip label="Poids seulement" active={!withTape} onPress={() => save(freq, false)} />
        </Row>
        <Notice text={msg} kind="ok" />
      </Card>
      <SelfMeasures clientId={clientId} frequency={freq} tape={withTape} coach />
    </>
  );
}
