import { useState } from 'react';
import { MODES, type Mode } from '../lib/modes';
import { t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../lib/theme';
import { Body, Card, Chip, Label, Notice, Row } from './ui';

/** Choix du format de coaching : en ligne, Studio Nations, Studio Versoix (plusieurs possibles). */
export function CoachingModesCard({ clientId, value, onSaved, coach }: { clientId?: string; value: string[] | null | undefined; onSaved?: (m: string[]) => void; coach?: boolean }) {
  const [sel, setSel] = useState<string[]>(value ?? []);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  async function toggle(k: Mode) {
    const next = sel.includes(k) ? sel.filter((x) => x !== k) : [...sel, k];
    setSel(next);
    setMsg(null);
    const { data, error } = await supabase.rpc('set_coaching_modes', { modes: next, target: clientId ?? null });
    if (error) {
      setSel(sel);
      return setMsg({ kind: 'error', text: t("L'enregistrement n'a pas fonctionné. Réessaie.") });
    }
    setMsg({ kind: 'ok', text: t('Enregistré.') });
    onSaved?.((data as string[]) ?? next);
  }

  const empty = sel.length === 0;
  return (
    <Card style={empty && !coach ? { borderColor: colors.orange } : undefined}>
      <Label>{coach ? 'Format de coaching' : 'Ton format de coaching'}</Label>
      <Body muted>
        {coach
          ? 'Choisis un ou plusieurs formats pour ce client.'
          : 'En ligne, au studio, ou les deux : choisis un ou plusieurs formats. Tu peux changer quand tu veux.'}
      </Body>
      <Row style={{ gap: 6 }}>
        {MODES.map((m) => (
          <Chip key={m.key} label={`${sel.includes(m.key) ? '✓ ' : ''}${t(m.label)}`} active={sel.includes(m.key)} onPress={() => toggle(m.key)} />
        ))}
      </Row>
      <Notice text={msg?.text ?? null} kind={msg?.kind} />
    </Card>
  );
}
