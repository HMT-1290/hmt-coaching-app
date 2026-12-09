import { useCallback, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../lib/i18n';
import { todayISO } from '../lib/data';
import { supabase } from '../lib/supabase';
import { colors, fonts } from '../lib/theme';
import { Body, Button, Card, Chip, Field, Label, Notice, Row, Skeleton } from './ui';

/**
 * Assigne un des programmes types au client : un modèle, une date de début,
 * et la base déplie les 12 semaines.
 *
 * Le modèle est une copie : une fois assigné, le programme du client se modifie
 * librement sans toucher au modèle, et inversement.
 */

type Template = {
  id: string;
  code: string;
  title: string;
  goal: string;
  audience: 'homme' | 'femme';
  weeks: number;
  sessions_per_week: number;
  summary: string | null;
  active: boolean;
};

const GOALS: { key: string; label: string }[] = [
  { key: 'perte-de-poids', label: 'Perte de poids' },
  { key: 'prise-de-masse', label: 'Prise de masse' },
  { key: 'maintien', label: 'Maintien' },
  { key: 'preparation-physique', label: 'Préparation physique' },
];

export function AssignTemplateCard({
  clientId,
  hasActiveProgram,
  onAssigned,
}: {
  clientId: string;
  hasActiveProgram: boolean;
  onAssigned: () => void;
}) {
  const [list, setList] = useState<Template[] | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [audience, setAudience] = useState<'homme' | 'femme'>('femme');
  const [start, setStart] = useState(todayISO());
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; kind: 'ok' | 'error' } | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('program_templates')
      .select('id, code, title, goal, audience, weeks, sessions_per_week, summary, active')
      .order('position');
    if (error) return setList([]);
    setList((data as Template[]) ?? []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const actifs = useMemo(() => (list ?? []).filter((t) => t.active), [list]);

  const goals = useMemo(() => {
    const present = new Set(actifs.map((t) => t.goal));
    return GOALS.filter((g) => present.has(g.key));
  }, [actifs]);

  const selected = useMemo(
    () => actifs.find((t) => t.goal === goal && t.audience === audience) ?? null,
    [actifs, goal, audience]
  );

  function pickGoal(key: string) {
    setGoal(key === goal ? null : key);
    setConfirming(false);
    setMsg(null);
  }

  async function assign() {
    if (!selected) return;
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.rpc('assign_template', {
      p_template_id: selected.id,
      p_client_id: clientId,
      p_start_date: start,
      p_deactivate_others: true,
    });
    setBusy(false);
    setConfirming(false);
    if (error) {
      return setMsg({
        kind: 'error',
        text: `L'assignation a échoué. ${error.message}`,
      });
    }
    setGoal(null);
    setMsg({ kind: 'ok', text: `${selected.title} assigné, 12 semaines créées.` });
    onAssigned();
  }

  if (list === null) return <Card><Skeleton lines={4} /></Card>;

  // Deux états vides à ne pas confondre : aucun modèle du tout, ou des modèles
  // présents mais tous désactivés. Le second se règle en une ligne de SQL.
  if (list.length === 0) {
    return (
      <Card>
        <Label>Programmes types</Label>
        <Body muted>
          Aucun modèle en base. Les fichiers SQL de `supabase/` sont à passer dans cet ordre :
          exercises_seed_programmes.sql, program_templates.sql, puis les quatre
          program_templates_seed_N.
        </Body>
      </Card>
    );
  }
  if (actifs.length === 0) {
    return (
      <Card>
        <Label>Programmes types</Label>
        <Body muted>
          Les {list.length} modèles sont en base mais tous désactivés, donc aucun n'est proposé ici.
          Pour les réactiver, dans le SQL Editor de Supabase :
        </Body>
        <Text style={{ fontFamily: fonts.body, color: colors.text, fontSize: 15 }}>
          update program_templates set active = true;
        </Text>
        <Body muted>
          Pour n'en réactiver qu'un, ajouter par exemple : where code = 'perte-de-poids-f'.
        </Body>
      </Card>
    );
  }

  return (
    <Card>
      <Label>Assigner un programme type</Label>
      <Body muted>
        Douze semaines en trois blocs de quatre, avec la semaine de contrôle en fin de bloc. Le programme
        assigné est une copie : il se modifie ensuite séance par séance sans toucher au modèle.
      </Body>

      <Row style={{ gap: 6 }}>
        {goals.map((g) => (
          <Chip key={g.key} label={g.label} active={goal === g.key} onPress={() => pickGoal(g.key)} />
        ))}
      </Row>

      {goal ? (
        <View style={{ gap: 10 }}>
          <Label>Déclinaison</Label>
          <Row style={{ gap: 6 }}>
            {(['femme', 'homme'] as const).map((a) => (
              <Chip
                key={a}
                label={a === 'femme' ? 'Femme' : 'Homme'}
                active={audience === a}
                onPress={() => {
                  setAudience(a);
                  setConfirming(false);
                }}
              />
            ))}
          </Row>

          {selected ? (
            <View style={{ gap: 10 }}>
              <Text style={{ fontFamily: fonts.body, color: colors.muted, fontSize: 16 }}>
                {selected.summary ?? `${selected.weeks} semaines, ${selected.sessions_per_week} séances par semaine.`}
              </Text>
              <Field
                label="Date de début (AAAA-MM-JJ)"
                value={start}
                onChangeText={(v) => {
                  setStart(v);
                  setConfirming(false);
                }}
                autoCapitalize="none"
              />
              {hasActiveProgram ? (
                <Body muted>
                  Ce client a déjà un programme actif. Il sera archivé, pas supprimé : ses séances et ses
                  séries notées restent en base.
                </Body>
              ) : null}
              {confirming ? (
                <View style={{ gap: 8 }}>
                  <Text style={{ fontFamily: fonts.bodyBold, color: colors.text, fontSize: 17 }}>
                    Assigner « {selected.title} » à partir du {start} ?
                  </Text>
                  <Row style={{ gap: 8 }}>
                    <Button title="Oui, assigner" onPress={assign} loading={busy} />
                    <Button title="Annuler" variant="ghost" onPress={() => setConfirming(false)} />
                  </Row>
                </View>
              ) : (
                <Button
                  title={`Assigner ${selected.title}`}
                  onPress={() => setConfirming(true)}
                  disabled={!/^\d{4}-\d{2}-\d{2}$/.test(start.trim())}
                />
              )}
            </View>
          ) : (
            <Body muted>Ce modèle n'existe pas encore dans cette déclinaison.</Body>
          )}
        </View>
      ) : null}

      <Notice text={msg?.text ?? null} kind={msg?.kind} />
    </Card>
  );
}
