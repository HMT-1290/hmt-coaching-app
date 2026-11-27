import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { currentWeek, type Program, type Workout } from './data';
import { supabase } from './supabase';

export type WeekData = {
  program: Program | null;
  week: number;
  workouts: Workout[];
  doneIds: Set<string>;
  loading: boolean;
  reload: () => Promise<void>;
};

/** Programme actif du client connecté, séances de la semaine en cours et séances déjà faites. */
export function useCurrentWeek(userId: string | undefined): WeekData {
  const [program, setProgram] = useState<Program | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [doneIds, setDoneIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!userId) return;
    const { data: p } = await supabase
      .from('programs')
      .select('*')
      .eq('client_id', userId)
      .eq('active', true)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setProgram((p as Program) ?? null);
    if (p) {
      const w = currentWeek(p as Program);
      const { data: ws } = await supabase
        .from('workouts')
        .select('*')
        .eq('program_id', p.id)
        .eq('week', w)
        .order('day')
        .order('position');
      setWorkouts((ws as Workout[]) ?? []);
      const ids = (ws ?? []).map((x) => x.id);
      if (ids.length) {
        const { data: logs } = await supabase
          .from('workout_logs')
          .select('workout_id')
          .eq('client_id', userId)
          .eq('completed', true)
          .in('workout_id', ids);
        setDoneIds(new Set((logs ?? []).map((l) => l.workout_id as string)));
      } else setDoneIds(new Set());
    }
    setLoading(false);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  return { program, week: program ? currentWeek(program) : 1, workouts, doneIds, loading, reload };
}
